# @sourceacademy/runner-editor-commands

## 0.1.1

### Patch Changes

- 7cf8c3f: Say in `package.json` where each package's source is (`repository`).
- Updated dependencies [7cf8c3f]
- Updated dependencies [b3c3da3]
  - @sourceacademy/common-editor-commands@0.0.3

## 0.1.0

### Minor Changes

- ddd9432: Require Conductor 1.0. The runner and the host must use it together: a connection between Conductor 0.8 and 1.0 is refused.

## 0.0.2

### Patch Changes

- Updated dependencies [d3cfd3a]
  - @sourceacademy/common-editor-commands@0.0.2

## 0.0.1

### Patch Changes

- 4e398c0: New packages: editor commands, the keyboard shortcuts of the editor that depend on the language. An evaluator declares its commands and implements them as effects (move the cursor, select, highlight, open a page); the host binds the declared commands and applies the effects.
- Updated dependencies [4e398c0]
  - @sourceacademy/common-editor-commands@0.0.1
