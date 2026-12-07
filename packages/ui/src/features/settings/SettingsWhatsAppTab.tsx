import { Text } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { Show } from "solid-js";
import { WhatsAppIntegrationPanel, type WhatsAppIntegrationPanelProps } from "./WhatsAppIntegrationPanel";

/**
 * The WhatsApp tab of Settings: the numbers linked to this server, the link flow of the WhatsApp
 * connector, and the orchestrator that answers in WhatsApp. The panel is the same one Marketplace ›
 * Apps › WhatsApp shows, so the link flow is the connector's own QR code and pairing code, not a
 * second one. The note says the owner watches and chats with the agents, including the CEO, in the
 * "Message yourself" chat of the linked number.
 */
export function SettingsWhatsAppTab(props: {
  /** The live WhatsApp panel props of the active server. Absent, the tab says linking is unavailable. */
  whatsappProps: WhatsAppIntegrationPanelProps | undefined;
}) {
  const { t } = useText();
  return (
    <Show
      when={props.whatsappProps}
      fallback={
        <Text as="p" variant="body" tone="muted">
          {t("settings.whatsapp.unavailable")}
        </Text>
      }
    >
      {(whatsappProps) => (
        <WhatsAppIntegrationPanel
          {...whatsappProps()}
          intro={
            <Text as="p" variant="body" tone="muted">
              {t("settings.whatsapp.monitorNote")}
            </Text>
          }
        />
      )}
    </Show>
  );
}
