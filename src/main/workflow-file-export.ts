import type { WorkflowDetail, WorkflowFileHostExport } from "@openbot/contracts/ipc";
import type { Effect } from "effect";

export interface WorkflowFileExporter {
  readonly source: (detail: WorkflowDetail) => Effect.Effect<WorkflowFileHostExport>;
  readonly bytes: (fileId: string) => Effect.Effect<Uint8Array | null>;
}
