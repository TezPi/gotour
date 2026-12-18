import { createHash } from "node:crypto";
import type { Duplex } from "node:stream";

const WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
const MAX_FRAME_BYTES = 65_536;

export type AutoResponsePair = {
  readonly request: string;
  readonly response: string;
};

export type SocketLifecycle = {
  onMessage: (socket: NodeDurableSocket, message: string | ArrayBuffer) => void;
  onClose: (socket: NodeDurableSocket, code: number, reason: string) => void;
  onError: (socket: NodeDurableSocket, error: unknown) => void;
  getAutoResponse: () => AutoResponsePair | null;
};

/**
 * Server-side WebSocket compatible with Cloudflare's WebSocket Hibernation API
 * (send, close, readyState, serializeAttachment, deserializeAttachment),
 * backed directly by a Node.js TCP socket using RFC 6455 framing.
 */
export class NodeDurableSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;

  readonly CONNECTING = 0;
  readonly OPEN = 1;
  readonly CLOSING = 2;
  readonly CLOSED = 3;

  readyState = 1;
  private attachment: unknown = null;
  private tags: string[] = [];
  private raw: Duplex | null = null;
  private lifecycle: SocketLifecycle | null = null;
  private buffer: Buffer = Buffer.alloc(0);
  private fragOpcode = 0;
  private fragChunks: Buffer[] = [];
  private closedNotified = false;
  private pendingOutbound: Buffer[] = [];

  serializeAttachment(value: unknown): void {
    this.attachment = value === undefined ? null : structuredClone(value);
  }

  deserializeAttachment(): unknown {
    return this.attachment === null ? null : structuredClone(this.attachment);
  }

  /** Internal: attach room tags and lifecycle callbacks via ctx.acceptWebSocket. */
  _register(tags: readonly string[], lifecycle: SocketLifecycle): void {
    this.tags = [...tags];
    this.lifecycle = lifecycle;
  }

  _hasTag(tag: string): boolean {
    return this.tags.includes(tag);
  }

  /** Internal: bind the live upgraded TCP stream and parse any initial bytes. */
  _attachStream(stream: Duplex, head: Buffer): void {
    if (this.readyState !== NodeDurableSocket.OPEN) {
      stream.destroy();
      return;
    }
    this.raw = stream;
    for (const frame of this.pendingOutbound) {
      this.writeRaw(frame);
    }
    this.pendingOutbound = [];

    stream.on("data", (chunk: Buffer) => {
      this.handleChunk(chunk);
    });
    stream.on("error", (error) => {
      if (this.readyState === NodeDurableSocket.OPEN) {
        this.lifecycle?.onError(this, error);
      }
      this.finishClose(1006, "Socket error");
    });
    stream.on("close", () => {
      this.finishClose(1006, "Connection closed");
    });
    stream.on("end", () => {
      this.finishClose(1000, "Connection ended");
    });

    if (head.length > 0) {
      this.handleChunk(head);
    }
  }

  send(data: string | ArrayBuffer | ArrayBufferView): void {
    if (this.readyState !== NodeDurableSocket.OPEN) return;
    let payload: Buffer;
    let opcode = 0x1;
    if (typeof data === "string") {
      payload = Buffer.from(data, "utf8");
    } else if (data instanceof ArrayBuffer) {
      payload = Buffer.from(data);
      opcode = 0x2;
    } else {
      payload = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
      opcode = 0x2;
    }
    const frame = encodeFrame(opcode, payload);
    if (!this.raw) {
      this.pendingOutbound.push(frame);
      return;
    }
    this.writeRaw(frame);
  }

  close(code = 1000, reason = ""): void {
    if (this.readyState >= NodeDurableSocket.CLOSING) return;
    this.readyState = NodeDurableSocket.CLOSING;
    const reasonBytes = Buffer.from(reason, "utf8").subarray(0, 123);
    const payload = Buffer.alloc(2 + reasonBytes.length);
    payload.writeUInt16BE(code, 0);
    reasonBytes.copy(payload, 2);
    if (this.raw && !this.raw.destroyed) {
      this.writeRaw(encodeFrame(0x8, payload));
      this.raw.end();
    }
    this.finishClose(code, reason);
  }

  private writeRaw(frame: Buffer): void {
    if (!this.raw || this.raw.destroyed) return;
    try {
      this.raw.write(frame);
    } catch {
      this.finishClose(1006, "Write failed");
    }
  }

  private finishClose(code: number, reason: string): void {
    this.readyState = NodeDurableSocket.CLOSED;
    if (this.closedNotified) return;
    this.closedNotified = true;
    this.pendingOutbound = [];
    this.buffer = Buffer.alloc(0);
    this.fragChunks = [];
    this.lifecycle?.onClose(this, code, reason);
  }

  private handleChunk(chunk: Buffer): void {
    if (this.readyState !== NodeDurableSocket.OPEN) return;
    this.buffer =
      this.buffer.length === 0 ? chunk : Buffer.concat([this.buffer, chunk]);

    while (this.buffer.length >= 2) {
      const byte0 = this.buffer[0];
      const byte1 = this.buffer[1];
      const fin = (byte0 & 0x80) !== 0;
      const opcode = byte0 & 0x0f;
      const masked = (byte1 & 0x80) !== 0;
      let length = byte1 & 0x7f;
      let offset = 2;

      if (length === 126) {
        if (this.buffer.length < 4) return;
        length = this.buffer.readUInt16BE(2);
        offset = 4;
      } else if (length === 127) {
        if (this.buffer.length < 10) return;
        const big = this.buffer.readBigUInt64BE(2);
        if (big > BigInt(MAX_FRAME_BYTES)) {
          this.close(1009, "Message too large");
          return;
        }
        length = Number(big);
        offset = 10;
      }

      if (length > MAX_FRAME_BYTES) {
        this.close(1009, "Message too large");
        return;
      }

      const maskLen = masked ? 4 : 0;
      const frameEnd = offset + maskLen + length;
      if (this.buffer.length < frameEnd) return;

      const payload = Buffer.allocUnsafe(length);
      if (masked) {
        const mask0 = this.buffer[offset];
        const mask1 = this.buffer[offset + 1];
        const mask2 = this.buffer[offset + 2];
        const mask3 = this.buffer[offset + 3];
        const start = offset + 4;
        for (let i = 0; i < length; i += 1) {
          const m =
            (i & 3) === 0
              ? mask0
              : (i & 3) === 1
                ? mask1
                : (i & 3) === 2
                  ? mask2
                  : mask3;
          payload[i] = this.buffer[start + i] ^ m;
        }
      } else {
        this.buffer.copy(payload, 0, offset, offset + length);
      }

      this.buffer = this.buffer.subarray(frameEnd);
      this.dispatchFrame(fin, opcode, payload);
      if (this.readyState !== NodeDurableSocket.OPEN) return;
    }
  }

  private dispatchFrame(fin: boolean, opcode: number, payload: Buffer): void {
    // Control frames
    if (opcode === 0x8) {
      const code = payload.length >= 2 ? payload.readUInt16BE(0) : 1000;
      const reason =
        payload.length > 2 ? payload.subarray(2).toString("utf8") : "";
      this.close(code, reason);
      return;
    }
    if (opcode === 0x9) {
      // Ping -> Pong
      this.writeRaw(encodeFrame(0xa, payload));
      return;
    }
    if (opcode === 0xa) {
      return;
    }

    // Data frames (support fragmentation)
    if (opcode !== 0x0) {
      this.fragOpcode = opcode;
      this.fragChunks = [payload];
    } else {
      this.fragChunks.push(payload);
    }

    if (!fin) return;
    const total =
      this.fragChunks.length === 1
        ? this.fragChunks[0]
        : Buffer.concat(this.fragChunks);
    const messageOpcode = this.fragOpcode;
    this.fragChunks = [];
    this.fragOpcode = 0;

    if (messageOpcode === 0x1) {
      const text = total.toString("utf8");
      const auto = this.lifecycle?.getAutoResponse();
      if (auto && text === auto.request) {
        this.send(auto.response);
        return;
      }
      this.lifecycle?.onMessage(this, text);
    } else if (messageOpcode === 0x2) {
      const copy = new Uint8Array(total.length);
      copy.set(total);
      this.lifecycle?.onMessage(this, copy.buffer);
    }
  }
}

/** Placeholder client-side handle in a WebSocketPair, linked to its server peer. */
export class NodeWebSocketClientSlot {
  readonly server: NodeDurableSocket;

  constructor(server: NodeDurableSocket) {
    this.server = server;
  }
}

function encodeFrame(opcode: number, payload: Buffer): Buffer {
  const len = payload.length;
  let header: Buffer;
  if (len < 126) {
    header = Buffer.allocUnsafe(2);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = len;
  } else if (len <= 0xffff) {
    header = Buffer.allocUnsafe(4);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.allocUnsafe(10);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

/** Completes the RFC 6455 HTTP 101 handshake and binds the upgraded socket. */
export function completeWebSocketUpgrade(
  key: string,
  responseHeaders: Headers,
  clientSlot: NodeWebSocketClientSlot,
  tcpSocket: Duplex,
  head: Buffer,
): void {
  const accept = createHash("sha1")
    .update(key + WS_GUID)
    .digest("base64");
  const lines = [
    "HTTP/1.1 101 Switching Protocols",
    "Upgrade: websocket",
    "Connection: Upgrade",
    `Sec-WebSocket-Accept: ${accept}`,
  ];
  const protocol = responseHeaders.get("Sec-WebSocket-Protocol");
  if (protocol) {
    lines.push(`Sec-WebSocket-Protocol: ${protocol}`);
  }
  tcpSocket.write(`${lines.join("\r\n")}\r\n\r\n`);
  clientSlot.server._attachStream(tcpSocket, head);
}
