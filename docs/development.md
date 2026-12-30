# Developing plugins

A plugin is a piece of software that adds a feature to the [Conductor](https://github.com/source-academy/conductor) framework. How plugins fit into Source Academy is described on [Plugins and modules](https://docs.sourceacademy.org/developer/architecture/plugins-and-modules), and [Writing a visualizer plugin](https://docs.sourceacademy.org/developer/writing-a-visualizer-plugin) goes through one kind of plugin from start to end.

## Terminology
_(From the Conductor documentation)_
- Host: An environment from which Runners may be created, e.g. browser, CLI.
- Runner: An environment where user code is run.
- Evaluator: A program that processes user code and produces the result(s).
- Channel: A named bidirectional data stream between a Host and a Runner.
- Plugin: A program that provides additional functionality, loaded on demand; it may receive communications and communicate on declared Channels.

## How plugins communicate

A host and a runner exchange data over channels. Each can load and **register** plugins, which then run in that environment and can attach to channels, so that two plugins talk over a channel they share. A common pattern is a runner plugin that does something specific to a language, and a host plugin that displays the result:

```mermaid
sequenceDiagram
   participant Host
   box Channel
       participant Host Plugin
       participant Runner Plugin
   end
   participant Runner
   Runner->>Runner Plugin: Registers Plugin
   Runner Plugin->>Host: Request Host Plugin Load
   Host-->>Host Plugin: Registers Plugin
   Note over Host Plugin,Runner Plugin: On Execution Start
   Host Plugin->>Runner Plugin: Requests Execution
   Runner Plugin->>Runner: Requests Execution
   Runner-->>Runner Plugin: Returns Result
   Runner Plugin-->>Host Plugin: Serializes and Sends Result
   Host Plugin->>Host: Displays Result
```
_<p align="center">Fig. 1: Example sequence diagram of a runner-host plugin pair performing an arbitrary execution</p>_

## Code Format
In practice, a plugin is a class which implements the `IPlugin` interface. Each plugin class has a unique ID (e.g., `"__runner_cse"`). The plugins can attach themselves to channels using the static `channelAttach` field at initialisation.

An example class (adapted from [`src/runner/test/src/index.ts`](../src/runner/test/src/index.ts)) is:
```typescript
import { CHANNEL_ID, RUNNER_ID, type TestMessage } from "@sourceacademy/common-test";
import { IPlugin, IChannel, IConduit } from "@sourceacademy/conductor/conduit";
export abstract class TestPlugin implements IPlugin {
  readonly id: string = RUNNER_ID;
  static readonly channelAttach = [CHANNEL_ID];
  private readonly __testChannel: IChannel<TestMessage>;
  constructor(
    _conduit: IConduit,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    [testChannel]: IChannel<any>[],
  ) {
    this.__testChannel = testChannel;
    this.__testChannel.subscribe(message => {
      console.log(message);
    });
    this.__testChannel.send("ping");
  }
}
```
As you can see, this plugin is designed to be registered by a runner (it is abstract: the runner extends it). It requests a channel with id `CHANNEL_ID`, and receives it from the constructor. It then sends a `"ping"` message, and waits for a response

## Kinds of plugins

By **where they run** (the folder under `src`):

- `common`: what both sides share, such as channel ids, plugin ids and message types
- `runner`: used in the runner
- `web`: used in the host application, for example to contribute a tab

By **format**, given by the `type` field of the package's `manifest.json`:

- `external`: a self-contained JavaScript bundle that the host loads at run time. It has only the conduit and the channels it attaches to (and what the host passes to it, such as the tab service). It is deployed to GitHub Pages.
- `installable`: an npm package that the host or runner application depends on, for a plugin that needs something from that application, such as the runner's internals. It is usually an abstract class that the application implements.

```json
{
  "type": "external"
}
```

## Repository structure

- `src/<kind>/<name>`: one package per plugin, a [Yarn workspace](https://yarnpkg.com/features/workspaces) named `@sourceacademy/<kind>-<name>`
- `lib/`: the build script (`build.ts`) and the templates of new plugins
- `dist/`: what the build produces for deployment

A package has `src/` (with `index.ts` or `index.tsx` as its entry point), `manifest.json`, `package.json`, `rollup.config.mjs` and usually `tsconfig.json`. Its `package.json` has a `build` script and, if it is installable, `prepack`.

The build writes into `dist/` the external plugins, the manifests of each kind (`common.json`, `runner.json`, `web.json`) and the plugin directory of the external ones (`directory.json`).

## Creating a plugin

First decide:

- Do you need a runner plugin, a web plugin, or both?
- Is each one external or installable?
- What messages do they send each other, over which channels? Keep the data independent of the language, so that other evaluators can use the same web plugin.

Then run `yarn template`, which writes the package from a template, and `yarn install`.

## Building and testing

With the Node.js version in `.node-version`:

```sh
yarn          # install
yarn build    # build all plugins
yarn test     # run the tests
```

To build one plugin, run `yarn build` (or `yarn build --watch`) in its directory. This does not update the `dist/` directory at the root.

## Trying a plugin locally

- **External:** serve the built `dist/` folder over HTTP, for example with `yarn dlx serve dist/ --cors`.
- **Installable:** in the application that depends on it, link the package to your copy: `yarn link path/to/plugins/src/<kind>/<name>`.

## Releasing

A change to a published package needs a changeset (`yarn changeset`), which says what kind of [version](https://semver.org/) change it is. After the merge, a *Version Packages* pull request is opened; merging it publishes the packages to npm.

External plugins listed in `ignore` in `.changeset/config.json` need no changeset: they are deployed to <https://source-academy.github.io/plugins> from `main` on every merge. The build keeps that list up to date.
