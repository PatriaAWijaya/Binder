import type { ServerSummary } from "@openbot/contracts/ipc";
import { ConfirmDialog } from "@openbot/ui";
import { RadioGroup } from "@openbot/ui/complex";
import { useText } from "@openbot/ui/text";
import { createSignal, For, Show } from "solid-js";
import { desktopCompanyOrgPort } from "../servers/company-org-port";

type DeleteMode = "archive" | "deep-clean";

const DELETE_MODES: readonly DeleteMode[] = ["archive", "deep-clean"];

/**
 * The delete company dialog (D32): two choices, archive only or deep clean permanently, with
 * an explicit confirmation step before either runs. DeepBrain memory stays intact in both
 * choices. A deep clean of this computer's own company cannot delete its server (P19): the
 * service answers with the failure and the company stays intact, and that failure is shown
 * here through the dialog error, never as a false success.
 */
export function CompanyDeleteDialog(props: { server: ServerSummary; onClose: () => void; onDeleted: () => void }) {
  const { t, errorMessage } = useText();
  const [mode, setMode] = createSignal<DeleteMode>("archive");
  const [phase, setPhase] = createSignal<"choose" | "confirm">("choose");
  const [error, setError] = createSignal<string | null>(null);

  async function confirmDelete(): Promise<void> {
    try {
      await desktopCompanyOrgPort(props.server.id).delete({ mode: mode() });
      props.onDeleted();
      props.onClose();
    } catch (caught) {
      setError(errorMessage(caught, t("company.delete.failed")));
    }
  }

  return (
    <>
      <Show when={phase() === "choose"}>
        <ConfirmDialog
          open
          initialFocus="cancel"
          title={t("company.delete.title")}
          description={t("company.delete.description", { name: props.server.name })}
          confirmLabel={t("company.delete.continue")}
          onCancel={() => props.onClose()}
          onConfirm={() => {
            setPhase("confirm");
          }}
        >
          <RadioGroup.Root
            class="server-settings-org-roles"
            aria-label={t("company.delete.title")}
            value={mode()}
            onChange={(value) => {
              const next = DELETE_MODES.find((entry) => entry === value);
              if (next) setMode(next);
            }}
          >
            <For each={DELETE_MODES}>
              {(entry) => (
                <RadioGroup.Item class="server-settings-org-role" value={entry} onClick={() => setMode(entry)}>
                  <RadioGroup.ItemInput />
                  <RadioGroup.ItemControl class="server-settings-org-role-control" />
                  <span class="server-settings-org-role-text">
                    <RadioGroup.ItemLabel>
                      {t(entry === "archive" ? "company.delete.archiveTitle" : "company.delete.deepCleanTitle")}
                    </RadioGroup.ItemLabel>
                    <RadioGroup.ItemDescription>
                      {t(
                        entry === "archive"
                          ? "company.delete.archiveDescription"
                          : "company.delete.deepCleanDescription",
                      )}
                      {entry === "deep-clean" && props.server.kind === "local"
                        ? ` ${t("company.delete.deepCleanOwnServer")}`
                        : ""}
                    </RadioGroup.ItemDescription>
                  </span>
                </RadioGroup.Item>
              )}
            </For>
          </RadioGroup.Root>
        </ConfirmDialog>
      </Show>
      <Show when={phase() === "confirm"}>
        <ConfirmDialog
          open
          initialFocus="cancel"
          title={t(
            mode() === "archive" ? "company.delete.confirmArchiveTitle" : "company.delete.confirmDeepCleanTitle",
            { name: props.server.name },
          )}
          description={t(
            mode() === "archive"
              ? "company.delete.confirmArchiveDescription"
              : "company.delete.confirmDeepCleanDescription",
          )}
          confirmLabel={t(mode() === "archive" ? "company.delete.confirmArchive" : "company.delete.confirmDeepClean")}
          pendingLabel={t("common.removing")}
          error={error() ?? undefined}
          onCancel={() => props.onClose()}
          onConfirm={async () => {
            await confirmDelete();
          }}
        />
      </Show>
    </>
  );
}
