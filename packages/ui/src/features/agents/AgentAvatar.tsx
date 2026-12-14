import type { AvatarMood } from "@openbot/brand/bloub-avatar-motion";
import {
  EMBUN_POSE_FOR_MOOD,
  type EmbunEyeType,
  type EmbunFinish,
  type EmbunPose,
  type EmbunRole,
} from "@openbot/brand/embun-avatar";
import type { AgentStepActivity, AvatarColor, AvatarHue } from "@openbot/contracts/ipc";
import { prefersReducedMotion } from "@openbot/ui/utils";
import { createEffect, createMemo, createSignal, onSettled, Show } from "solid-js";
import { useAmbientMotion } from "../../ambient-motion";
import type { AvatarMotion } from "../../bloub-avatar";
import type { AgentProfile } from "../../data";
import { documentFocused } from "../../document-focus";
import { documentSoftwareRendering } from "../../document-rendering";
import { observeOnScreen } from "../../on-screen";
import { EmbunAvatar } from "./EmbunAvatar";

/*
 * The agent avatar is Embun gradasi on every surface: one smooth gradient mass with no nub,
 * tail, ring or dot. The role mark is colour only. A custom picture the owner uploaded wins over the generated
 * Embun. A seed from before Embun draws the Embun nearest the choice it carried, through the
 * one reading in `@openbot/brand/embun-avatar`, so no surface draws a shape, eyes or colour
 * from before Embun. The mood chooses the pose and never the silhouette or the colour.
 */

/** A photo has no face to move, so a busy agent's photo breathes: a slow scale of the whole circle. */
const PHOTO_BREATHE = "0.03";

/** The moods that move on their own, so the avatar runs without hover. */
const BUSY_MOODS: ReadonlySet<AvatarMood> = new Set(["working", "connecting"]);

// Motions that rest until pointer/focus arrives. The sidebar is not virtualized, so every
// row would otherwise animate on screen. A mood with its own motion keeps animating as the
// busy signal.
const STATIC_MOTIONS: ReadonlySet<AvatarMotion> = new Set(["hover", "idle"]);

// Hover group lookup: the first `[data-avatar-hover]`/control ancestor, since dialogs and
// scroll regions with `[tabindex]` are too wide to count as one.
const HOVER_GROUP = "[data-avatar-hover], button, a, [role='button'], [role='link'], [role='menuitem']";

/** How a step activity poses the face. The body and colour stay the seed's. */
const ACTIVITY_POSES: Readonly<Record<AgentStepActivity, EmbunPose>> = {
  searching: "listening",
  browsing: "listening",
  reading: "thinking",
  running: "working",
  editing: "working",
  delegating: "success",
  working: "working",
  reviewing: "thinking",
};

/** The poses a working avatar cycles where a badge already shows the work. */
const WORKING_POSES: readonly EmbunPose[] = ["working", "thinking", "listening"];
const WORKING_POSE_MIN_MS = 700;
const WORKING_POSE_MAX_MS = 3200;
/** A step pose stays at least this long, so a fast step does not flicker the face. */
const ACTIVITY_HOLD_MS = 1_400;

interface AgentAvatarProps {
  agent?: Pick<AgentProfile, "avatarSeed" | "avatarHue" | "avatarColor" | "avatarUrl"> | undefined;
  seed?: string | undefined;
  hue?: AvatarHue | null;
  /** The exact colour, which wins over `hue`. With `hue` set, the agent's colour is not used. */
  color?: AvatarColor | null | undefined;
  url?: string | null | undefined;
  motion?: AvatarMotion;
  /** What the agent is doing. It chooses the pose, never the silhouette. */
  mood?: AvatarMood;
  animationOffset?: number;
  /** The Embun finish a preview shows, in place of the seed's. */
  finish?: EmbunFinish;
  /** The Embun eye type a preview shows, in place of the seed's. */
  eyeType?: EmbunEyeType;
  /**
   * The avatar attends to the pointer: it wears the listening pose and moves without hover,
   * so use it only where few avatars show. A photo avatar and reduced motion ignore it.
   */
  followPointer?: boolean;
  /**
   * A working avatar cycles poses where a mark beside it already shows the work, such as the
   * sidebar badge.
   */
  workingFaces?: boolean;
  /** What the running step of a working agent does. It poses the face for that step. */
  activity?: AgentStepActivity | null | undefined;
  /**
   * The Embun role mark, colour only: a CEO wears a three-colour gradient, a division head
   * and a plain agent wear two colours. A custom picture keeps drawing as it did.
   */
  embunRole?: EmbunRole;
  /** The Embun pose by name. Without it the mood chooses the pose. */
  embunPose?: EmbunPose;
  class?: string;
  style?: Record<string, string>;
}

export function AgentAvatar(props: AgentAvatarProps) {
  // Memos, so that a new `agent` object with the same values changes nothing: each update of
  // a list brings new objects, and an effect runs again also on an equal value.
  const seed = createMemo(() => props.seed ?? props.agent?.avatarSeed ?? "agent");
  const hue = createMemo(() => (props.hue !== undefined ? props.hue : (props.agent?.avatarHue ?? null)));
  const color = createMemo(() =>
    props.color !== undefined || props.hue !== undefined ? (props.color ?? null) : (props.agent?.avatarColor ?? null),
  );
  const motion = () => props.motion ?? "hover";
  const url = createMemo(() => (props.url !== undefined ? props.url : (props.agent?.avatarUrl ?? null)));
  const mood = (): AvatarMood => props.mood ?? "idle";
  const [imageFailed, setImageFailed] = createSignal(false);
  createEffect(
    () => url(),
    () => {
      setImageFailed(false);
    },
  );
  const className = () => `agent-avatar agent-avatar-motion-${motion()} ${props.class ?? ""}`;
  const ambientMotion = useAmbientMotion();
  const breathe = () => (BUSY_MOODS.has(mood()) && ambientMotion() ? PHOTO_BREATHE : undefined);
  const photoStyle = (): Record<string, string> => {
    const amount = breathe();
    return amount ? { ...props.style, "--agent-avatar-breathe": amount } : { ...props.style };
  };
  return (
    <Show
      when={url() && !imageFailed()}
      fallback={
        <GeneratedAvatar
          seed={seed()}
          hue={hue()}
          color={color()}
          motion={motion()}
          mood={mood()}
          finish={props.finish}
          eyeType={props.eyeType}
          followPointer={props.followPointer === true}
          workingFaces={props.workingFaces === true}
          activity={props.activity ?? null}
          embunRole={props.embunRole ?? "agent"}
          embunPose={props.embunPose}
          class={className()}
          style={props.style}
        />
      }
    >
      <span
        class={`${className()} agent-avatar-custom`}
        style={photoStyle()}
        data-avatar="image"
        data-mood={mood()}
        data-breathe={breathe()}
        aria-hidden="true"
      >
        <AvatarImage url={url()} onFailed={() => setImageFailed(true)} />
      </span>
    </Show>
  );
}

function AvatarImage(props: { url: string | null; onFailed: () => void }) {
  return <img src={props.url ?? ""} alt="" draggable={false} onError={() => props.onFailed()} />;
}

function GeneratedAvatar(props: {
  seed: string;
  hue: AvatarHue | null;
  color: AvatarColor | null;
  motion: AvatarMotion;
  mood: AvatarMood;
  finish?: EmbunFinish | undefined;
  eyeType?: EmbunEyeType | undefined;
  followPointer: boolean;
  workingFaces: boolean;
  activity: AgentStepActivity | null;
  embunRole: EmbunRole;
  embunPose?: EmbunPose | undefined;
  class: string;
  style?: Record<string, string> | undefined;
}) {
  let element: HTMLSpanElement | undefined;
  const [interacting, setInteracting] = createSignal(false);
  const [prefersReduced, setPrefersReduced] = createSignal(prefersReducedMotion());
  const [onScreen, setOnScreen] = createSignal(true);
  const reducedMotion = () => prefersReduced() || documentSoftwareRendering();
  const ambientMotion = useAmbientMotion();
  const cyclesPoses = () => props.workingFaces && props.mood === "working";
  const [workingPose, setWorkingPose] = createSignal<EmbunPose>("working");
  const requestedActivity = () =>
    props.mood === "working" && !props.workingFaces && !reducedMotion() ? props.activity : null;
  const shownActivity = createHeldActivity(requestedActivity, ACTIVITY_HOLD_MS);
  const hovered = () => interacting() && !reducedMotion() && props.mood === "idle" && props.embunPose === undefined;
  const pose = (): EmbunPose => {
    if (props.embunPose) return props.embunPose;
    if (cyclesPoses()) return reducedMotion() ? "working" : workingPose();
    const activity = shownActivity();
    if (activity) return ACTIVITY_POSES[activity];
    if (hovered() || props.followPointer) return "listening";
    return EMBUN_POSE_FOR_MOOD[props.mood];
  };
  // A mood that carries its own motion has to be seen without being pointed at, and so does
  // an avatar that attends to the pointer. The resting moods keep the hover gating.
  const animated = () =>
    props.followPointer ||
    (BUSY_MOODS.has(props.mood) && ambientMotion()) ||
    (!STATIC_MOTIONS.has(props.motion) && documentFocused()) ||
    interacting();

  createEffect(
    () => cyclesPoses() && !reducedMotion() && ambientMotion() && onScreen(),
    (cycling) => {
      if (!cycling) return;
      let timer = 0;
      const schedule = () => {
        timer = window.setTimeout(
          () => {
            setWorkingPose((current) => {
              const choices = WORKING_POSES.filter((candidate) => candidate !== current);
              return choices[Math.floor(Math.random() * choices.length)] ?? "working";
            });
            schedule();
          },
          WORKING_POSE_MIN_MS + Math.random() * (WORKING_POSE_MAX_MS - WORKING_POSE_MIN_MS),
        );
      };
      schedule();
      return () => window.clearTimeout(timer);
    },
  );

  onSettled(() => {
    const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const syncReducedMotion = () => setPrefersReduced(media?.matches ?? false);
    syncReducedMotion();
    media?.addEventListener?.("change", syncReducedMotion);
    const stopObservingVisibility = element ? observeOnScreen(element, setOnScreen) : undefined;
    const group = element?.closest<HTMLElement>(`${HOVER_GROUP}, [tabindex]`);
    const interactionTarget = group?.matches(HOVER_GROUP) ? group : element;
    const startInteraction = () => setInteracting(true);
    const stopInteraction = () => setInteracting(false);
    // Only keyboard focus starts the avatar. A click leaves the focus on the button it lands
    // on, and the window gives that button `focusin` again each time it comes back to the
    // front. No pointer is there to leave, so the avatar moved until the next click.
    const startFocusInteraction = (event: FocusEvent) => {
      if (event.target instanceof Element && event.target.matches(":focus-visible")) startInteraction();
    };
    const stopFocusInteraction = (event: FocusEvent) => {
      if (!(event.relatedTarget instanceof Node) || !interactionTarget?.contains(event.relatedTarget)) {
        stopInteraction();
      }
    };
    interactionTarget?.addEventListener("pointerenter", startInteraction);
    interactionTarget?.addEventListener("pointerleave", stopInteraction);
    interactionTarget?.addEventListener("focusin", startFocusInteraction);
    interactionTarget?.addEventListener("focusout", stopFocusInteraction);
    return () => {
      stopObservingVisibility?.();
      media?.removeEventListener?.("change", syncReducedMotion);
      interactionTarget?.removeEventListener("pointerenter", startInteraction);
      interactionTarget?.removeEventListener("pointerleave", stopInteraction);
      interactionTarget?.removeEventListener("focusin", startFocusInteraction);
      interactionTarget?.removeEventListener("focusout", stopFocusInteraction);
    };
  });

  return (
    <span
      ref={element}
      class={`${props.class} agent-avatar-embun`}
      style={props.style}
      data-avatar="generated"
      data-avatar-kind="embun"
      data-mood={props.mood}
      aria-hidden="true"
    >
      <EmbunAvatar
        seed={props.seed}
        hue={props.hue}
        color={props.color}
        role={props.embunRole}
        pose={pose()}
        finish={props.finish}
        eyeType={props.eyeType}
        animated={animated() && !reducedMotion()}
      />
    </span>
  );
}

/**
 * `value`, but a new activity waits until the one before it has shown for `holdMs`. Only the
 * newest waiting activity shows, so a run of fast steps ends on the last one.
 */
function createHeldActivity(value: () => AgentStepActivity | null, holdMs: number): () => AgentStepActivity | null {
  const [shown, setShown] = createSignal<AgentStepActivity | null>(null);
  let shownAt = 0;
  createEffect(value, (next) => {
    const wait = shownAt + holdMs - Date.now();
    const show = () => {
      shownAt = Date.now();
      setShown(next);
    };
    if (wait <= 0) {
      show();
      return;
    }
    const timer = window.setTimeout(show, wait);
    return () => window.clearTimeout(timer);
  });
  return shown;
}
