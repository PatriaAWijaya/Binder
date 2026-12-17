// Atomic JSON store + single-owner daemon lock for the CRM Studio core.
// The daemon is the only process that opens the shared data folder (and,
// through the host, the PGlite database). The standalone shell and the
// BINDER plugin both talk to the daemon over loopback HTTP; neither opens
// the database directly. That is the lock against double WAHA/worker/MCP.

import { randomUUID } from "node:crypto";
import { mkdir, open, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

export async function ensureDir(dir) {
  await mkdir(dir, { recursive: true, mode: 0o700 });
  return dir;
}

export class JsonStore {
  #path;
  #data;
  #queue = Promise.resolve();

  constructor(path, initial) {
    this.#path = path;
    this.#data = initial;
  }

  static async load(path, initial) {
    await ensureDir(dirname(path));
    try {
      const raw = await readFile(path, "utf8");
      return new JsonStore(path, { ...initial, ...JSON.parse(raw) });
    } catch {
      const store = new JsonStore(path, structuredClone(initial));
      await store.#flush();
      return store;
    }
  }

  get data() {
    return this.#data;
  }

  /** Mutate and persist atomically (write temp + rename), serialized. */
  update(mutator) {
    const run = async () => {
      const result = mutator(this.#data);
      await this.#flush();
      return result;
    };
    this.#queue = this.#queue.then(run, run);
    return this.#queue;
  }

  async #flush() {
    const temp = `${this.#path}.tmp-${process.pid}-${randomUUID()}`;
    await writeFile(temp, JSON.stringify(this.#data, null, 2), { mode: 0o600 });
    await rename(temp, this.#path);
  }
}

/**
 * Acquire the single-owner lock for a data folder.
 * Returns { release } or null when another live daemon owns the folder.
 * A stale lock (dead pid) is taken over.
 */
export async function acquireDaemonLock(dataDir, info) {
  await ensureDir(dataDir);
  const lockPath = join(dataDir, "daemon.lock");
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const handle = await open(lockPath, "wx", 0o600);
      await handle.writeFile(JSON.stringify({ pid: process.pid, ...info }));
      await handle.close();
      return {
        lockPath,
        async release() {
          await rm(lockPath, { force: true });
        },
      };
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      let owner = null;
      try {
        owner = JSON.parse(await readFile(lockPath, "utf8"));
      } catch {
        owner = null;
      }
      const alive =
        owner?.pid &&
        (() => {
          try {
            process.kill(owner.pid, 0);
            return true;
          } catch {
            return false;
          }
        })();
      if (alive) return null;
      // Stale lock: remove and retry. A racing taker loses on the next wx.
      const before = await stat(lockPath).catch(() => null);
      if (before) await rm(lockPath, { force: true });
    }
  }
  return null;
}

export async function readDaemonInfo(dataDir) {
  try {
    return JSON.parse(await readFile(join(dataDir, "daemon.json"), "utf8"));
  } catch {
    return null;
  }
}

export async function writeDaemonInfo(dataDir, info) {
  await ensureDir(dataDir);
  const path = join(dataDir, "daemon.json");
  const temp = `${path}.tmp-${process.pid}`;
  await writeFile(temp, JSON.stringify(info), { mode: 0o600 });
  await rename(temp, path);
}

export async function clearDaemonInfo(dataDir) {
  await rm(join(dataDir, "daemon.json"), { force: true });
}
