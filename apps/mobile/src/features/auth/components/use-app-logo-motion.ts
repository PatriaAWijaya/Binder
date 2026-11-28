import { useCallback, useEffect, useRef } from "react";
import {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { haptics } from "@/shared/lib/haptics";
import { useReducedMotion } from "@/shared/lib/motion";

export type AppLogoAnimation = "none" | "blink";

const PULSE_INTERVAL_MS = 4_800;
const PULSE_START_DELAY_MS = 2_112;
const PULSE_HALF_DURATION_MS = 96;
const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const TAP_DURATION_MS = 360;
const TAP_CLOSE_DURATION_MS = 137;
const TAP_HOLD_DURATION_MS = 72;
const TAP_OPEN_DURATION_MS = TAP_DURATION_MS - TAP_CLOSE_DURATION_MS - TAP_HOLD_DURATION_MS;
const TAP_ROTATE_DURATION_MS = 173;
const TAP_ROTATE_RECOVERY_DURATION_MS = TAP_DURATION_MS - TAP_ROTATE_DURATION_MS;

/**
 * One pulse. A timer starts each one, so the display does not draw frames in the long still time
 * between pulses, as a repeated animation with a delay does.
 */
function createPulseAnimation(): number {
  return withSequence(
    ReduceMotion.Never,
    withTiming(0.97, { duration: PULSE_HALF_DURATION_MS, easing: EASE_IN_OUT }),
    withTiming(1, { duration: PULSE_HALF_DURATION_MS, easing: EASE_IN_OUT }),
  );
}

export function useAppLogoMotion({ animation }: { animation: AppLogoAnimation }) {
  const reduceMotion = useReducedMotion();
  const markScale = useSharedValue(1);
  const markScaleY = useSharedValue(1);
  const markRotate = useSharedValue(0);
  const resumePulseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pulseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stopMarkAnimations = useCallback(() => {
    if (pulseTimer.current) clearTimeout(pulseTimer.current);
    pulseTimer.current = null;
    cancelAnimation(markScale);
    cancelAnimation(markScaleY);
    cancelAnimation(markRotate);
  }, [markRotate, markScale, markScaleY]);

  const resetMark = useCallback(() => {
    markScale.set(1);
    markScaleY.set(1);
    markRotate.set(0);
  }, [markRotate, markScale, markScaleY]);

  const startIdlePulse = useCallback(() => {
    stopMarkAnimations();
    resetMark();

    if (animation !== "blink" || reduceMotion) return;

    const pulse = () => {
      markScale.set(createPulseAnimation());
      pulseTimer.current = setTimeout(pulse, PULSE_INTERVAL_MS);
    };
    pulseTimer.current = setTimeout(pulse, PULSE_START_DELAY_MS);
  }, [animation, markScale, reduceMotion, resetMark, stopMarkAnimations]);

  useEffect(() => {
    startIdlePulse();

    return () => {
      if (resumePulseTimer.current) clearTimeout(resumePulseTimer.current);
      stopMarkAnimations();
    };
  }, [startIdlePulse, stopMarkAnimations]);

  const handlePressIn = useCallback(() => {
    void haptics.impact();

    if (resumePulseTimer.current) clearTimeout(resumePulseTimer.current);
    stopMarkAnimations();
    resetMark();

    if (!reduceMotion) {
      markScaleY.set(
        withSequence(
          ReduceMotion.Never,
          withTiming(0.92, { duration: TAP_CLOSE_DURATION_MS, easing: EASE_OUT }),
          withDelay(TAP_HOLD_DURATION_MS, withTiming(0.92, { duration: 0 })),
          withTiming(1, { duration: TAP_OPEN_DURATION_MS, easing: EASE_OUT }),
        ),
      );
      markRotate.set(
        withSequence(
          ReduceMotion.Never,
          withTiming(-4, { duration: TAP_ROTATE_DURATION_MS, easing: EASE_OUT }),
          withTiming(0, { duration: TAP_ROTATE_RECOVERY_DURATION_MS, easing: EASE_OUT }),
        ),
      );
    }

    resumePulseTimer.current = setTimeout(startIdlePulse, TAP_DURATION_MS);
  }, [markRotate, markScaleY, reduceMotion, resetMark, startIdlePulse, stopMarkAnimations]);

  const markAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: markScale.get() }, { scaleY: markScaleY.get() }, { rotate: `${markRotate.get()}deg` }],
  }));
  return { handlePressIn, markAnimatedStyle };
}
