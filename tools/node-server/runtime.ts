import { existsSync, mkdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import type { DatabaseSync as NodeDatabaseSync } from "node:sqlite";
import {
  type AutoResponsePair,
  NodeDurableSocket,
  NodeWebSocketClientSlot,
} from "./websocket.js";

type SqliteModule = typeof import("node:sqlite");

const requireFromHere = createRequire(import.meta.url);
let cachedSqlite: SqliteModule | null = null;

function getSqlite(): SqliteModule {
  if (!cachedSqlite) {
    cachedSqlite = requireFromHere("node:sqlite") as SqliteModule;
  }
  return cachedSqlite;
}

type SqlRow = Record<string, unknown>;

type SqlCursor<T extends SqlRow = SqlRow> = {
  toArray(): T[];
  one(): T;
  [Symbol.iterator](): Iterator<T>;
};

type DurableObjectInstance = {
  alarm?: () => void | Promise<void>;
  webSocketMessage?: (
    socket: NodeDurableSocket,
    message: string | ArrayBuffer,
  ) => void | Promise<void>;
  webSocketClose?: (
    socket: NodeDurableSocket,
    code: number,
    reason: string,
    wasClean: boolean,
  ) => void | Promise<void>;
  webSocketError?: (
    socket: NodeDurableSocket,
    error: unknown,
  ) => void | Promise<void>;
};

const upgradeWebSockets = new WeakMap<Response, NodeWebSocketClientSlot>();
let globalsInstalled = false;

/**
 * Installs minimal Web/Workers globals needed by src/worker/GameRoom.ts and
 * src/worker/seo.ts when executing inside standard Node.js without workerd.
 */
export function installNodeWorkerGlobals(): void {
  if (globalsInstalled) return;
  globalsInstalled = true;

  const NativeResponse = globalThis.Response;
  type ResponseBody = ConstructorParameters<typeof Response>[0];
  type ResponseOptions = ResponseInit & {
    webSocket?: NodeWebSocketClientSlot | null;
  };

  class NodeCompatResponse extends NativeResponse {
    constructor(body?: ResponseBody, init?: ResponseOptions) {
      if (init && init.status === 101) {
        super(null, { status: 200, headers: init.headers });
        if (init.webSocket) {
          upgradeWebSockets.set(this, init.webSocket);
        }
        Object.defineProperty(this, "status", {
          value: 101,
          enumerable: true,
          configurable: true,
        });
        Object.defineProperty(this, "webSocket", {
          value: init.webSocket ?? null,
          enumerable: true,
          configurable: true,
        });
      } else {
        super(body, init);
      }
    }

    static override [Symbol.hasInstance](instance: unknown): boolean {
      return instance instanceof NativeResponse;
    }
  }

  class NodeWebSocketPair {
    0: NodeWebSocketClientSlot;
    1: NodeDurableSocket;

    constructor() {
      const server = new NodeDurableSocket();
      this[0] = new NodeWebSocketClientSlot(server);
      this[1] = server;
    }
  }

  class NodeWebSocketRequestResponsePair {
    readonly request: string;
    readonly response: string;

    constructor(request: string, response: string) {
      this.request = request;
      this.response = response;
    }
  }

  const globals = globalThis as Record<string, unknown>;
  globals.Response = NodeCompatResponse;
  globals.WebSocketPair = NodeWebSocketPair;
  globals.WebSocketRequestResponsePair = NodeWebSocketRequestResponsePair;
  if (typeof globals.WebSocket === "undefined") {
    globals.WebSocket = NodeDurableSocket;
  }
}

export function getUpgradeWebSocket(
  response: Response,
): NodeWebSocketClientSlot | null {
  return upgradeWebSockets.get(response) ?? null;
}

class NodeDurableObjectState {
  readonly id: { toString(): string; name: string; jurisdiction?: string };
  readonly storage: {
    readonly sql: {
      exec<T extends SqlRow = SqlRow>(
        query: string,
        ...bindings: unknown[]
      ): SqlCursor<T>;
    };
    transactionSync<T>(fn: () => T): T;
    transaction<T>(
      fn: (txn: {
        get<V = unknown>(key: string): Promise<V | undefined>;
        put<V = unknown>(key: string, value: V): Promise<void>;
        delete(key: string): Promise<boolean>;
      }) => Promise<T>,
    ): Promise<T>;
    getAlarm(): Promise<number | null>;
    setAlarm(scheduledTime: number | Date): Promise<void>;
    deleteAlarm(): Promise<void>;
    deleteAll(): Promise<void>;
  };

  private db: NodeDatabaseSync | null = null;
  private readonly dbPath: string | null;
  private readonly kv = new Map<string, unknown>();
  private kvLock: Promise<unknown> = Promise.resolve();
  private txDepth = 0;
  private sockets = new Set<NodeDurableSocket>();
  private autoResponse: AutoResponsePair | null = null;
  private alarmAt: number | null = null;
  private alarmTimer: ReturnType<typeof setTimeout> | null = null;
  private gate: Promise<unknown> = Promise.resolve();
  private gateBusy = false;
  private instance: DurableObjectInstance | null = null;
  private readonly onEvict: () => void;

  constructor(name: string, dataDir: string | null, onEvict: () => void) {
    this.id = { name, toString: () => name };
    this.onEvict = onEvict;
    if (dataDir) {
      mkdirSync(dataDir, { recursive: true });
      const safe = name.replace(/[^A-Za-z0-9_-]/g, "_");
      this.dbPath = join(dataDir, `${safe}.sqlite`);
    } else {
      this.dbPath = null;
    }

    this.storage = {
      sql: {
        exec: <T extends SqlRow = SqlRow>(
          query: string,
          ...bindings: unknown[]
        ): SqlCursor<T> => {
          if (
            !this.db &&
            this.dbPath &&
            !existsSync(this.dbPath) &&
            /^\s*SELECT\b/i.test(query)
          ) {
            const empty: T[] = [];
            return {
              toArray: () => empty,
              one: () => {
                throw new Error("Expected one SQL row, found 0");
              },
              [Symbol.iterator]: () => empty[Symbol.iterator](),
            };
          }
          const db = this.ensureDb();
          const params = bindings.map((value) => {
            if (value === undefined) return null;
            if (typeof value === "boolean") return Number(value);
            return value as
              | null
              | number
              | bigint
              | string
              | NodeJS.ArrayBufferView;
          });
          const stmt = db.prepare(query);
          const rows = (stmt.all(...params) as SqlRow[]).map(
            (row) => ({ ...row }) as T,
          );
          return {
            toArray: () => rows,
            one: () => {
              if (rows.length === 0) {
                throw new Error("Expected one SQL row, found 0");
              }
              return rows[0];
            },
            [Symbol.iterator]: () => rows[Symbol.iterator](),
          };
        },
      },
      transactionSync: <T>(fn: () => T): T => {
        const db = this.ensureDb();
        const level = this.txDepth;
        this.txDepth += 1;
        db.exec(level === 0 ? "BEGIN" : `SAVEPOINT sp_${level}`);
        try {
          const result = fn();
          db.exec(level === 0 ? "COMMIT" : `RELEASE SAVEPOINT sp_${level}`);
          this.txDepth -= 1;
          return result;
        } catch (error) {
          this.txDepth -= 1;
          try {
            db.exec(
              level === 0 ? "ROLLBACK" : `ROLLBACK TO SAVEPOINT sp_${level}`,
            );
          } catch {
            /* Ignore nested rollback errors */
          }
          throw error;
        }
      },
      transaction: <T>(
        fn: (txn: {
          get<V = unknown>(key: string): Promise<V | undefined>;
          put<V = unknown>(key: string, value: V): Promise<void>;
          delete(key: string): Promise<boolean>;
        }) => Promise<T>,
      ): Promise<T> => {
        const run = this.kvLock.then(() =>
          fn({
            get: async <V = unknown>(key: string) =>
              this.kv.get(key) as V | undefined,
            put: async <V = unknown>(key: string, value: V) => {
              this.kv.set(key, structuredClone(value));
            },
            delete: async (key: string) => this.kv.delete(key),
          }),
        );
        this.kvLock = run.catch(() => {});
        return run;
      },
      getAlarm: async () => this.alarmAt,
      setAlarm: async (scheduledTime: number | Date) => {
        const target =
          scheduledTime instanceof Date
            ? scheduledTime.getTime()
            : scheduledTime;
        this.alarmAt = target;
        if (this.alarmTimer) clearTimeout(this.alarmTimer);
        const delay = Math.max(0, Math.min(2_147_483_647, target - Date.now()));
        this.alarmTimer = setTimeout(() => {
          this.alarmTimer = null;
          this.alarmAt = null;
          void this.enqueue(async () => {
            await this.instance?.alarm?.();
          });
        }, delay);
      },
      deleteAlarm: async () => {
        this.alarmAt = null;
        if (this.alarmTimer) {
          clearTimeout(this.alarmTimer);
          this.alarmTimer = null;
        }
      },
      deleteAll: async () => {
        await this.storage.deleteAlarm();
        this.kv.clear();
        this.sockets.clear();
        if (this.db) {
          try {
            this.db.close();
          } catch {
            /* Already closed */
          }
          this.db = null;
        }
        if (this.dbPath && existsSync(this.dbPath)) {
          try {
            rmSync(this.dbPath, { force: true });
          } catch {
            /* Ignore cleanup failure */
          }
        }
        this.onEvict();
      },
    };
  }

  _bindInstance(instance: DurableObjectInstance): void {
    this.instance = instance;
  }

  blockConcurrencyWhile<T>(fn: () => Promise<T>): Promise<T> {
    const run = (): Promise<T> => {
      try {
        return Promise.resolve(fn());
      } catch (error) {
        return Promise.reject(error);
      }
    };
    const task = this.gateBusy ? this.gate.then(run) : run();
    this.gateBusy = true;
    const settled = task.then(
      () => {
        if (this.gate === settled) this.gateBusy = false;
      },
      () => {
        if (this.gate === settled) this.gateBusy = false;
      },
    );
    this.gate = settled;
    return task;
  }

  setWebSocketAutoResponse(pair?: AutoResponsePair): void {
    this.autoResponse = pair ?? null;
  }

  acceptWebSocket(
    socket: NodeDurableSocket,
    tags: readonly string[] = [],
  ): void {
    this.sockets.add(socket);
    socket._register(tags, {
      onMessage: (ws, message) => {
        void this.enqueue(async () => {
          await this.instance?.webSocketMessage?.(ws, message);
        });
      },
      onClose: (ws, code, reason) => {
        this.sockets.delete(ws);
        void this.enqueue(async () => {
          await this.instance?.webSocketClose?.(ws, code, reason, true);
        });
      },
      onError: (ws, error) => {
        this.sockets.delete(ws);
        void this.enqueue(async () => {
          await this.instance?.webSocketError?.(ws, error);
        });
      },
      getAutoResponse: () => this.autoResponse,
    });
  }

  getWebSockets(tag?: string): NodeDurableSocket[] {
    const all = [...this.sockets];
    return tag === undefined
      ? all
      : all.filter((socket) => socket._hasTag(tag));
  }

  private ensureDb(): NodeDatabaseSync {
    if (!this.db) {
      const { DatabaseSync } = getSqlite();
      this.db = new DatabaseSync(this.dbPath ?? ":memory:");
    }
    return this.db;
  }

  private enqueue(work: () => Promise<void>): Promise<void> {
    const next = this.gate.then(work).catch((error) => {
      console.error("Room task error:", error);
    });
    this.gate = next;
    return next;
  }
}

type DurableObjectConstructor<T extends DurableObjectInstance> = new (
  ctx: unknown,
  env: unknown,
) => T;

export type NodeWorkerModule = {
  GameRoom: DurableObjectConstructor<DurableObjectInstance>;
  Matchmaker: DurableObjectConstructor<DurableObjectInstance>;
  default: {
    fetch(
      request: Request,
      env: unknown,
      executionContext: {
        waitUntil(promise: Promise<unknown>): void;
        passThroughOnException(): void;
      },
    ): Promise<Response>;
  };
};

export type NodeRuntimeHandle = {
  env: Record<string, unknown>;
  fetch(request: Request): Promise<Response>;
  dispose(): Promise<void>;
};

/**
 * Instantiates a pure-Node environment for the Worker app, backing GameRoom
 * and Matchmaker with local Node.js SQLite instances and in-process timers.
 */
export function createNodeWorkerRuntime(
  workerModule: NodeWorkerModule,
  options: {
    dataDir?: string | null;
    assetsFetch: (request: Request) => Promise<Response> | Response;
  },
): NodeRuntimeHandle {
  installNodeWorkerGlobals();

  const rooms = new Map<
    string,
    { state: NodeDurableObjectState; instance: DurableObjectInstance }
  >();
  const matchmakers = new Map<
    string,
    { state: NodeDurableObjectState; instance: DurableObjectInstance }
  >();

  const env: Record<string, unknown> = {
    ROOM_CREATION_RATE_LIMIT: {
      async limit() {
        return { success: true };
      },
    },
    ASSETS: {
      fetch(input: Request | string) {
        const request = typeof input === "string" ? new Request(input) : input;
        return Promise.resolve(options.assetsFetch(request));
      },
    },
    GAME_ROOM: {
      getByName(name: string) {
        let entry = rooms.get(name);
        if (!entry) {
          const state = new NodeDurableObjectState(
            name,
            options.dataDir ?? null,
            () => {
              rooms.delete(name);
            },
          );
          const instance = new workerModule.GameRoom(state, env);
          state._bindInstance(instance);
          entry = { state, instance };
          rooms.set(name, entry);
        }
        return entry.instance;
      },
    },
    MATCHMAKER: {
      getByName(name: string) {
        let entry = matchmakers.get(name);
        if (!entry) {
          const state = new NodeDurableObjectState(name, null, () => {
            matchmakers.delete(name);
          });
          const instance = new workerModule.Matchmaker(state, env);
          state._bindInstance(instance);
          entry = { state, instance };
          matchmakers.set(name, entry);
        }
        return entry.instance;
      },
    },
  };

  const executionContext = {
    waitUntil(promise: Promise<unknown>) {
      void promise.catch((error) => {
        console.error("Background task failed:", error);
      });
    },
    passThroughOnException() {},
  };

  return {
    env,
    fetch(request: Request) {
      return workerModule.default.fetch(request, env, executionContext);
    },
    async dispose() {
      for (const entry of rooms.values()) {
        await entry.state.storage.deleteAlarm();
      }
      for (const entry of matchmakers.values()) {
        await entry.state.storage.deleteAlarm();
      }
      rooms.clear();
      matchmakers.clear();
    },
  };
}
