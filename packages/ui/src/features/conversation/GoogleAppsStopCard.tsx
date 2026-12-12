import { GOOGLE_APP_NAMES, type GoogleApp, type GoogleAppsStop } from "@openbot/contracts/google-apps-usage";
import { Button, Star } from "@openbot/ui";
import type { AgentProfile } from "@openbot/ui/data";
import { AgentAvatar } from "@openbot/ui/features/agents/AgentAvatar";
import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { UiBlockCard } from "./ui-blocks/UiBlockCard";

/** The agent face the card shows. The credits hold card that owned this type is not in the merged tree. */
export type GoogleAppsStopAgent = Pick<AgentProfile, "avatarSeed" | "avatarHue" | "avatarColor" | "avatarUrl">;

const AMOUNT_MARK = "";

export type GoogleAppsStopPhase = "stopped" | "thanks";

export interface GoogleAppsStopCardProps {
  stop: GoogleAppsStop;
  app: GoogleApp;
  agent: GoogleAppsStopAgent | undefined;
  admin: boolean;
  phase: GoogleAppsStopPhase;
  freeCalls: number;
  limitCredits?: number | null | undefined;
  balance?: number | null | undefined;
  onClose: () => void;
  onBuy?: (() => void) | undefined;
  onRaiseLimit?: (() => void) | undefined;
  onTryAgain?: (() => void) | undefined;
}

function CreditAmount(props: { credits: number; class?: string }) {
  const { format } = useText();
  return (
    <span class={props.class}>
      <Star aria-hidden="true" />
      {format.number(props.credits)}
    </span>
  );
}

function WithAmount(props: { text: string; credits: number }) {
  const parts = () => props.text.split(AMOUNT_MARK);
  return (
    <For each={parts()}>
      {(part, index) => (
        <>
          <Show when={index() > 0}>
            <CreditAmount credits={props.credits} class="credits-hold-amount" />
          </Show>
          {part}
        </>
      )}
    </For>
  );
}

function StoppedText(props: GoogleAppsStopCardProps) {
  const { t } = useText();
  const limit = () => (typeof props.limitCredits === "number" ? props.limitCredits : null);
  const balance = () => (typeof props.balance === "number" ? props.balance : null);
  return (
    <Show
      when={props.stop === "limit"}
      fallback={
        <>
          {t("chat.googleAppsStop.credits", { free: props.freeCalls })}
          <Show when={balance() !== null}>
            {" "}
            <WithAmount text={t("chat.googleAppsStop.balance", { amount: AMOUNT_MARK })} credits={balance() ?? 0} />
          </Show>
          <Show when={!props.admin}> {t("chat.googleAppsStop.creditsMember")}</Show>
        </>
      }
    >
      <Show when={limit() !== null} fallback={t("chat.googleAppsStop.limit")}>
        <WithAmount text={t("chat.googleAppsStop.limitAmount", { amount: AMOUNT_MARK })} credits={limit() ?? 0} />
      </Show>
      <Show when={!props.admin}> {t("chat.googleAppsStop.limitMember")}</Show>
    </Show>
  );
}

export function GoogleAppsStopCard(props: GoogleAppsStopCardProps) {
  const { t, sourceText } = useText();
  const appName = () => GOOGLE_APP_NAMES[props.app];
  const thanked = () => props.phase === "thanks";
  const title = () => {
    if (thanked()) return t("chat.googleAppsStop.thanks");
    return props.stop === "limit"
      ? t("chat.googleAppsStop.limitTitle", { app: appName() })
      : t("chat.googleAppsStop.creditsTitle");
  };
  const subtitle = (): JSX.Element =>
    thanked() ? t("chat.googleAppsStop.ready", { app: appName() }) : <StoppedText {...props} />;
  const closeLabel = () => (props.admin && !thanked() ? t("chat.googleAppsStop.skip") : t("chat.googleAppsStop.ok"));
  const buy = () => (props.admin && props.stop === "credits" && !thanked() ? props.onBuy : undefined);
  const raiseLimit = () => (props.admin && props.stop === "limit" && !thanked() ? props.onRaiseLimit : undefined);
  const tryAgain = () => (thanked() ? props.onTryAgain : undefined);

  return (
    <UiBlockCard
      class="approval-card credits-hold-card"
      status="pending"
      icon={
        <AgentAvatar
          agent={props.agent}
          mood={thanked() ? "responded" : "working"}
          workingFaces
          transition="dissolve"
          motion="always"
          class="credits-hold-avatar"
        />
      }
      title={title()}
      subtitle={subtitle()}
      actions={
        <>
          <Button variant="secondary" size="sm" type="button" onClick={() => props.onClose()}>
            {closeLabel()}
          </Button>
          <Show when={buy()}>
            {(onBuy) => (
              <Button size="sm" type="button" onClick={() => onBuy()()}>
                {sourceText("Buy")}
              </Button>
            )}
          </Show>
          <Show when={raiseLimit()}>
            {(onRaise) => (
              <Button size="sm" type="button" onClick={() => onRaise()()}>
                {t("chat.googleAppsStop.raiseLimit")}
              </Button>
            )}
          </Show>
          <Show when={tryAgain()}>
            {(onTry) => (
              <Button size="sm" type="button" onClick={() => onTry()()}>
                {t("chat.googleAppsStop.tryAgain")}
              </Button>
            )}
          </Show>
        </>
      }
    />
  );
}
