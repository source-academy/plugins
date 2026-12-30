# @sourceacademy/common-editor-commands

## 0.0.3

### Patch Changes

- 7cf8c3f: Say in `package.json` where each package's source is (`repository`).
- b3c3da3: Leave the tests out of the published `dist`.

## 0.0.2

### Patch Changes

- d3cfd3a: A new effect, `openDocumentation`, which opens the documentation of the language at the entry for a name (the host knows where it is), and a descriptor flag, `opensDocumentation`, so that the host opens the tab ahead only for a name that has a page.

## 0.0.1

### Patch Changes

- 4e398c0: New packages: editor commands, the keyboard shortcuts of the editor that depend on the language. An evaluator declares its commands and implements them as effects (move the cursor, select, highlight, open a page); the host binds the declared commands and applies the effects.
