# @sourceacademy/common-cse-machine

## 0.6.3

### Patch Changes

- 7cf8c3f: Say in `package.json` where each package's source is (`repository`).
- 288d2b8: The README links to the plugin development guide.
- b3c3da3: Leave the tests out of the published `dist`.

## 0.6.2

### Patch Changes

- c44f225: `ICseDiagramService` and `IHostServices` are deprecated: the E-Stepper draws its environments with the environment-diagram library that its bundle contains, so a host lends nothing. A host that still passes them is ignored.

## 0.6.1

### Patch Changes

- 9186564: The package declares the Apache License 2.0 (its metadata said ISC) and ships the licence text; the code is unchanged.

## 0.6.0

### Minor Changes

- 70c7897: The metadata that a renderer reads is now typed and documented: `CseFunctionMetadata` (`closureFrameId`, `params`, `funcName`, `body`, `locals`, `globals`, and the new `builtin`) and `CseEnvironmentInstructionMetadata` (`instrType` `"env"`, `envId`; `CSE_INSTR_TYPE_ENVIRONMENT`). All optional and additive: an evaluator that sends none of the new fields works as before.

## 0.5.0

### Minor Changes

- d9a22e7: The CSE machine can send the snapshots of a run in batches while it runs (`CseSnapshotBatchMessage`: an `index` that continues from the batch before, and `end` on the last one: complete, or cut off with the reason), so that a run that is stopped, or never finishes, leaves the snapshots computed so far. An evaluator calls `sendBatch` for each batch and `endRun` when the run ends (`sendSnapshots`, a whole run at the end, still works). The host plugin hands `receiveSnapshots` the snapshots so far on each batch, and `receiveEnd` (new, optional to implement) how the run ended

## 0.4.0

### Minor Changes

- e86833c: `CseDiagramViewProps.onAnchors` gets a second argument, `fromProgram`: whether the host's arrow menu asks for all arrows from the program to be drawn. When it is `false` the plugin draws such an arrow only while its object or frame is hovered. A host that omits it is taken to mean `true`.
- 34091e7: Add `CseDiagramViewProps.onAnchors` (with `CseDiagramAnchorResolver` and `CseDiagramPoint`), so a host's CSE diagram can report where its objects and frames are drawn, and a plugin (the environment stepper) can draw arrows into it from its own panes.

### Patch Changes

- 43c5ded: The diagram anchor resolver may report the view's zoom (`scale`), so arrows into the diagram scale with it

## 0.3.1

### Patch Changes

- 1019b58: `CseDiagramViewProps` takes `frameColors` (frame colours by frame id; the active frame keeps its colour, with a wider outline), and `hoveredFrame` / `onHoverFrame`, so a plugin and the host's diagram highlight the same frame.
- ddd6b9e: Add `ICseDiagramService` and `IHostServices` to `common-cse-machine`: a host can lend web plugins its CSE machine visualization, passed as `registerPlugin(PluginClass, tabService, hostServices)`. Add an optional `cse` snapshot to `EStepperStep`, so a host can draw an e-stepper step's environments with that visualization. A value may carry an `objectId` naming the heap object it refers to, and `CseDiagramViewProps` takes the `hovered` object and an `onHover` callback, so the plugin and the host's diagram highlight the same object.
- 7574efc: Add an optional `label` to `CseSerializedEnvFrame`: the frame's heading, chosen by the evaluator (e.g. Python's `"Global"` and `"Built-ins"`) instead of derived by the host from the frame's `name`.

## 0.3.0

### Minor Changes

- 6672299: Add `breakpointSteps` to the CSE snapshot protocol: a run-level array of 0-based step indices
  where a breakpoint (e.g. Python's `breakpoint()`) sits on top of the control. `CseMachinePlugin.sendSnapshots`
  takes it as an optional second argument (defaulting to `[]`); `CseMachineHostPlugin.receiveSnapshots`
  now receives it as a second parameter. Enables host apps to wire breakpoint-navigation controls
  for CSE-machine-based evaluators, matching the stepper's existing `redexNodeType` contract.

## 0.2.0

### Minor Changes

- 372c5c9: Add optional `globalNames` field to `CseSerializedEnvFrame`, letting an evaluator (e.g. py-slang) mark names in a call frame that resolve via the global frame instead of the usual enclosing-scope chain (e.g. Python's `global` statement).

## 0.1.0

### Minor Changes

- 79ca2e6: Add language-agnostic CSE machine plugin packages for the Conductor framework.
  - `@sourceacademy/common-cse-machine`: shared protocol — channel ID, plugin IDs, and the `CseSnapshot` type hierarchy
  - `@sourceacademy/runner-cse-machine`: runner-side plugin that serialises and sends CSE snapshots over the CSE channel
  - `@sourceacademy/web-cse-machine`: host-side plugin that receives CSE snapshots and forwards them to the visualiser via `receiveSnapshots`
