// Tahap 2 one-button activation frame, standalone, not wired to any page yet.
// This file only describes the boundary between the controller and the host.

import type { ActivationReasonCode, ActivationState } from "./activation-machine";

export interface ActivationPort {
  /**
   * Do a real check of the current status.
   * Never return a stored flag.
   */
  getStatus(): Promise<ActivationState>;

  /**
   * Start the activation.
   * Resolve with the resulting state. The state can be "starting" when a
   * supervisor finishes later and pushes the final state through subscribe.
   * On rejection, put a stable reason code on error.code when it is known.
   */
  activate(): Promise<ActivationState>;

  /**
   * Try the activation again after a failure.
   * Same result and rejection rules as activate.
   */
  retry(): Promise<ActivationState>;

  /**
   * Optional. Run the recovery for a failure reason.
   * Same result and rejection rules as activate.
   */
  recover?(reason: ActivationReasonCode): Promise<ActivationState>;

  /**
   * Optional. Open the activated app.
   * It is called only in the active status.
   */
  open?(): void | Promise<void>;

  /**
   * Optional. Push supervisor changes, for example a crash after start.
   * Return a function that removes the listener.
   */
  subscribe?(listener: (state: ActivationState) => void): () => void;
}
