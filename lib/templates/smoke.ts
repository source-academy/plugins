/**
 * Generates one plugin from each template, then checks it as the repository's own plugins are
 * checked. Nothing else runs the templates, so without this they fall behind unnoticed.
 */
import assert from "assert/strict";
import { execFileSync } from "child_process";
import fs from "fs/promises";
import { createRequire } from "module";
import pathlib from "path";
import { pathToFileURL } from "url";

import { type Config, generateTemplate, pluginPath } from "./template.js";
import { generateDefaultPluginName, type Location, type PluginType } from "./utils.js";

function config(location: Location, type: PluginType, name: string): Config {
  const pluginName =
    location === "common" ? undefined : generateDefaultPluginName(name, location, type);
  return { location, type, name, description: "Smoke test.", pluginName };
}

const plugins = [
  config("common", "installable", "template-smoke"),
  config("runner", "installable", "template-smoke"),
  config("web", "installable", "template-smoke"),
  config("web", "external", "template-smoke-tab"),
];

function yarn(...args: string[]) {
  execFileSync("yarn", args, {
    stdio: "inherit",
    env: { ...process.env, YARN_ENABLE_IMMUTABLE_INSTALLS: "false" },
    shell: process.platform === "win32",
  });
}

for (const { location, name } of plugins) {
  await assert.rejects(fs.stat(pluginPath(location, name)), `src/${location}/${name} exists`);
}
const lockfile = await fs.readFile("yarn.lock");
try {
  for (const plugin of plugins) {
    await generateTemplate(plugin);
  }
  yarn("install");
  yarn("constraints");
  for (const { location, name, type } of plugins) {
    const folder = `src/${location}/${name}`;
    yarn("workspace", `@sourceacademy/${location}-${name}`, "run", "build");
    yarn("tsc", "--noEmit", "-p", folder);
    yarn("eslint", folder);
    yarn("prettier", "--check", folder, `!${folder}/dist`);
    yarn("vitest", "run", folder);
    if (type === "external") {
      // Loaded as the host loads it.
      const url = pathToFileURL(pathlib.resolve(folder, "dist/index.mjs")).href;
      const { default: factory } = await import(url);
      const PluginClass = factory(createRequire(pathlib.resolve(folder, "package.json")));
      assert.equal(typeof PluginClass, "function");
      assert.ok(Array.isArray(PluginClass.channelAttach));
    }
  }
  console.log("Every template builds and passes its checks.");
} finally {
  for (const { location, name } of plugins) {
    await fs.rm(pluginPath(location, name), { recursive: true, force: true });
  }
  await fs.writeFile("yarn.lock", lockfile);
  yarn("install");
}
