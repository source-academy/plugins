# @sourceacademy/runner-stepper

## 0.2.1

### Patch Changes

- 7cf8c3f: Say in `package.json` where each package's source is (`repository`).
- 590a7fe: Remove the unused Jest setup.
- b3c3da3: Leave the tests out of the published `dist`.

## 0.2.0

### Minor Changes

- ddd9432: Require Conductor 1.0. The runner and the host must use it together: a connection between Conductor 0.8 and 1.0 is refused.

## 0.1.1

### Patch Changes

- 9186564: The package declares the Apache License 2.0 (its metadata said ISC) and ships the licence text; the code is unchanged.

## 0.1.0

### Minor Changes

- 5ab3224: A stepper or e-stepper can send the trace of a run in batches while it runs (a `batch` message with its `index`, and `end` on the last one: complete, or cut off with the reason), so that a run that is stopped, or never finishes, leaves the steps computed so far. A language streams by overriding `getStepBatches` with a generator of batches, whose return value is how the trace ended; one that does not keeps sending one `steps` message at the end. A request replays a streamed run as one batch with its end
