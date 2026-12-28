import type { ITabService, Tab } from "@sourceacademy/common-tabs";
import {
  checkIsPluginClass,
  type IChannel,
  type IConduit,
  type IPlugin,
} from "@sourceacademy/conductor/conduit";

export const PLUGIN_ID = "__PLUGIN_ID__";
export const CHANNEL_ID = "__CHANNEL_ID__";

export abstract class PluginName implements IPlugin {
  readonly id: string = PLUGIN_ID;
  static readonly channelAttach = [CHANNEL_ID];
  private readonly __channel: IChannel<string>;

  constructor(
    _conduit: IConduit,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    [channel]: IChannel<any>[],
    tabService: ITabService,
  ) {
    this.__channel = channel;
    this.__channel.subscribe(message => {
      console.log(message);
    });
    this.__channel.send("ping");
    const tab: Tab = {
      id: PLUGIN_ID,
      iconName: "cube",
      label: "__LABEL__",
      body: <div>__LABEL__</div>,
    };
    tabService.registerTab(tab);
    tabService.revealTab(tab.id);
  }
}
checkIsPluginClass(PluginName);
