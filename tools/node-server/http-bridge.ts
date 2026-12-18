import type { IncomingMessage, ServerResponse } from "node:http";
import type { Duplex } from "node:stream";
import { getUpgradeWebSocket, type NodeRuntimeHandle } from "./runtime.js";
import { completeWebSocketUpgrade } from "./websocket.js";

function buildRequestUrl(req: IncomingMessage): string {
  const protoHeader = req.headers["x-forwarded-proto"];
  const proto =
    typeof protoHeader === "string" ? protoHeader.split(",")[0].trim() : "http";
  const host =
    req.headers["x-forwarded-host"] ?? req.headers.host ?? "localhost";
  const hostValue = Array.isArray(host) ? host[0] : host;
  return `${proto}://${hostValue}${req.url ?? "/"}`;
}

function toHeaders(req: IncomingMessage): Headers {
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const entry of value) headers.append(key, entry);
    } else {
      headers.set(key, value);
    }
  }
  return headers;
}

async function readBody(req: IncomingMessage): Promise<Buffer | undefined> {
  if (req.method === "GET" || req.method === "HEAD") return undefined;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  return chunks.length > 0 ? Buffer.concat(chunks) : undefined;
}

/** Forwards a Node.js HTTP request into the pure-Node Worker runtime. */
export async function handleNodeHttpRequest(
  runtime: NodeRuntimeHandle,
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  const body = await readBody(req);
  const request = new Request(buildRequestUrl(req), {
    method: req.method ?? "GET",
    headers: toHeaders(req),
    body: body ? new Uint8Array(body) : undefined,
  });
  const response = await runtime.fetch(request);
  res.statusCode = response.status;
  response.headers.forEach((value, key) => {
    res.setHeader(key, value);
  });
  if (req.method === "HEAD" || response.body === null) {
    res.end();
    return;
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  res.end(bytes);
}

/** Handles WebSocket upgrades on /ws/room/:roomCode without Cloudflare. */
export async function handleNodeWebSocketUpgrade(
  runtime: NodeRuntimeHandle,
  req: IncomingMessage,
  tcpSocket: Duplex,
  head: Buffer,
): Promise<void> {
  const key = req.headers["sec-websocket-key"];
  if (typeof key !== "string" || !key) {
    tcpSocket.write("HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n");
    tcpSocket.destroy();
    return;
  }

  try {
    const request = new Request(buildRequestUrl(req), {
      method: "GET",
      headers: toHeaders(req),
    });
    const response = await runtime.fetch(request);
    const clientSlot = getUpgradeWebSocket(response);

    if (response.status !== 101 || !clientSlot) {
      const bodyText = await response.text().catch(() => "");
      const status = response.status || 403;
      const payload = Buffer.from(bodyText, "utf8");
      tcpSocket.write(
        [
          `HTTP/1.1 ${status} Rejected`,
          `Content-Type: ${response.headers.get("Content-Type") ?? "application/json"}`,
          `Content-Length: ${payload.length}`,
          "Connection: close",
          "",
          "",
        ].join("\r\n"),
      );
      if (payload.length > 0) tcpSocket.write(payload);
      tcpSocket.destroy();
      return;
    }

    completeWebSocketUpgrade(
      key,
      response.headers,
      clientSlot,
      tcpSocket,
      head,
    );
  } catch (error) {
    console.error("WebSocket upgrade failed:", error);
    tcpSocket.write(
      "HTTP/1.1 500 Internal Server Error\r\nConnection: close\r\n\r\n",
    );
    tcpSocket.destroy();
  }
}
