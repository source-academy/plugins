// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { isSourceObject } from "./CseMachineUtils";

describe("isSourceObject", () => {
  it.each([null, undefined, false, 0, "value", {}, [], { toReplString: "value" }])(
    "returns false for %s",
    value => {
      expect(isSourceObject(value)).toBe(false);
    },
  );

  it("recognizes an object with a toReplString method", () => {
    expect(isSourceObject({ toReplString: () => "source" })).toBe(true);
  });

  it("recognizes an inherited toReplString method", () => {
    expect(isSourceObject(Object.create({ toReplString: () => "source" }))).toBe(true);
  });

  it("does not classify functions as Source objects", () => {
    const value = Object.assign(() => "value", { toReplString: () => "source" });
    expect(isSourceObject(value)).toBe(false);
  });
});
