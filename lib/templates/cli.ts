/** `yarn template`: asks what to create, then writes a new plugin from the templates. */
import { input, select } from "@inquirer/prompts";

import { type Config, generateTemplate } from "./template.js";
import {
  generateDefaultPluginName,
  type Location,
  type PluginType,
  validateName,
  validatePluginName,
} from "./utils.js";

async function getConfig(): Promise<Config> {
  const location = await select<Location>({
    message: "What kind of plugin should be created?",
    choices: [
      { name: "Runner", value: "runner" },
      { name: "Common", value: "common" },
      { name: "Web", value: "web" },
    ],
  });
  const type =
    location === "web"
      ? await select<PluginType>({
          message: "What type of web plugin should be created?",
          choices: [
            { name: "External (a tab that the host loads)", value: "external" },
            { name: "Installable (a base class that others extend)", value: "installable" },
          ],
        })
      : "installable";
  const name = await input({
    message: "What is the name of the plugin? (use kebab-case)",
    validate: validateName,
  });
  const description = await input({
    message: "What is the description of the plugin?",
    default: `The ${name} ${location} plugin.`,
  });
  const pluginName =
    location === "common"
      ? undefined
      : await input({
          message: "What is the name of the plugin class? (use PascalCase)",
          default: generateDefaultPluginName(name, location, type),
          validate: validatePluginName,
        });
  return { location, type, name, description, pluginName };
}

const config = await getConfig();
await generateTemplate(config);
console.log(`Created src/${config.location}/${config.name}. Now run \`yarn install\`.`);
if (config.type === "installable") {
  console.log("It is a published package: add a changeset for it (`yarn changeset`).");
}
