# @sourceacademy/common-data-visualizer

## 0.0.4

### Patch Changes

- 7cf8c3f: Say in `package.json` where each package's source is (`repository`).
- 590a7fe: Remove the unused Jest setup.
- b3c3da3: Leave the tests out of the published `dist`.

## 0.0.3

### Patch Changes

- 9186564: The package declares the Apache License 2.0 (its metadata said ISC) and ships the licence text; the code is unchanged.

## 0.0.2

### Patch Changes

- 312a60e: Add an optional `displayValue` to the `"empty"` node, so a language can say how its empty value is written (e.g. `None` for Python). `web-data-visualizer` shows it when the empty value is drawn on its own, instead of always showing `null`. Inside a pair/array it is still drawn as a diagonal slash. Languages that omit it still get `null`.
