const MODIFIERS = ["Mod", "Shift", "Alt"] as const;

/** What a host passes to an editor that has one key for Windows and Linux and one for the Mac. */
export type BindKey = {
  win: string;
  mac: string;
};

/**
 * Whether `key` is in the editor-neutral form: modifiers, then one key, joined by `-`. The
 * modifiers are `Mod` (Control, or Command on a Mac), `Shift` and `Alt`, in that order, each at
 * most once, and a key is a letter, a digit, or the name of a key such as `Enter`.
 *
 * A letter or a digit needs `Mod`: with `Shift` or `Alt` alone it still types a character (a capital
 * letter, a punctuation mark, or what Option types on a Mac), and a command must not take that.
 */
export function isValidKey(key: string): boolean {
  const parts = key.split("-");
  const name = parts.pop();
  if (!name || parts.length === 0) return false;
  if (!/^(?:[A-Z0-9]|Enter|Tab|Up|Down|Left|Right|F(?:[1-9]|1[0-2]))$/.test(name)) return false;
  let last = -1;
  for (const part of parts) {
    const index = MODIFIERS.indexOf(part as (typeof MODIFIERS)[number]);
    if (index <= last) return false;
    last = index;
  }
  return !/^[A-Z0-9]$/.test(name) || parts.includes("Mod");
}

/**
 * The key for an editor that wants one for Windows and Linux and one for the Mac: `Mod-Shift-H`
 * becomes `Ctrl-Shift-H` and `Command-Shift-H`. Throws if `key` is not valid.
 */
export function toBindKey(key: string): BindKey {
  if (!isValidKey(key)) {
    throw new Error(`Not a valid editor key: "${key}".`);
  }
  return { win: key.replace("Mod", "Ctrl"), mac: key.replace("Mod", "Command") };
}
