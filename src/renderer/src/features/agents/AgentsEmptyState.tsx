import { Button } from "@openbot/ui";
import { useText } from "@openbot/ui/text";

/**
 * The neutral empty state of the agents workspace (Q8, Tahap 2, Perintah 3): the Agents
 * Enabled card opened the agent list with no agent auto-selected, so the right area
 * waits for a pick from the list. Creating an agent is the one action it offers.
 */
export function AgentsEmptyState(props: { onCreateAgent: () => void }) {
  const { t } = useText();
  return (
    <main class="agents-empty-state" aria-label={t("agent.noSelection.title")}>
      <strong>{t("agent.noSelection.title")}</strong>
      <span>{t("agent.noSelection.description")}</span>
      <div class="agents-empty-state-create">
        <Button type="button" onClick={props.onCreateAgent}>
          {t("agent.noSelection.create")}
        </Button>
      </div>
    </main>
  );
}
