import type { MobileConnectedDevice, MobileConnectLink } from "@openbot/contracts/ipc";
import { createEffect, createSignal, createStore, untrack } from "solid-js";
import { currentText } from "../../../text";

interface MobileConnectDevicesStoreProps {
  open: boolean;
  onListMobileConnectedDevices?: () => Promise<MobileConnectedDevice[]>;
  onRevokeMobileConnectedDevice?: (sessionId: string) => Promise<void>;
  onGetMobileConnectLink?: () => Promise<MobileConnectLink | null>;
  onRevokeMobileConnectLink?: () => Promise<void>;
}

interface MobileDeviceList {
  devices: MobileConnectedDevice[];
  error: string | null;
  /** Stays true across a refresh, so the list keeps rendering while `loading` is also true. */
  loaded: boolean;
  loading: boolean;
  revokingSessionId: string | null;
}

interface MobileConnectLinkPanel {
  link: MobileConnectLink | null;
  loaded: boolean;
  busy: boolean;
  /** True while the user confirms the revoke. */
  confirm: boolean;
  error: string | null;
}

interface MobileConnectDevicesPanels {
  devices: MobileDeviceList;
  link: MobileConnectLinkPanel;
}

/**
 * The revoke half of the old Mobile Connect tab: the phones signed in to this account and the
 * permanent link, with nothing that pairs a new phone. The list and the link load when the tab
 * opens; a revoke refreshes the list, because revoking the link signs its phones out too.
 */
export function createMobileConnectDevicesStore(props: MobileConnectDevicesStoreProps, isActive: () => boolean) {
  const [panels, setPanels] = createStore<MobileConnectDevicesPanels>({
    devices: { devices: [], error: null, loaded: false, loading: false, revokingSessionId: null },
    link: { link: null, loaded: false, busy: false, confirm: false, error: null },
  });
  /** A clock, not panel state: it ticks the "3m ago" labels when the list refreshes. */
  const [now, setNow] = createSignal(Date.now());
  let requestRevision = 0;

  createEffect(
    () => ({
      open: props.open,
      active: isActive(),
      list: props.onListMobileConnectedDevices,
      get: props.onGetMobileConnectLink,
    }),
    ({ open, active, list, get }) => {
      requestRevision += 1;
      if (!open || !active) return;
      if (list) void untrack(() => refreshDevices(true));
      if (get) {
        const revision = requestRevision;
        void untrack(async () => {
          try {
            const link = await get();
            if (revision !== requestRevision) return;
            setPanels((state) => {
              state.link.link = link;
              state.link.loaded = true;
            });
          } catch (error) {
            if (revision !== requestRevision) return;
            setPanels((state) => {
              const text = currentText();
              state.link.error = text.errorMessage(error, text.t("settings.mobileConnect.link.error.load"));
            });
          }
        });
      }
      return () => {
        requestRevision += 1;
      };
    },
  );

  async function refreshDevices(showLoading: boolean): Promise<MobileConnectedDevice[] | null> {
    const list = props.onListMobileConnectedDevices;
    if (!list || panels.devices.revokingSessionId) return null;
    const revision = ++requestRevision;
    if (showLoading)
      setPanels((state) => {
        state.devices.loading = true;
      });
    try {
      const devices = await list();
      if (revision !== requestRevision) return null;
      setPanels((state) => {
        state.devices.devices = devices;
        state.devices.loaded = true;
        state.devices.error = null;
      });
      setNow(Date.now());
      return devices;
    } catch (error) {
      if (revision !== requestRevision) return null;
      setPanels((state) => {
        const text = currentText();
        state.devices.error = text.errorMessage(error, text.t("settings.mobileConnect.error.loadDevices"));
      });
      return null;
    } finally {
      if (revision === requestRevision)
        setPanels((state) => {
          state.devices.loading = false;
        });
    }
  }

  async function revokeDevice(device: MobileConnectedDevice): Promise<void> {
    if (!props.onRevokeMobileConnectedDevice || panels.devices.revokingSessionId) return;
    requestRevision += 1;
    setPanels((state) => {
      state.devices.loading = false;
      state.devices.revokingSessionId = device.sessionId;
      state.devices.error = null;
    });
    try {
      await props.onRevokeMobileConnectedDevice(device.sessionId);
      setPanels((state) => {
        state.devices.devices = state.devices.devices.filter((candidate) => candidate.sessionId !== device.sessionId);
      });
    } catch (error) {
      setPanels((state) => {
        const text = currentText();
        state.devices.error = text.errorMessage(error, text.t("settings.mobileConnect.error.disconnect"));
      });
    } finally {
      setPanels((state) => {
        state.devices.revokingSessionId = null;
      });
    }
  }

  async function revokeLink(): Promise<void> {
    if (panels.link.busy || !props.onRevokeMobileConnectLink) return;
    setPanels((state) => {
      state.link.busy = true;
      state.link.error = null;
    });
    try {
      await props.onRevokeMobileConnectLink();
      setPanels((state) => {
        state.link.link = null;
        state.link.confirm = false;
      });
      // The phones that the link signed in are signed out with it.
      void refreshDevices(false);
    } catch (error) {
      setPanels((state) => {
        const text = currentText();
        state.link.error = text.errorMessage(error, text.t("settings.mobileConnect.link.error.revoke"));
        state.link.confirm = false;
      });
    } finally {
      setPanels((state) => {
        state.link.busy = false;
      });
    }
  }

  function deviceTimeLabel(timestamp: number): string {
    const { t, format } = currentText();
    const elapsedSeconds = Math.max(0, Math.floor((now() - timestamp) / 1_000));
    if (elapsedSeconds < 60) return t("settings.mobileConnect.time.justNow");
    const elapsedMinutes = Math.floor(elapsedSeconds / 60);
    if (elapsedMinutes < 60) return t("settings.mobileConnect.time.minutesAgo", { minutes: elapsedMinutes });
    const elapsedHours = Math.floor(elapsedMinutes / 60);
    if (elapsedHours < 24) return t("settings.mobileConnect.time.hoursAgo", { hours: elapsedHours });
    return format.date(timestamp, { dateStyle: "medium" });
  }

  return {
    deviceTimeLabel,
    revokeDevice,
    revokeLink,
    setLinkConfirm: (confirm: boolean) =>
      setPanels((state) => {
        state.link.confirm = confirm;
      }),
    /** True when the account can list its phones, so the section has rows to show. */
    canListDevices: () => Boolean(props.onListMobileConnectedDevices),
    canRevokeDevice: () => Boolean(props.onRevokeMobileConnectedDevice),
    canManageLink: () => Boolean(props.onGetMobileConnectLink && props.onRevokeMobileConnectLink),
    state: panels,
  };
}

export type MobileConnectDevicesStore = ReturnType<typeof createMobileConnectDevicesStore>;
