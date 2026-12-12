import { type ChildProcess, spawn } from "node:child_process";
import { createServer } from "node:net";
import type { ProcessAdapter, ProcessExitInfo, ProcessHandle, ServiceDefinition, SpawnContext } from "./types";

function buildEnv(definition: ServiceDefinition, context: SpawnContext): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined) {
      env[key] = value;
    }
  }
  Object.assign(env, definition.command?.env ?? {});
  // context.env menang terakhir
  Object.assign(env, context.env);
  return env;
}

export function createNodeProcessAdapter(): ProcessAdapter {
  return {
    spawn(definition: ServiceDefinition, context: SpawnContext): ProcessHandle {
      const command = definition.command;
      if (!command) {
        throw new Error(`Service ${definition.id} has no command for the node process adapter`);
      }

      let child: ChildProcess;
      try {
        child = spawn(command.file, command.args ?? [], {
          cwd: command.cwd,
          env: buildEnv(definition, context),
          shell: false,
          detached: false,
          stdio: "ignore",
          windowsHide: true,
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(`Failed to spawn ${command.file}: ${message}`);
      }

      let finished = false;
      let spawnError: string | undefined;

      const exited = new Promise<ProcessExitInfo>((resolve) => {
        child.on("exit", (code, signal) => {
          finished = true;
          resolve({ code, signal });
        });
        // Listener error dipasang permanen agar error susulan tidak menjadi unhandled.
        child.on("error", (error) => {
          spawnError = error.message;
          finished = true;
          resolve({ code: null, signal: null });
        });
      });

      return {
        // Bila spawn gagal secara asinkron (misalnya ENOENT), pid tidak ada dan error datang lewat event.
        // Nilai -1 dipakai sebagai penanda, kill tidak pernah memakai pid ini.
        pid: child.pid ?? -1,
        exited,
        kill(signal = "SIGTERM"): void {
          if (finished || spawnError !== undefined) {
            return;
          }
          try {
            child.kill(signal);
          } catch {
            // Proses sudah mati atau tidak bisa disinyal, abaikan.
          }
        },
      };
    },
  };
}

/**
 * Meminta port kosong dari OS di 127.0.0.1.
 *
 * Catatan jujur: ada celah waktu (race) antara server ditutup di sini dan layanan
 * benar benar membuka port tersebut. Dalam celah itu proses lain bisa saja mengambil port yang sama.
 * Fungsi ini hanya mengurangi kemungkinan bentrok, tidak menjaminnya.
 * Pemanggil sebaiknya siap menangani kegagalan layanan akibat port terpakai.
 */
export async function allocateLoopbackPort(): Promise<number> {
  return new Promise<number>((resolve, reject) => {
    const server = createServer();
    server.unref();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (address === null || typeof address === "string") {
        server.close(() => reject(new Error("Could not determine allocated loopback port")));
        return;
      }
      const port = address.port;
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }
        resolve(port);
      });
    });
  });
}
