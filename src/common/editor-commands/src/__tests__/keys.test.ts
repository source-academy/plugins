import { describe, expect, test } from "vitest";

import { analysisCommands, isValidKey, toBindKey } from "..";

describe("keys", () => {
  test.each(["Mod-B", "Mod-Shift-H", "Mod-Alt-Enter", "Mod-Shift-Alt-F5", "Alt-Enter", "Shift-F5"])(
    "%s is valid",
    key => {
      expect(isValidKey(key)).toBe(true);
    },
  );

  test.each([
    ["no modifier", "B"],
    ["Shift types a capital letter", "Shift-A"],
    ["Shift types punctuation", "Shift-1"],
    ["Alt types a character on a Mac", "Alt-1"],
    ["Shift and Alt only", "Shift-Alt-B"],
    ["empty", ""],
    ["no key", "Mod-"],
    ["lower case key", "Mod-b"],
    ["unknown modifier", "Meta-B"],
    ["modifiers out of order", "Shift-Mod-B"],
    ["repeated modifier", "Mod-Mod-B"],
    ["two keys", "Mod-B-C"],
    ["unknown key name", "Mod-Home"],
  ])("%s is not valid", (_why, key) => {
    expect(isValidKey(key)).toBe(false);
  });

  test("Mod is Control on Windows and Linux and Command on a Mac", () => {
    expect(toBindKey("Mod-Shift-H")).toEqual({ win: "Ctrl-Shift-H", mac: "Command-Shift-H" });
    expect(toBindKey("Alt-Enter")).toEqual({ win: "Alt-Enter", mac: "Alt-Enter" });
  });

  test("a key that is not valid is refused", () => {
    expect(() => toBindKey("B")).toThrow('Not a valid editor key: "B"');
  });
});

describe("analysisCommands", () => {
  test("declares a command for each analysis that the evaluator answers", () => {
    expect(
      analysisCommands({ definition: true, occurrences: false, scope: true }).map(
        command => command.id,
      ),
    ).toEqual(["bring-to-declaration", "highlight-scope"]);
    expect(analysisCommands({})).toEqual([]);
  });

  test("the keys are the ones of today, and all are valid", () => {
    const commands = analysisCommands({ definition: true, occurrences: true, scope: true });
    expect(commands.flatMap(command => command.keys)).toEqual(["Mod-B", "Mod-M", "Mod-Shift-H"]);
    expect(commands.every(command => command.keys.every(isValidKey))).toBe(true);
  });
});
