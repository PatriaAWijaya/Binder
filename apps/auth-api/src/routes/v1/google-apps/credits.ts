import { createFileRoute } from "@tanstack/solid-router";
import { apiError } from "../../../server/request-auth";

/**
 * Google Apps credits are not available in this deployment. The credits wiring was
 * not taken in the OpenBot v0.88.0 merge, so the route answers unavailable, as the
 * billing routes do without a Stripe key, until Patria decides to port it to the
 * BINDER quota or remove it.
 */
function unavailable() {
  return apiError(503, "billing_unavailable", "Billing is not available.");
}

export const Route = createFileRoute("/v1/google-apps/credits")({
  server: {
    handlers: {
      GET: unavailable,
      POST: unavailable,
    },
  },
});
