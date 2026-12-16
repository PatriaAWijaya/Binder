import { RoutineInputError } from "@openbot/team-client/routine-schedule";
import type { Effect } from "effect";
import { runCauseEffect } from "../../backend/effect-boundary";
import { WorkflowStoreError } from "../../backend/workflows/workflow-store";
import { HttpError } from "./http-error";

export async function runWorkflowEffect<A>(operation: Effect.Effect<A, { readonly cause: unknown }>): Promise<A> {
  try {
    return await runCauseEffect(operation);
  } catch (error) {
    if (error instanceof WorkflowStoreError) throw new HttpError(error.code === "missing" ? 404 : 400, error.message);
    if (error instanceof RoutineInputError) throw new HttpError(400, error.message);
    throw error;
  }
}
