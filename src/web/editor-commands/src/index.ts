import type { IChannel, IConduit, IPlugin } from "@sourceacademy/conductor/conduit";

import {
  EDITOR_COMMANDS_CHANNEL_ID,
  EDITOR_COMMANDS_PROTOCOL_VERSION,
  WEB_PLUGIN_ID,
  isValidKey,
  type EditorCommandDescriptor,
  type EditorCommandEffect,
  type EditorCommandsMessage,
  type EditorPosition,
  type EditorRange,
} from "@sourceacademy/common-editor-commands";

let nextRequestId = 0;

/**
 * The host's end of the editor commands. It learns which commands the evaluator offers
 * (`commands`, `onCommands`) and runs one on request (`run`). Applying the effects to an editor,
 * and binding the keys, is the host's own code: this plugin does not depend on the editor.
 */
export class EditorCommandsWebPlugin implements IPlugin {
  static readonly channelAttach = [EDITOR_COMMANDS_CHANNEL_ID];
  readonly id: string = WEB_PLUGIN_ID;

  private readonly __channel: IChannel<EditorCommandsMessage>;
  private __commands?: EditorCommandDescriptor[];

  /**
   * The commands that the evaluator offers, or `undefined` until it has said (an evaluator that
   * does not load the runner plugin, or speaks another version of the protocol, never does, so a
   * host treats it as offering none). A descriptor with a key that is not valid is left out.
   */
  get commands(): EditorCommandDescriptor[] | undefined {
    return this.__commands;
  }

  /** Called when the evaluator says which commands it offers (and again if it says so anew). */
  onCommands(_commands: EditorCommandDescriptor[]): void {}

  /**
   * Runs a command of the evaluator.
   * @param commandId One of `commands`.
   * @param code The code in the editor.
   * @param cursor The position of the cursor (0-based).
   * @param selection The selection, or `null` if nothing is selected.
   * @returns The effects to apply. Rejects if the evaluator could not run the command.
   */
  run(
    commandId: string,
    code: string,
    cursor: EditorPosition,
    selection: EditorRange | null = null,
  ): Promise<EditorCommandEffect[]> {
    const channel = this.__channel;
    const requestId = nextRequestId++;
    return new Promise((resolve, reject) => {
      const handler = (message: EditorCommandsMessage) => {
        if (
          (message.type === "result" || message.type === "error") &&
          message.requestId === requestId
        ) {
          channel.unsubscribe(handler);
          if (message.type === "result") {
            resolve(message.effects);
          } else {
            reject(new Error(message.message));
          }
        }
      };
      channel.subscribe(handler);
      channel.send({ type: "run", requestId, commandId, code, cursor, selection });
    });
  }

  constructor(
    _conduit: IConduit,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    [channel]: IChannel<any>[],
  ) {
    this.__channel = channel;
    this.__channel.subscribe((message: EditorCommandsMessage) => {
      if (
        message.type === "commands" &&
        message.version === EDITOR_COMMANDS_PROTOCOL_VERSION &&
        Array.isArray(message.commands)
      ) {
        this.__commands = message.commands.filter(command => command.keys.every(isValidKey));
        this.onCommands(this.__commands);
      }
    });
    // Not at once: a runner answers at once, and a subclass's fields are set only after this
    // constructor, which `onCommands` may need.
    queueMicrotask(() =>
      this.__channel.send({ type: "hello", version: EDITOR_COMMANDS_PROTOCOL_VERSION }),
    );
  }
}
