# plugins

Needs Node 24 (the version in `.node-version`; see the [Node.js version](https://docs.sourceacademy.org/developer/node-version) page).

## New plugin

`yarn template` asks what kind of plugin to create and writes it to `src/<kind>/<name>`; then run
`yarn install`. The templates are in `lib/templates`, and `yarn template:smoke` checks them.
