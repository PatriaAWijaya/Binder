import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle, Switch } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { Show } from "solid-js";
import { createCrmEnabled } from "../crm/crm-enabled";
import type { CrmHost } from "../crm/crm-port";

/**
 * Server Settings > Experimental: whether agents may use CRM Studio Manager and payment sources
 * sync. The Manager itself always shows to the owner account; this switch never hides it. The
 * host checks the owner again.
 */
export function ServerCrmSetting(props: {
  host: CrmHost;
  disabled: boolean;
  run: (key: string, action: () => Promise<void>) => Promise<boolean>;
}) {
  const { t } = useText();
  const crm = createCrmEnabled(() => props.host);
  return (
    <Item>
      <ItemContent>
        <ItemTitle id="server-settings-crm-label">{t("server.settings.experimentalCrm")}</ItemTitle>
        <ItemDescription>{t("server.settings.experimentalCrmDescription")}</ItemDescription>
      </ItemContent>
      <Show when={crm.agentsEnabled() !== undefined}>
        <ItemActions>
          <Switch
            checked={crm.agentsEnabled() === true}
            disabled={props.disabled}
            onChange={(enabled) => void props.run("crm", () => crm.set(enabled))}
            aria-labelledby="server-settings-crm-label"
          />
        </ItemActions>
      </Show>
    </Item>
  );
}
