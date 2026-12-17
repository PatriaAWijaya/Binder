import { createEffect, createSignal } from "solid-js";
import type { CrmHost } from "./crm-port";

export interface CrmEnabled {
  /** Owner visibility from the host, or `undefined` while it is not known. */
  enabled: () => boolean | undefined;
  /** The Experimental agents switch, or `undefined` while it is not known. */
  agentsEnabled: () => boolean | undefined;
  /** Saves the agents switch on the host. The host checks the owner again. */
  set: (agentsEnabled: boolean) => Promise<void>;
}

/**
 * CRM Studio Manager availability of `host()`: `enabled` is owner visibility
 * (the rail and page follow it, with no switch), `agentsEnabled` is the
 * Server Settings > Experimental switch for agent tools and payment sync.
 * It reads again when the CRM of the host changes, from any device, and when
 * the host is online again. Both are `undefined` while not known, so a
 * caller does not close an open CRM page before the first answer.
 */
export function createCrmEnabled(host: () => CrmHost | undefined): CrmEnabled {
  const [enabled, setEnabled] = createSignal<boolean | undefined>(undefined);
  const [agentsEnabled, setAgentsEnabled] = createSignal<boolean | undefined>(undefined);
  /** Bumped for each host and each change, so an earlier answer is dropped. */
  let generation = 0;
  createEffect(host, (current) => {
    generation += 1;
    setEnabled(undefined);
    setAgentsEnabled(undefined);
    if (!current) return;
    const read = () => {
      const request = generation;
      current.settings().then(
        (settings) => {
          if (request !== generation) return;
          setEnabled(settings.enabled);
          // An older host answers only `enabled`, which was the switch.
          setAgentsEnabled(settings.agentsEnabled ?? settings.enabled);
        },
        // An offline host keeps the last answer. The reconnect reads it again.
        () => undefined,
      );
    };
    read();
    const stop = current.onChanged(read);
    return () => {
      generation += 1;
      stop();
    };
  });
  return {
    enabled,
    agentsEnabled,
    async set(next) {
      const current = host();
      if (!current) return;
      const request = ++generation;
      const settings = await current.setSettings({ enabled: enabled() ?? false, agentsEnabled: next });
      if (request !== generation) return;
      setEnabled(settings.enabled);
      setAgentsEnabled(settings.agentsEnabled ?? next);
    },
  };
}
