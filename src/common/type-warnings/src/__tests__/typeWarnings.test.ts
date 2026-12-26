import { describe, expect, test } from "vitest";
import {
  isTypeCheckRequest,
  isTypeWarning,
  isTypeWarningsMessage,
  TYPE_WARNINGS_CHANNEL_ID,
  TYPE_WARNINGS_WEB_PLUGIN_ID,
} from "..";

const warning = { message: "m", line: 1, column: 0, endLine: 1, endColumn: 1 };

describe("type warnings", () => {
  test("the ids are the ones that runners and editors already use", () => {
    expect(TYPE_WARNINGS_CHANNEL_ID).toBe("__type_warnings_channel__");
    expect(TYPE_WARNINGS_WEB_PLUGIN_ID).toBe("__type_warnings_plugin_web");
  });

  test("a warning has a message and a range; the rule is optional, extra fields are allowed", () => {
    expect(isTypeWarning(warning)).toBe(true);
    expect(isTypeWarning({ ...warning, rule: "r", severity: "warning" })).toBe(true);
    expect(isTypeWarning({ ...warning, line: "1" })).toBe(false);
    expect(isTypeWarning({ message: "m" })).toBe(false);
    expect(isTypeWarning(null)).toBe(false);
  });

  test("a warnings message has its source and only warnings", () => {
    expect(isTypeWarningsMessage({ type: "warnings", source: "x", warnings: [warning] })).toBe(
      true,
    );
    expect(isTypeWarningsMessage({ type: "warnings", source: "x", warnings: [] })).toBe(true);
    expect(isTypeWarningsMessage({ type: "warnings", source: "x", warnings: [{}] })).toBe(false);
    expect(isTypeWarningsMessage({ type: "warnings", warnings: [] })).toBe(false);
    expect(isTypeWarningsMessage({ type: "check", source: "x" })).toBe(false);
  });

  test("a check request has the text to check", () => {
    expect(isTypeCheckRequest({ type: "check", source: "x = 1" })).toBe(true);
    expect(isTypeCheckRequest({ type: "check", source: 5 })).toBe(false);
    expect(isTypeCheckRequest({ type: "warnings", source: "x", warnings: [] })).toBe(false);
  });
});
