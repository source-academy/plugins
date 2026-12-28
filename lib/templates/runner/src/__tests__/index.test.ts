import type { IChannel, IConduit } from "@sourceacademy/conductor/conduit";
import { expect, test, vi } from "vitest";

import { PluginName } from "..";

test("pings its channel when it is made", () => {
  class TestedPlugin extends PluginName {}
  const channel = { subscribe: vi.fn(), send: vi.fn() } as unknown as IChannel<string>;
  const conduit = {} as IConduit;

  new TestedPlugin(conduit, [channel]);

  expect(channel.send).toHaveBeenCalledWith("ping");
});
