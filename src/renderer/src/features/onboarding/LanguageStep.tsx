import type { AppVariant } from "@openbot/contracts/ipc";
import { type AppLanguage, formatLocale, resolveLocale, type TranslatedLocale } from "@openbot/i18n";
import { LanguageWheel } from "@openbot/ui/features/account/LanguageWheel";
import { TextProvider } from "@openbot/ui/text";
import { createSignal, onSettled } from "solid-js";
import { desktopAnalytics } from "../../analytics";
import { useI18n } from "../../i18n-context";

/**
 * The language wheel before sign-in. Turning the wheel redraws only this screen; Continue saves the
 * choice once, so the native menu and the saved setting do not change on each row.
 */
export function LanguageStep(props: {
  variant: AppVariant;
  /** Opened again from the sign-in screen. The onboarding funnel counts the first pass only. */
  reopened: boolean;
  onDone: () => void;
}) {
  const i18n = useI18n();
  // The saved language, resolved. Not `i18n.locale()`: while its catalogs load, the shown
  // locale falls back to English, and a wheel that opened on that fallback centred English
  // on a fresh Indonesian profile. Continue then saved English as if it were chosen.
  const saved = () => resolveLocale(i18n.language(), navigator.language);
  // Null until the wheel turns, so the saved language that arrives after the first frame still opens it.
  const [chosen, setChosen] = createSignal<TranslatedLocale | null>(null);
  const language = () => chosen() ?? saved();
  // The preview sets the app-wide number and date locale too. While the language shown is the saved one,
  // it keeps the main provider's value, which Continue then does not change.
  const formatLanguage = (): AppLanguage => (language() === saved() ? i18n.language() : language());

  onSettled(() => {
    if (!props.reopened) desktopAnalytics.track("onboarding_step", { step: "language", action: "viewed" });
  });

  function finish(): void {
    if (!props.reopened) desktopAnalytics.track("onboarding_step", { step: "language", action: "next" });
    // The saved language stays as it is saved, so "system" keeps following the computer and
    // an untouched wheel never writes a choice the user did not make.
    if (language() !== saved()) i18n.changeLanguage(language());
    props.onDone();
  }

  return (
    <TextProvider
      locale={language()}
      formatLocale={formatLocale(formatLanguage(), navigator.language, i18n.hourCycle())}
    >
      <LanguageWheel
        variant={props.variant}
        systemLocale={navigator.language}
        language={language()}
        onChange={setChosen}
        onContinue={finish}
      />
    </TextProvider>
  );
}
