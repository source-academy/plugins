import type { ITabService } from "@sourceacademy/common-tabs";
import type { IChannel, IConduit } from "@sourceacademy/conductor/conduit";
import { expect, test, vi } from "vitest";

import { PluginName } from "../Plugin";

test("pings its channel and reveals its tab when it is made", () => {
  class TestedPlugin extends PluginName {}
  const channel = { subscribe: vi.fn(), send: vi.fn() } as unknown as IChannel<string>;
  const tabService = { registerTab: vi.fn(), revealTab: vi.fn() } as unknown as ITabService;
  const conduit = {} as IConduit;

  new TestedPlugin(conduit, [channel], tabService);

  expect(channel.send).toHaveBeenCalledWith("ping");
  expect(tabService.revealTab).toHaveBeenCalledOnce();
});
