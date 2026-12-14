import {
  type EmbunEyeType,
  type EmbunFinish,
  type EmbunPose,
  type EmbunRole,
  type EmbunShape,
  embunGeometry,
} from "@openbot/brand/embun-avatar";
import type { AvatarColor, AvatarHue } from "@openbot/contracts/ipc";
import { createMemo, createUniqueId, For, Show } from "solid-js";

/**
 * The Embun gradasi drawing itself, with no box of its own: the surface sizes it through
 * `.agent-avatar > svg`. One smooth gradient mass traced from the approved reference, no
 * nub, ring or dot. The role mark is colour only, three gradient stops for a CEO and two
 * for every other role. Each instance owns its gradient definition under a unique id, so
 * a long list never shares or loses a fill when a neighbour unmounts. Motion is the CSS
 * breathing loop, gated by the caller and by reduced motion in the stylesheet.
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
  const gradientId = `embun-${createUniqueId()}`;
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
      data-embun-finish={geometry().finish}
      data-embun-palette={geometry().palette}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0.25" y2="1">
          <For each={geometry().stops}>{(stop) => <stop offset={stop.offset} stop-color={stop.color} />}</For>
        </linearGradient>
      </defs>
      <Show when={geometry().shadow}>{(shadow) => <EmbunShapeView shape={shadow()} />}</Show>
      <g transform={geometry().bodyTransform}>
        <g class="embun-body-anim">
          <path class="embun-body" d={geometry().bodyPath} fill={`url(#${gradientId})`} />
          <For each={geometry().highlights}>{(shape) => <EmbunShapeView shape={shape} />}</For>
          <For each={geometry().speckles}>{(shape) => <EmbunShapeView shape={shape} />}</For>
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
