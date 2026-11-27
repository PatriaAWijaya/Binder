import { Show } from "solid-js";
import { useText } from "../../text";
import { SidebarDialogs } from "./SidebarDialogs";
import { SidebarFrame } from "./SidebarFrame";
import { SidebarNav } from "./SidebarNav";
import { SidebarSearch } from "./SidebarSearch";
import { SidebarTopbar } from "./SidebarTopbar";
import { SidebarViewSwitch } from "./SidebarViewSwitch";
import { createSidebarScope, SidebarScopeContext } from "./sidebar-scope";
import type { SidebarProps } from "./sidebar-types";

export function Sidebar(props: SidebarProps) {
  const { t } = useText();
  const scope = createSidebarScope(props);
  return (
    <SidebarScopeContext value={scope}>
      <SidebarFrame compact={props.compact}>
        <SidebarTopbar />

        <SidebarSearch />

        <Show when={props.onViewChange && !props.compact}>
          <SidebarViewSwitch />
        </Show>

        <SidebarNav />

        <Show when={!props.compact}>{props.footer}</Show>

        {/* The footer hides when the sidebar is compact, so the edition line has its own
            compact-only row at the bottom of the rail, where the full text wraps to two lines. */}
        <Show when={props.compact}>
          <span class="account-login-edition sidebar-edition-compact">{t("app.edition.community")}</span>
        </Show>

        <SidebarDialogs />
      </SidebarFrame>
    </SidebarScopeContext>
  );
}
