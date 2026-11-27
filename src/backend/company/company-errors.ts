import { Schema } from "effect";

/**
 * A refusal the company service can name: `missing` is a row that is not there, so a client shows
 * it as gone; `conflict` is a valid request the company cannot do now, such as approving an agent
 * with no active CEO; `refused` is a valid request the company will not do, such as archiving the
 * last active owner. The message is already a sentence for the reader (`sourceText`).
 */
export class CompanyError extends Error {
  readonly code: "missing" | "refused" | "conflict";

  constructor(code: "missing" | "refused" | "conflict", message: string) {
    super(message);
    this.name = "CompanyError";
    this.code = code;
  }
}

/** The typed failure a company Effect carries; `runCauseEffect` throws its `cause`. */
export class CompanyFailed extends Schema.TaggedError<CompanyFailed>()("CompanyFailed", {
  cause: Schema.Defect(),
}) {}
