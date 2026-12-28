import { expect, test } from "vitest";

import { CHANNEL_ID } from "..";

test("names its channel", () => {
  expect(CHANNEL_ID).toBe("__CHANNEL_ID__");
});
