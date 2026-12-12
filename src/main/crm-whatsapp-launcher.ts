// Launcher for the bundled WAHA sidecar. WAHA calls `app.listen(port)` with
// no host, which binds every interface, and no WAHA environment variable
// sets the bind host. This entry forces loopback on every TCP listen in the
// process before WAHA loads, then loads the WAHA entry named by
// `BINDER_WAHA_ENTRY`. Unix socket paths pass through unchanged. The
// supervisor owns the process; this file only binds and loads.

import { Server } from "node:net";

const originalListen = Server.prototype.listen;

interface ListenOptions {
  readonly [key: string]: unknown;
}

function isOptionsObject(value: unknown): value is ListenOptions {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asCallback(value: unknown): (() => void) | undefined {
  return typeof value === "function" ? () => value() : undefined;
}

function numberField(options: ListenOptions, key: string): number | undefined {
  const value = options[key];
  return typeof value === "number" ? value : undefined;
}

function booleanField(options: ListenOptions, key: string): boolean | undefined {
  const value = options[key];
  return typeof value === "boolean" ? value : undefined;
}

function patchedListen(this: Server, ...args: unknown[]): Server {
  const [first, second, third, fourth] = args;
  // listen(options[, callback]): force host unless it is a unix socket path.
  if (isOptionsObject(first)) {
    const callback = asCallback(second);
    if (typeof first.path === "string") return originalListen.bind(this)(first.path, callback);
    const fd = numberField(first, "fd");
    if (fd !== undefined) return originalListen.bind(this)({ fd }, callback);
    return originalListen.call(
      this,
      {
        port: numberField(first, "port"),
        host: "127.0.0.1",
        backlog: numberField(first, "backlog"),
        exclusive: booleanField(first, "exclusive"),
        readableAll: booleanField(first, "readableAll"),
        writableAll: booleanField(first, "writableAll"),
        ipv6Only: booleanField(first, "ipv6Only"),
      },
      callback,
    );
  }
  // listen(port[, host][, backlog][, callback]). WAHA passes the port as a
  // string, which Node still binds as a TCP port.
  const port =
    typeof first === "number" ? first : typeof first === "string" && /^\d+$/u.test(first) ? Number(first) : null;
  if (port !== null) {
    const rest = typeof second === "string" ? [third, fourth] : [second, third];
    const backlog = typeof rest[0] === "number" ? rest[0] : undefined;
    const callback = asCallback(backlog === undefined ? rest[0] : rest[1]);
    if (backlog !== undefined) return originalListen.bind(this)(port, "127.0.0.1", backlog, callback);
    return originalListen.bind(this)(port, "127.0.0.1", callback);
  }
  // listen(path[, callback]) and listen(callback).
  if (typeof first === "string") return originalListen.bind(this)(first, asCallback(second));
  return originalListen.bind(this)(asCallback(first));
}

Object.defineProperty(Server.prototype, "listen", { value: patchedListen, writable: true, configurable: true });

const entry = process.env.BINDER_WAHA_ENTRY;
if (!entry) {
  process.stderr.write("crm-whatsapp launcher: BINDER_WAHA_ENTRY is not set\n");
  process.exit(1);
}

// The WAHA entry is a CommonJS bundle outside this build. Loading it by path
// keeps its own dependency tree intact in the packaged resources.
// eslint-disable-next-line @typescript-eslint/no-require-imports
require(entry);
