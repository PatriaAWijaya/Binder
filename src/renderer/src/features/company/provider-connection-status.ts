import type { ProviderPickerOption } from "@openbot/ui/components/ProviderPicker";

export type ProviderConnectionState = "connected" | "saved" | "not-connected";

/**
 * Whether one provider counts as connected (D6): its sign-in is available, or its key is saved.
 * A saved key reads as "saved", never as tested: there is no Test Connection, so a saved key is
 * not proof the key works. Codex is the exception: its key lives in its own login, so the row
 * already folds `apiKeyInUse` into `keyStatus` (general-store), and this reads that result.
 */
export function providerConnectionState(option: ProviderPickerOption): ProviderConnectionState {
  if (option.state === "available") return "connected";
  if (option.keyStatus === "saved") return "saved";
  return "not-connected";
}

/**
 * How many providers count toward the 2-provider minimum: the providers above, plus one for a
 * saved custom endpoint, which runs on the OpenCode harness and counts as a provider of its own.
 * The endpoint only adds one when OpenCode itself is not already counted: counting both counts
 * one host twice, so the count and the connected list (`connectedIds` in the wizard) disagreed
 * (B3, finding B2a). After this fix the two always agree.
 *
 * A custom gateway (D16, B5) counts the same way, and only once: it adds one when a gateway is
 * saved and one of its models is chosen (`gatewayModelChosen`), and only when neither OpenCode
 * nor another custom endpoint already counts. The custom side adds at most one in total, so the
 * count and `connectedIds` still agree: `connectedIds` holds one entry for the custom side, and
 * a second one would let step 2 pass while Contract stays blocked (a dead end). The caller passes
 * the saved custom endpoints without the gateway, so the gateway never counts through the old rule.
 */
export function countConnectedProviders(
  options: readonly ProviderPickerOption[],
  customProvidersSaved: boolean,
  gatewayModelChosen = false,
): number {
  const connected = options.filter((option) => providerConnectionState(option) !== "not-connected");
  const opencodeCounted = connected.some((option) => option.id === "opencode");
  const customCounts = customProvidersSaved && !opencodeCounted;
  const gatewayCounts = gatewayModelChosen && !opencodeCounted && !customCounts;
  return connected.length + (customCounts || gatewayCounts ? 1 : 0);
}
