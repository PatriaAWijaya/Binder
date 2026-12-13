import type { ComputerUseHighlightPlacement } from "@openbot/contracts/ipc";
import { createSignal, For, onSettled } from "solid-js";
import { ComputerUseAgentCursor } from "./ComputerUseAgentCursor";
import { ComputerUseWindowHighlight } from "./ComputerUseWindowHighlight";
import { computerUsePort } from "./computer-use-port";

/**
 * The whole content of the overlay window BINDER lays over the desktop while an agent works.
 *
 * The window covers the whole desktop and stays where it is; this surface draws each rim at the
 * place main sends, one for each agent that works, so following a window the user drags costs a
 * repaint rather than a window move on every frame. The same message carries each agent cursor,
 * which is drawn here wherever the driver draws none.
 *
 * The window is transparent, click-through and never focused, so this surface holds no control and
 * invokes nothing: the placements arrive on a one-way channel. That keeps a window which floats
 * over another application free of any channel it could be driven through.
 */
export function ComputerUseHighlightSurface() {
  const [placements, setPlacements] = createSignal<readonly ComputerUseHighlightPlacement[]>([]);
  onSettled(() => computerUsePort().computerUse.onHighlightPlacement(setPlacements));
  return (
    <div class="computer-use-highlight-surface">
      <For each={placements()}>
        {(current) => (
          <>
            <div
              class="computer-use-highlight-surface-frame"
              style={{
                left: `${current.x}px`,
                top: `${current.y}px`,
                width: `${current.width}px`,
                height: `${current.height}px`,
              }}
            >
              <ComputerUseWindowHighlight
                windowTitle={current.windowTitle}
                cornerRadius={current.cornerRadius}
                width={current.width}
                height={current.height}
                // In the rim's own pixels: main sends them on the overlay, and the rim sits at the
                // window, so the window's own corner comes off each of them.
                covered={current.covered.map((area) => ({
                  ...area,
                  x: area.x - current.x,
                  y: area.y - current.y,
                }))}
              />
            </div>
            {/*
             * Outside the frame, because the cursor is placed on the overlay and not on the window: an
             * agent aims at a point the window it works in does not always hold, and a cursor cut off at
             * the edge of that window would say the action stopped there.
             */}
            {current.cursor ? <ComputerUseAgentCursor x={current.cursor.x} y={current.cursor.y} /> : null}
          </>
        )}
      </For>
    </div>
  );
}
