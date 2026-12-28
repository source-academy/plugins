/** The channel that a runner sends its type warnings on, and that the editor listens on. */
export const TYPE_WARNINGS_CHANNEL_ID = "__type_warnings_channel__";

/** The web plugin that the runner asks the host to load, to receive the warnings. */
export const TYPE_WARNINGS_WEB_PLUGIN_ID = "__type_warnings_plugin_web";

/** A finding of a type check: advice about a program that still runs. Lines count from 1, columns from 0. */
export interface TypeWarning {
  message: string;
  line: number;
  column: number;
  endLine: number;
  endColumn: number;
  /** The rule of the checker that found it (`reportAssignmentType`). */
  rule?: string;
}

/**
 * What the runner sends: the warnings for a program (an empty list clears the earlier ones), and the
 * program. A position is a position in `source`: an editor shows the warnings only while its text
 * is `source`.
 */
export interface TypeWarningsMessage {
  type: "warnings";
  source: string;
  warnings: TypeWarning[];
}

/**
 * What the editor may send: the text of the program, to be checked now without running it (while the
 * student types). The answer is a {@link TypeWarningsMessage} for that text.
 */
export interface TypeCheckRequest {
  type: "check";
  source: string;
}

export function isTypeWarning(value: unknown): value is TypeWarning {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const warning = value as Record<string, unknown>;
  return (
    typeof warning.message === "string" &&
    typeof warning.line === "number" &&
    typeof warning.column === "number" &&
    typeof warning.endLine === "number" &&
    typeof warning.endColumn === "number"
  );
}

export function isTypeWarningsMessage(value: unknown): value is TypeWarningsMessage {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const message = value as Record<string, unknown>;
  return (
    message.type === "warnings" &&
    typeof message.source === "string" &&
    Array.isArray(message.warnings) &&
    message.warnings.every(isTypeWarning)
  );
}

export function isTypeCheckRequest(value: unknown): value is TypeCheckRequest {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const message = value as Record<string, unknown>;
  return message.type === "check" && typeof message.source === "string";
}
