import { APP_LOGO_MARK_PATH, APP_LOGO_SIZE } from "@openbot/brand/app-logo-shape";
import { Pressable, View } from "react-native";
import Animated from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { useCSSVariable } from "uniwind";
import { type AppLogoAnimation, useAppLogoMotion } from "@/features/auth/components/use-app-logo-motion";
import { useText } from "@/shared/lib/text";

export interface AppLogoProps {
  animation?: AppLogoAnimation;
  interactive?: boolean;
  size?: number;
}

function resolveColor(value: string | number | undefined, fallback: string): string {
  return String(value ?? fallback);
}

export function AppLogo({ animation = "none", interactive = false, size = APP_LOGO_SIZE }: AppLogoProps) {
  const { t } = useText();
  const markColor = resolveColor(useCSSVariable("--openbot-logo-production"), "#0c78f2");
  const { handlePressIn, markAnimatedStyle } = useAppLogoMotion({ animation });
  const markCenter = (APP_LOGO_SIZE / 2) * (size / APP_LOGO_SIZE);

  const logo = (
    <View
      style={{ height: size, width: size }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View
        pointerEvents="none"
        style={[
          { height: size, left: 0, position: "absolute" as const, top: 0, width: size },
          { transformOrigin: [markCenter, markCenter, 0] },
          markAnimatedStyle,
        ]}
      >
        <Svg width={size} height={size} viewBox={`0 0 ${APP_LOGO_SIZE} ${APP_LOGO_SIZE}`}>
          <Path d={APP_LOGO_MARK_PATH} fill={markColor} fillRule="evenodd" />
        </Svg>
      </Animated.View>
    </View>
  );

  if (!interactive) return logo;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("mobile.auth.logo.animate")}
      accessibilityHint={t("mobile.auth.logo.animateHint")}
      onPressIn={handlePressIn}
      pressRetentionOffset={12}
    >
      {logo}
    </Pressable>
  );
}
