import { createConnection, type Socket } from "node:net";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { Effect, Option, Schema, Semaphore } from "effect";
import type { Display, Rectangle, Screen } from "electron";

const logger = createOpenBotLogger("linux-hyprland-overlay");

const REQUEST_TIMEOUT = "2 seconds";
const RESERVED_AREA_EVENTS = ["openlayer>>", "closelayer>>", "monitoradded", "monitorremoved", "configreloaded>>"];
const ASPECT_RATIO_TOLERANCE = 0.02;

class HyprlandRequestFailure extends Schema.TaggedError<HyprlandRequestFailure>()("HyprlandRequestFailure", {
  cause: Schema.Defect(),
}) {}

const HyprlandMonitor = Schema.Struct({
  x: Schema.Number,
  y: Schema.Number,
  width: Schema.Number,
  height: Schema.Number,
  scale: Schema.Number,
  transform: Schema.Number,
  reserved: Schema.Tuple([Schema.Number, Schema.Number, Schema.Number, Schema.Number]),
});
type HyprlandMonitor = typeof HyprlandMonitor.Type;

const decodeMonitors = Schema.decodeUnknownOption(Schema.fromJsonString(Schema.Array(HyprlandMonitor)));

type OverlayScreen = Pick<
  Screen,
  "getAllDisplays" | "getPrimaryDisplay" | "getDisplayMatching" | "getCursorScreenPoint"
>;

function hyprlandDirectory(environment: NodeJS.ProcessEnv): string | null {
  const signature = environment.HYPRLAND_INSTANCE_SIGNATURE?.trim();
  const runtimeDirectory = environment.XDG_RUNTIME_DIR?.trim();
  if (!signature || !runtimeDirectory || signature.includes("/")) return null;
  return join(runtimeDirectory, "hypr", signature);
}

function request(directory: string, command: string): Effect.Effect<string, HyprlandRequestFailure> {
  return Effect.callback<string, HyprlandRequestFailure>((resume) => {
    const chunks: Buffer[] = [];
    let finished = false;
    const finish = (result: Effect.Effect<string, HyprlandRequestFailure>) => {
      if (finished) return;
      finished = true;
      resume(result);
    };
    const socket = createConnection(join(directory, ".socket.sock"), () => socket.end(command));
    socket.on("data", (chunk: Buffer) => chunks.push(chunk));
    socket.on("error", (cause) => finish(Effect.fail(new HyprlandRequestFailure({ cause }))));
    socket.on("close", () => finish(Effect.succeed(Buffer.concat(chunks).toString("utf8"))));
    return Effect.sync(() => {
      finished = true;
      socket.destroy();
    });
  }).pipe(
    Effect.timeoutOrElse({
      duration: REQUEST_TIMEOUT,
      orElse: () => Effect.fail(new HyprlandRequestFailure({ cause: new Error("Hyprland did not answer.") })),
    }),
  );
}

function listenToHyprlandEvents(directory: string, onEvent: (line: string) => void): Socket {
  let pending = "";
  const events = createConnection(join(directory, ".socket2.sock"));
  events.on("error", (error) => logger.warn("Could not read the Hyprland window events:", toLogValue(error)));
  events.on("data", (chunk: Buffer) => {
    const lines = (pending + chunk.toString("utf8")).split("\n");
    pending = lines.pop() ?? "";
    for (const line of lines) onEvent(line);
  });
  return events;
}

function logicalSize(monitor: HyprlandMonitor): { width: number; height: number } {
  const rotated = monitor.transform % 2 === 1;
  return {
    width: (rotated ? monitor.height : monitor.width) / monitor.scale,
    height: (rotated ? monitor.width : monitor.height) / monitor.scale,
  };
}

function reservedWorkArea(display: Display, monitor: HyprlandMonitor): Rectangle | null {
  const size = logicalSize(monitor);
  const { bounds } = display;
  if (size.width <= 0 || size.height <= 0 || bounds.width <= 0 || bounds.height <= 0) return null;
  if (Math.abs(bounds.width / bounds.height - size.width / size.height) > ASPECT_RATIO_TOLERANCE) return null;
  const xScale = bounds.width / size.width;
  const yScale = bounds.height / size.height;
  const [left, top, right, bottom] = monitor.reserved;
  const x = Math.round(bounds.x + left * xScale);
  const y = Math.round(bounds.y + top * yScale);
  const endX = Math.round(bounds.x + bounds.width - right * xScale);
  const endY = Math.round(bounds.y + bounds.height - bottom * yScale);
  return endX > x && endY > y ? { x, y, width: endX - x, height: endY - y } : null;
}

function byPosition(first: { x: number; y: number }, second: { x: number; y: number }): number {
  return first.x - second.x || first.y - second.y;
}

export class HyprlandWorkAreas {
  readonly #directory: string;
  readonly #listeners = new Set<() => void>();
  readonly #oneRead = Semaphore.makeUnsafe(1);
  #monitors: readonly HyprlandMonitor[] = [];
  #events: Socket | null = null;

  constructor(directory: string) {
    this.#directory = directory;
  }

  start(): void {
    if (this.#events) return;
    this.#events = listenToHyprlandEvents(this.#directory, (line) => {
      if (RESERVED_AREA_EVENTS.some((event) => line.startsWith(event))) this.refresh();
    });
    this.refresh();
  }

  onChange(listener: () => void): void {
    this.#listeners.add(listener);
    if (this.#monitors.length > 0) listener();
  }

  screen(screen: OverlayScreen): OverlayScreen {
    const displays = () => this.#withReservedAreas(screen.getAllDisplays());
    const current = (display: Display) => displays().find((candidate) => candidate.id === display.id) ?? display;
    return {
      getAllDisplays: displays,
      getPrimaryDisplay: () => current(screen.getPrimaryDisplay()),
      getDisplayMatching: (rectangle) => current(screen.getDisplayMatching(rectangle)),
      getCursorScreenPoint: () => screen.getCursorScreenPoint(),
    };
  }

  dispose(): void {
    this.#listeners.clear();
    this.#events?.destroy();
    this.#events = null;
  }

  #withReservedAreas(displays: Display[]): Display[] {
    if (this.#monitors.length !== displays.length) return displays;
    const monitors = [...this.#monitors].sort(byPosition);
    const ordered = [...displays].sort((first, second) => byPosition(first.bounds, second.bounds));
    const workAreas = new Map(
      ordered.map((display, index) => {
        const monitor = monitors[index];
        return [display.id, monitor ? reservedWorkArea(display, monitor) : null];
      }),
    );
    return displays.map((display) => {
      const workArea = workAreas.get(display.id);
      return workArea && !isDeepStrictEqual(workArea, display.workArea) ? { ...display, workArea } : display;
    });
  }

  #keep(answer: string): void {
    const monitors = decodeMonitors(answer);
    if (Option.isNone(monitors) || isDeepStrictEqual(monitors.value, this.#monitors)) return;
    this.#monitors = monitors.value;
    for (const listener of this.#listeners) listener();
  }

  refresh(): void {
    Effect.runFork(
      request(this.#directory, "j/monitors").pipe(
        Effect.map((answer) => this.#keep(answer)),
        this.#oneRead.withPermits(1),
        Effect.catch((error) =>
          Effect.sync(() => logger.warn("Could not read the Hyprland monitors:", toLogValue(error.cause))),
        ),
      ),
    );
  }
}

export function watchHyprlandWorkAreas(environment: NodeJS.ProcessEnv): HyprlandWorkAreas | null {
  const directory = hyprlandDirectory(environment);
  if (process.platform !== "linux" || !directory) return null;
  const workAreas = new HyprlandWorkAreas(directory);
  workAreas.start();
  return workAreas;
}
