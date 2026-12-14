/** The blocker sign on a workflow node: only a real blocker shows, on the node it blocks. */

import { Button, Eye, TriangleAlert } from "@openbot/ui";
import { For, Show } from "solid-js";
import { useText } from "../../text";
import { useBoard } from "./workflow-board";

/**
 * The blockers of one node, as a warning sign inside the node card: what is stuck, why,
 * and since when, plus the View agent action that opens the agent in the organisation
 * structure where the person acts on it. Nothing renders when the node has no blocker,
 * so a healthy canvas carries no empty panel and no summary counts.
 */
export function NodeBlockers(props: { id: string }) {
  const board = useBoard();
  const { t, format } = useText();
  const blockers = () => board.nodeBlockers?.(props.id) ?? [];
  const agentId = () => blockers()[0]?.agentId ?? "";
  return (
    <Show when={blockers().length > 0}>
      <div class="wfn-node-blocked" role="note" aria-label={t("workflow.company.blocked.title")}>
        <p class="wfn-node-blocked-title">
          <TriangleAlert aria-hidden="true" />
          <span>{t("workflow.company.blocked.title")}</span>
        </p>
        <ul class="wfn-node-blocked-list">
          <For each={blockers()}>
            {(item) => (
              <li>
                <span class="wfn-node-blocked-what">{item.what}</span>
                <span class="wfn-node-blocked-reason">
                  {t(item.reasonKey)}
                  <Show when={item.detail !== undefined && item.detail.trim() !== ""}>: {item.detail}</Show>
                </span>
                <Show when={item.since}>
                  {(since) => (
                    <span class="wfn-node-blocked-since">
                      {t("workflow.company.blocked.since", {
                        time: format.date(new Date(since()), { dateStyle: "medium", timeStyle: "short" }),
                      })}
                    </span>
                  )}
                </Show>
              </li>
            )}
          </For>
        </ul>
        <Show when={board.openAgent !== undefined && agentId() !== ""}>
          <Button class="wfn-view-agent" variant="ghost" fullWidth onClick={() => board.openAgent?.(agentId())}>
            {t("workflow.agent.viewAgent")}
            <Eye aria-hidden="true" />
          </Button>
        </Show>
      </div>
    </Show>
  );
}
