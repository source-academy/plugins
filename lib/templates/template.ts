import fs from "fs/promises";
import pathlib from "path";

import { type Location, type PluginType, toWords } from "./utils.js";

export type Config = {
  location: Location;
  /** Only web plugins can be external: the others are libraries that an evaluator installs. */
  type: PluginType;
  /** In kebab-case. Names the folder and the package. */
  name: string;
  description: string;
  /** The plugin's class, in PascalCase. Common plugins have none. */
  pluginName?: string;
};

const root = pathlib.join(import.meta.dirname, "..", "..");

export function pluginPath(location: Location, name: string) {
  return pathlib.join(root, "src", location, name);
}

async function readJSON(path: string) {
  return JSON.parse(await fs.readFile(path, "utf-8"));
}

/** Writes a new plugin to `src/<location>/<name>`, and fails if that folder exists. */
export async function generateTemplate({ location, type, name, description, pluginName }: Config) {
  if (type === "external" && location !== "web") {
    throw new Error("Only web plugins can be external.");
  }
  const target = pluginPath(location, name);
  if (await fs.stat(target).catch(() => false)) {
    throw new Error(`The plugin directory ${target} already exists.`);
  }

  await fs.cp(pathlib.join(import.meta.dirname, location), target, { recursive: true });
  if (type === "external") {
    await fs.cp(pathlib.join(import.meta.dirname, "web-external"), target, { recursive: true });
  }
  await fs.copyFile(pathlib.join(root, "LICENSE"), pathlib.join(target, "LICENSE"));

  const packagePath = pathlib.join(target, "package.json");
  const packageJSON = await readJSON(packagePath);
  packageJSON.name = `@sourceacademy/${location}-${name}`;
  packageJSON.description = description;
  // Taken from the repository, so that the templates cannot fall behind it.
  const rootPackageJSON = await readJSON(pathlib.join(root, "package.json"));
  packageJSON.packageManager = rootPackageJSON.packageManager;
  packageJSON.repository = { ...rootPackageJSON.repository, directory: `src/${location}/${name}` };
  if (packageJSON.peerDependencies?.["@sourceacademy/common-tabs"]) {
    const tabs = await readJSON(pathlib.join(root, "src", "common", "tabs", "package.json"));
    packageJSON.peerDependencies["@sourceacademy/common-tabs"] = `^${tabs.version}`;
  }
  await fs.writeFile(packagePath, `${JSON.stringify(packageJSON, null, 2)}\n`);

  for await (const file of fs.glob("src/**/*.{ts,tsx}", { cwd: target })) {
    const path = pathlib.join(target, file);
    let content = (await fs.readFile(path, "utf-8"))
      .replaceAll("__PLUGIN_ID__", `__${location}_${name}`)
      // The same for every location, so that a runner and a web plugin of one name talk to each other.
      .replaceAll("__CHANNEL_ID__", name)
      .replaceAll("__LABEL__", toWords(name).join(" "));
    if (pluginName) {
      // An external plugin is instantiated by the host, so its class cannot be abstract.
      if (type === "external") {
        content = content
          .replaceAll("abstract class", "class")
          .replace(/ *class TestedPlugin extends PluginName \{\}\n/, "")
          .replaceAll("TestedPlugin", "PluginName");
      }
      content = content.replaceAll("PluginName", pluginName);
    }
    await fs.writeFile(path, content);
  }
}
