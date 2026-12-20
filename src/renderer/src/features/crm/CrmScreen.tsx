import { Button, ConfirmDialog, toast } from "@openbot/ui";
import { CrmView } from "@openbot/ui/features/crm/CrmView";
import type { CrmAgent } from "@openbot/ui/features/crm/crm-model";
import type { CrmConnectorsRequest } from "@openbot/ui/features/crm/crm-state";
import { useText } from "@openbot/ui/text";
import { createSignal, Show } from "solid-js";
import { appPort } from "../../app-port";
import { createCrmController } from "./crm-controller";
import type { CrmHost } from "./crm-port";

/**
 * The CRM Studio Manager page with the data of `host`, for the desktop and
 * the web client. Mount it again for another server: it reads one server.
 * The suspend bar appears only for a projected CRM Studio registrant; the
 * main process re-checks the fresh owner session before any change.
 */
export function CrmScreen(props: {
  serverId: string;
  host: CrmHost;
  agents: readonly CrmAgent[];
  connectors?: CrmConnectorsRequest | undefined;
}) {
  const crm = createCrmController(props.host, props.serverId);
  const { t } = useText();
  const [busy, setBusy] = createSignal(false);
  const [confirmingSuspend, setConfirmingSuspend] = createSignal(false);
  const [flipped, setFlipped] = createSignal<Record<string, boolean>>({});
  const selectedCustomer = () => crm.data.customers.find((customer) => customer.id === crm.selected);
  const registrant = () => {
    const customer = selectedCustomer();
    if (!customer?.notes.includes("Pendaftar CRM Studio")) return null;
    const suspended = flipped()[customer.contactEmail] ?? customer.notes.includes("Status akun: suspend sejak");
    return { email: customer.contactEmail, suspended };
  };
  const toggleSuspend = async () => {
    const target = registrant();
    if (!target || busy()) return;
    setBusy(true);
    try {
      const result = await appPort().setCrmStudioSuspend({ email: target.email, suspended: !target.suspended });
      setFlipped((current) => ({ ...current, [result.email]: result.suspended }));
      toast.success(
        t(result.suspended ? "crm.manager.suspendDone" : "crm.manager.unsuspendDone", { email: result.email }),
      );
    } catch {
      toast.error(t("crm.manager.suspendFailed"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div class="crm-window-page">
      <Show when={registrant()}>
        {(target) => (
          <div class="crm-manager-bar">
            <span>{target().email}</span>
            <Button
              type="button"
              variant="outline"
              loading={busy()}
              onClick={() => (target().suspended ? void toggleSuspend() : setConfirmingSuspend(true))}
            >
              {target().suspended ? t("crm.manager.unsuspend") : t("crm.manager.suspend")}
            </Button>
            <ConfirmDialog
              open={confirmingSuspend()}
              tone="destructive"
              title={t("crm.manager.suspendConfirmTitle")}
              description={t("crm.manager.suspendConfirmBody", { email: target().email })}
              confirmLabel={t("crm.manager.suspend")}
              onCancel={() => setConfirmingSuspend(false)}
              onConfirm={async () => {
                await toggleSuspend();
                setConfirmingSuspend(false);
              }}
            />
          </div>
        )}
      </Show>
      <CrmView
        data={crm.data}
        agents={props.agents}
        selected={crm.selected}
        drawer={crm.drawer}
        initialLayout={crm.initialLayout}
        onLayoutChange={crm.onLayoutChange}
        apply={crm.apply}
        sources={crm.sources}
        onLoadPaid={crm.onLoadPaid}
        onSelect={crm.onSelect}
        connectors={props.connectors}
      />
    </div>
  );
}
