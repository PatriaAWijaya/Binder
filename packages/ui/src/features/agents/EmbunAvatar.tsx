import {
  type EmbunEyeType,
  type EmbunFinish,
  type EmbunPose,
  type EmbunRole,
  type EmbunShape,
  embunGeometry,
} from "@openbot/brand/embun-avatar";
import type { AvatarColor, AvatarHue } from "@openbot/contracts/ipc";
import { createMemo, For, Show } from "solid-js";

/**
 * The Embun drawing itself, with no box of its own: the surface sizes it through
 * `.agent-avatar > svg`, as it sizes the Bloub. Motion is CSS transform only. The body
 * breathes and the nub sways with a phase lag, so the nub feels carried by the body.
 * `animated` is the caller's gating decision, the same one the Bloub obeys, and reduced
 * motion stops the loop in the stylesheet while the pose stays readable standing still.
 */
export function EmbunAvatar(props: {
  seed: string;
  hue: AvatarHue | null;
  color: AvatarColor | null;
  role: EmbunRole;
  pose: EmbunPose;
  finish?: EmbunFinish | undefined;
  eyeType?: EmbunEyeType | undefined;
  animated: boolean;
}) {
  const geometry = createMemo(() =>
    embunGeometry({
      seed: props.seed,
      hue: props.hue,
      color: props.color,
      role: props.role,
      pose: props.pose,
      finish: props.finish,
      eyeType: props.eyeType,
      size: 32,
    }),
  );
  return (
    <svg
      class={`embun-avatar-svg${props.animated ? " embun-animated" : ""}`}
      viewBox="0 0 64 64"
      aria-hidden="true"
      data-embun-role={props.role}
      data-embun-pose={props.pose}
    >
      <Show when={geometry().shadow}>{(shadow) => <EmbunShapeView shape={shadow()} />}</Show>
      <g transform={geometry().bodyTransform}>
        <g class="embun-body-anim">
          <path class="embun-body" d={geometry().bodyPath} fill={geometry().bodyFill} />
          <Show when={geometry().highlight}>{(highlight) => <EmbunShapeView shape={highlight()} />}</Show>
          <g transform={geometry().nubTransform}>
            <g class="embun-nub-anim" style={{ "transform-origin": geometry().nubOrigin }}>
              <path d={geometry().nubPath} fill={geometry().bodyFill} />
              <Show when={geometry().bead}>{(bead) => <EmbunShapeView shape={bead()} />}</Show>
            </g>
          </g>
          <For each={geometry().eyes}>{(eye) => <EmbunShapeView shape={eye} />}</For>
          <Show when={geometry().mouth}>{(mouth) => <EmbunShapeView shape={mouth()} />}</Show>
        </g>
      </g>
      <For each={geometry().extra}>{(shape) => <EmbunShapeView shape={shape} />}</For>
    </svg>
  );
}

function EmbunShapeView(props: { shape: EmbunShape }) {
  const shape = props.shape;
  if (shape.kind === "path") {
    return (
      <path
        d={shape.d}
        fill={shape.fill}
        stroke={shape.stroke}
        stroke-width={shape.strokeWidth}
        stroke-linecap="round"
        opacity={shape.opacity}
      />
    );
  }
  if (shape.kind === "ellipse") {
    return (
      <ellipse
        cx={shape.cx}
        cy={shape.cy}
        rx={shape.rx}
        ry={shape.ry}
        fill={shape.fill}
        opacity={shape.opacity}
        transform={shape.transform}
      />
    );
  }
  if (shape.kind === "circle") {
    return <circle cx={shape.cx} cy={shape.cy} r={shape.r} fill={shape.fill} opacity={shape.opacity} />;
  }
  if (shape.kind === "ring") {
    return (
      <circle
        cx={shape.cx}
        cy={shape.cy}
        r={shape.r}
        fill="none"
        stroke={shape.stroke}
        stroke-width={shape.strokeWidth}
        stroke-dasharray={shape.dashArray}
        opacity={shape.opacity}
      />
    );
  }
  return (
    <text x={shape.x} y={shape.y} font-size={String(shape.fontSize)} font-weight="700" fill={shape.fill}>
      {shape.text}
    </text>
  );
}
