import type { CompanyRow, ServerSummary } from "@openbot/contracts/ipc";
import { Button, ConfirmDialog, Textarea } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createEffect, createSignal, Show } from "solid-js";
import { desktopCompanyOrgPort } from "../servers/company-org-port";

/**
 * The detail of one company, opened by tapping its card on the Companies page. It shows the
 * name, the description or an honest empty state with a way to write one, the role of the
 * user, the connection status, and the division and agent counts when they can be read.
 * Opening the workspace is the one primary action. Rename and delete reuse the surfaces
 * that already exist.
 */
export function CompanyDetailDialog(props: {
  server: ServerSummary;
  roleLabel: string;
  statusLabel: string;
  canAdminister: boolean;
  canDelete: boolean;
  onClose: () => void;
  onOpenWorkspace: () => void;
  onRename: () => void;
  onDelete: () => void;
}) {
  const { t, format, errorMessage } = useText();
  const [company, setCompany] = createSignal<CompanyRow | null>(null);
  const [divisions, setDivisions] = createSignal<number | null>(null);
  const [agents, setAgents] = createSignal<number | null>(null);
  const [loadError, setLoadError] = createSignal<string | null>(null);
  const [draft, setDraft] = createSignal("");
  const [editing, setEditing] = createSignal(false);
  const [saving, setSaving] = createSignal(false);
  const [saveError, setSaveError] = createSignal<string | null>(null);
  const [saved, setSaved] = createSignal(false);

  createEffect(
    () => props.server.id,
    (serverId) => {
      const port = desktopCompanyOrgPort(serverId);
      void port
        .read()
        .then((row) => {
          setCompany(row);
          setDraft(row.description ?? "");
        })
        .catch((caught: unknown) => setLoadError(errorMessage(caught, t("company.detail.loadFailed"))));
      void port
        .divisions()
        .then((list) => setDivisions(list.divisions.filter((entry) => entry.status === "active").length))
        .catch(() => setDivisions(null));
      void port
        .members()
        .then((list) =>
          setAgents(
            list.members.filter((entry) => entry.principalType === "agent" && entry.status === "active").length,
          ),
        )
        .catch(() => setAgents(null));
    },
  );

  async function saveDescription(): Promise<void> {
    setSaving(true);
    setSaveError(null);
    setSaved(false);
    try {
      const text = draft().trim();
      const row = await desktopCompanyOrgPort(props.server.id).update({ description: text === "" ? null : text });
      setCompany(row);
      setDraft(row.description ?? "");
      setEditing(false);
      setSaved(true);
    } catch (caught) {
      setSaveError(errorMessage(caught, t("company.detail.descriptionSaveFailed")));
    } finally {
      setSaving(false);
    }
  }

  const description = () => company()?.description?.trim() ?? "";

  return (
    <ConfirmDialog
      open
      tone="default"
      title={props.server.name}
      description={t("company.detail.title")}
      confirmLabel={t("company.detail.openWorkspace")}
      cancelLabel={t("company.detail.close")}
      error={loadError() ?? saveError() ?? undefined}
      onCancel={() => props.onClose()}
      onConfirm={() => props.onOpenWorkspace()}
    >
      <div class="company-detail">
        <section class="company-detail-section">
          <h3 class="company-detail-label">{t("company.detail.descriptionLabel")}</h3>
          <Show
            when={editing()}
            fallback={
              <>
                <Show
                  when={description() !== ""}
                  fallback={<p class="company-detail-empty">{t("company.detail.descriptionEmpty")}</p>}
                >
                  <p class="company-detail-description" dir="auto">
                    {description()}
                  </p>
                </Show>
                <Show when={props.canAdminister && company() !== null}>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(true)}>
                    {t("company.detail.saveDescription")}
                  </Button>
                </Show>
                <Show when={saved()}>
                  <p class="company-detail-saved" role="status">
                    {t("company.detail.descriptionSaved")}
                  </p>
                </Show>
              </>
            }
          >
            <label class="company-detail-field">
              <span class="company-detail-label">{t("company.detail.descriptionLabel")}</span>
              <Textarea
                value={draft()}
                placeholder={t("company.detail.descriptionPlaceholder")}
                rows={4}
                onInput={(event) => setDraft(event.currentTarget.value)}
              />
            </label>
            <div class="company-detail-actions">
              <Button type="button" size="sm" disabled={saving()} onClick={() => void saveDescription()}>
                {t("company.detail.saveDescription")}
              </Button>
              <Button type="button" size="sm" variant="ghost" disabled={saving()} onClick={() => setEditing(false)}>
                {t("company.detail.close")}
              </Button>
            </div>
          </Show>
        </section>
        <dl class="company-detail-facts">
          <div>
            <dt>{t("company.detail.ownerLabel")}</dt>
            <dd>{props.roleLabel}</dd>
          </div>
          <div>
            <dt>{t("company.detail.statusLabel")}</dt>
            <dd>{props.statusLabel}</dd>
          </div>
          <Show when={divisions() !== null}>
            <div>
              <dt>{t("company.detail.divisionsLabel")}</dt>
              <dd>{format.number(divisions() ?? 0)}</dd>
            </div>
          </Show>
          <Show when={agents() !== null}>
            <div>
              <dt>{t("company.detail.agentsLabel")}</dt>
              <dd>{format.number(agents() ?? 0)}</dd>
            </div>
          </Show>
        </dl>
        <div class="company-detail-actions">
          <Show when={props.canAdminister}>
            <Button type="button" size="sm" variant="ghost" onClick={() => props.onRename()}>
              {t("company.page.rename")}
            </Button>
          </Show>
          <Show when={props.canDelete}>
            <Button type="button" size="sm" variant="destructive-ghost" onClick={() => props.onDelete()}>
              {t("company.page.delete")}
            </Button>
          </Show>
        </div>
      </div>
    </ConfirmDialog>
  );
}
