import { CRM_CAPABILITY } from "@openbot/contracts/team-protocol/crm-v1";
import { useText } from "@openbot/ui/text";
import { Show } from "solid-js";
import { useAgents } from "../agents/agents-context";
import { serverCanAdminister } from "../servers/server-capabilities";
import { useServers } from "../servers/servers-context";
import { useUsage } from "../usage/usage-context";
import { CrmScreen } from "./CrmScreen";
import { desktopCrmHost } from "./crm-port";

/**
 * CRM Studio Manager of one server on the desktop, for the owner account. It shows nothing for
 * anyone else and for a joined server without `crm-v1`. No switch hides it from the owner.
 */
export function CrmPage(props: { serverId: string }) {
  const { t } = useText();
  const { servers } = useServers();
  const { agentList } = useAgents();
  const usage = useUsage();
  const allowed = () =>
    usage.crmEnabled() === true &&
    serverCanAdminister(
      servers().find((server) => server.id === props.serverId),
      CRM_CAPABILITY,
    );
  return (
    <Show
      when={allowed() ? props.serverId : null}
      keyed
      fallback={
        <section aria-label={t("plugin.crmStudio.managerOwnerTitle")}>
          <h2>{t("plugin.crmStudio.managerOwnerTitle")}</h2>
          <p>{t("plugin.crmStudio.managerOwnerBody")}</p>
        </section>
      }
    >
      {(serverId) => (
        <CrmScreen
          serverId={serverId}
          host={desktopCrmHost(serverId)}
          agents={agentList()}
          connectors={{
            requested: () => usage.crmConnectorsRequest() === serverId,
            taken: usage.takeCrmConnectorsRequest,
          }}
        />
      )}
    </Show>
  );
}
