import { Button } from "@openbot/ui";
import type { JSX } from "@solidjs/web";
import { createStore, createUniqueId, For, onSettled, Show } from "solid-js";
import type {
  CrmMcpPluginId,
  CrmMcpPluginReason,
  CrmMcpPluginState,
  CrmMcpPluginsStatus,
  CrmMcpPluginsText,
  McpPluginsPort,
} from "./mcp-plugins-port";

export function CrmMcpPluginsPanel(props: {
  port: McpPluginsPort;
  text: CrmMcpPluginsText;
  initialStatus?: CrmMcpPluginsStatus;
}): JSX.Element {
  const [state, setState] = createStore<{
    status: CrmMcpPluginsStatus | null;
    busy: boolean;
    failed: boolean;
  }>({ status: props.initialStatus ?? null, busy: false, failed: false });

  const load = async (): Promise<void> => {
    setState((draft) => {
      draft.busy = true;
    });
    try {
      const next = await props.port.getPlugins();
      setState((draft) => {
        draft.status = next;
        draft.failed = false;
      });
    } catch {
      setState((draft) => {
        draft.failed = true;
      });
    } finally {
      setState((draft) => {
        draft.busy = false;
      });
    }
  };

  onSettled(() => {
    if (!props.initialStatus) void load();
  });

  const titleId = createUniqueId();

  const pluginName = (id: CrmMcpPluginId): string => props.text.pluginLabel[id];

  const stateName = (state: CrmMcpPluginState): string => props.text.stateLabel[state];

  const reasonName = (reason: CrmMcpPluginReason | null): string => props.text.reasonLabel[reason ?? "unknown"];

  return (
    <section class="crm-mcp-plugins" aria-labelledby={titleId}>
      <div class="crm-mcp-plugins-header">
        <h2 id={titleId} class="crm-mcp-plugins-title">
          {props.text.title}
        </h2>
        <Button variant="outline" size="lg" disabled={state.busy} onClick={() => void load()}>
          {props.text.refresh}
        </Button>
      </div>

      <p class="crm-mcp-plugins-description">{props.text.description}</p>

      <Show when={state.failed}>
        <p class="crm-mcp-plugins-status" role="status" aria-live="polite">
          {props.text.reasonLabel.unknown}
        </p>
      </Show>

      <Show when={state.status} fallback={<p class="crm-mcp-plugins-loading">{props.text.loading}</p>}>
        {(current) => (
          <>
            <table class="crm-mcp-plugins-table">
              <thead>
                <tr>
                  <th scope="col">{props.text.column.plugin}</th>
                  <th scope="col">{props.text.column.status}</th>
                  <th scope="col" class="crm-mcp-plugins-num">
                    {props.text.column.tools}
                  </th>
                </tr>
              </thead>
              <tbody>
                <For each={current().plugins} keyed={(plugin) => plugin.id}>
                  {(plugin) => (
                    <tr>
                      <th scope="row">{pluginName(plugin().id)}</th>
                      <td>
                        <span class="crm-mcp-plugins-dot" data-state={plugin().state} aria-hidden="true" />
                        <span>{stateName(plugin().state)}</span>
                        <Show when={plugin().state === "failed"}>
                          <span class="crm-mcp-plugins-reason">{reasonName(plugin().reason)}</span>
                        </Show>
                      </td>
                      <td class="crm-mcp-plugins-num">{plugin().toolCount}</td>
                    </tr>
                  )}
                </For>
              </tbody>
            </table>
            <p class="crm-mcp-plugins-total">{props.text.totalTools(current().totalTools)}</p>
          </>
        )}
      </Show>
    </section>
  );
}
