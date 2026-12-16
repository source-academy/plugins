import type { IChannel, IConduit, IPlugin } from "@sourceacademy/conductor/conduit";

import {
  EDITOR_COMMANDS_CHANNEL_ID,
  EDITOR_COMMANDS_PROTOCOL_VERSION,
  RUNNER_PLUGIN_ID,
  type EditorCommandDescriptor,
  type EditorCommandEffect,
  type EditorCommandRequest,
  type EditorCommandsMessage,
  type EditorPosition,
  type EditorRange,
} from "@sourceacademy/common-editor-commands";

/** What a command is run with. */
export type EditorCommandContext = {
  /** The code in the editor. */
  code: string;
  /** The position of the cursor (0-based). */
  cursor: EditorPosition;
  /** The selection, or `null` if nothing is selected. */
  selection: EditorRange | null;
};

/**
 * This plugin offers the editor commands of a language: keyboard shortcuts of the editor that
 * depend on the language. It declares them to the host (`commands`), and runs one when the host
 * asks (`run`), answering with effects that the host applies: where to move the cursor, what to
 * select or highlight, which page to open. An evaluator that does not load it offers no commands.
 */
export abstract class BaseEditorCommandsRunnerPlugin implements IPlugin {
  static readonly channelAttach = [EDITOR_COMMANDS_CHANNEL_ID];
  readonly id: string = RUNNER_PLUGIN_ID;

  private readonly __channel: IChannel<EditorCommandsMessage>;

  /** The commands that the language offers. */
  abstract get commands(): EditorCommandDescriptor[];

  /**
   * Runs the command `commandId`, which is one of `commands`.
   * @returns The effects, in the order in which the host applies them.
   */
  abstract run(
    commandId: string,
    context: EditorCommandContext,
  ): EditorCommandEffect[] | Promise<EditorCommandEffect[]>;

  constructor(
    _conduit: IConduit,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    [channel]: IChannel<any>[],
  ) {
    this.__channel = channel;
    this.__channel.subscribe((message: EditorCommandsMessage) => {
      if (message.type === "hello") {
        this.__declare();
      } else if (message.type === "run") {
        void this.__answer(message);
      }
    });
    // Without waiting to be asked: the web plugin may attach before or after this one. Not at once:
    // `commands` may read a field that the subclass sets after this constructor.
    queueMicrotask(() => this.__declare());
  }

  private __declare(): void {
    this.__channel.send({
      type: "commands",
      version: EDITOR_COMMANDS_PROTOCOL_VERSION,
      commands: this.commands,
    });
  }

  private async __answer({ requestId, commandId, code, cursor, selection }: EditorCommandRequest) {
    try {
      if (!this.commands.some(command => command.id === commandId)) {
        throw new Error(`The command "${commandId}" is not offered.`);
      }
      const effects = await this.run(commandId, { code, cursor, selection });
      this.__channel.send({ type: "result", requestId, effects });
    } catch (error) {
      this.__channel.send({
        type: "error",
        requestId,
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }
}
