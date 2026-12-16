export const WEB_PLUGIN_ID = "__editor_commands_plugin_web";
export const RUNNER_PLUGIN_ID = "__editor_commands_plugin_runner";

export const EDITOR_COMMANDS_CHANNEL_ID = "__editor_commands_channel__";

/**
 * The version of the protocol. A host ignores the commands of a runner that speaks another
 * version, so that an evaluator and a host that disagree offer no commands and break nothing.
 */
export const EDITOR_COMMANDS_PROTOCOL_VERSION = 1;
