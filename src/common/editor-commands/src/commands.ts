/**
 * Editor commands: the keyboard shortcuts of the editor that depend on the language. An evaluator
 * declares the commands that it offers and implements them as effects, which are data; the host
 * binds the declared commands and applies the effects.
 *
 * Nothing here depends on the editor that shows the code. A position is 0-based (`line`,
 * `character`), as in the Language Server Protocol and in the analysis protocol of
 * `common-autocomplete`, and a key is written in the editor-neutral form of `toBindKey`.
 */

/** A position in the code, 0-based. */
export type EditorPosition = {
  line: number;
  character: number;
};

/** A range of the code: from `start` up to, and not including, `end`. */
export type EditorRange = {
  start: EditorPosition;
  end: EditorPosition;
};

export type EditorCommandDescriptor = {
  /** Identifies the command, for example `bring-to-declaration`. Unique among an evaluator's commands. */
  id: string;
  /** A short name, in plain text for learners. */
  title: string;
  /** What the command does, in plain text for learners. */
  description: string;
  /**
   * The keys that the evaluator suggests, in the editor-neutral form of `toBindKey`, for example
   * `Mod-Shift-H`. The host decides: a key that a command of its own uses is ignored.
   */
  keys: string[];
  /**
   * True for a command whose effects can include `openUrl`. A browser lets a page open a tab only
   * for a moment after a key press, so the host opens the tab at once and fills in the address when
   * the evaluator answers.
   */
  opensPage?: boolean;
  /**
   * True for a command whose effects can include `openDocumentation`, which is the case for a
   * command that brings a learner to the documentation of a name of the language. The host opens
   * the tab ahead (see `opensPage`) only if the name under the cursor has a page of the language's
   * documentation, so that a command that usually does something else (move the cursor to a
   * declaration) does not flash an empty tab.
   */
  opensDocumentation?: boolean;
};

export type EditorCommandEffect =
  /** Move the cursor. */
  | { type: "moveCursor"; position: EditorPosition }
  /** Select the ranges; the first is the main selection. */
  | { type: "select"; ranges: EditorRange[] }
  /** Mark the ranges, until the learner edits the code or the cursor moves. */
  | { type: "highlight"; ranges: EditorRange[] }
  /** Open a page in a new tab. */
  | { type: "openUrl"; url: string }
  /**
   * Open the documentation of the language in a new tab: at the entry for `name` (a name of the
   * language's library), or at the start of the documentation if there is none. The host knows
   * where the documentation is (the language directory says), so an evaluator need not.
   */
  | { type: "openDocumentation"; name?: string };

/** What the host sends to run a command. */
export type EditorCommandRequest = {
  type: "run";
  /** Correlates this request with its response. */
  requestId: number;
  commandId: string;
  /** The code in the editor. */
  code: string;
  /** The position of the cursor. */
  cursor: EditorPosition;
  /** The selection, or `null` if nothing is selected. */
  selection: EditorRange | null;
};

export type EditorCommandResult = {
  type: "result";
  requestId: number;
  effects: EditorCommandEffect[];
};

/** The evaluator could not run the command (it failed, or it does not know the command). */
export type EditorCommandError = {
  type: "error";
  requestId: number;
  message: string;
};

/** The host asks which commands the evaluator offers, in the protocol version that it speaks. */
export type EditorCommandsHello = {
  type: "hello";
  version: number;
};

/** The evaluator's commands. It also says so, unasked, when it starts. */
export type EditorCommandsDeclaration = {
  type: "commands";
  version: number;
  commands: EditorCommandDescriptor[];
};

export type EditorCommandsMessage =
  | EditorCommandsHello
  | EditorCommandsDeclaration
  | EditorCommandRequest
  | EditorCommandResult
  | EditorCommandError;
