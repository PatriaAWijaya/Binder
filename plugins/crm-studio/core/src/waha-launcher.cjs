// Launcher for the bundled WAHA sidecar. WAHA calls app.listen(port) with
// no host, which binds every interface, and no WAHA environment variable
// sets the bind host. This entry forces loopback on every TCP listen in
// the process before WAHA loads, then loads the WAHA entry named by
// CRM_WAHA_ENTRY. Unix socket paths pass through unchanged.
"use strict";
const { Server } = require("node:net");
const originalListen = Server.prototype.listen;
function isOptions(v) {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
function cb(v) {
  return typeof v === "function" ? () => v() : undefined;
}
function patchedListen(...args) {
  const [first, second, third, fourth] = args;
  if (isOptions(first)) {
    const callback = cb(second);
    if (typeof first.path === "string") return originalListen.bind(this)(first.path, callback);
    if (typeof first.fd === "number") return originalListen.bind(this)({ fd: first.fd }, callback);
    return originalListen.call(
      this,
      { port: first.port, host: "127.0.0.1", backlog: first.backlog, exclusive: first.exclusive },
      callback,
    );
  }
  const port =
    typeof first === "number" ? first : typeof first === "string" && /^\d+$/.test(first) ? Number(first) : null;
  if (port !== null) {
    const rest = typeof second === "string" ? [third, fourth] : [second, third];
    const backlog = typeof rest[0] === "number" ? rest[0] : undefined;
    const callback = cb(backlog === undefined ? rest[0] : rest[1]);
    if (backlog !== undefined) return originalListen.bind(this)(port, "127.0.0.1", backlog, callback);
    return originalListen.bind(this)(port, "127.0.0.1", callback);
  }
  if (typeof first === "string") return originalListen.bind(this)(first, cb(second));
  return originalListen.bind(this)(cb(first));
}
Object.defineProperty(Server.prototype, "listen", { value: patchedListen, writable: true, configurable: true });
const entry = process.env.CRM_WAHA_ENTRY;
if (!entry) {
  process.stderr.write("crm-studio waha launcher: CRM_WAHA_ENTRY is not set\n");
  process.exit(1);
}
require(entry);
