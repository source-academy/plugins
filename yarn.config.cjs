// `yarn constraints` rules, checked in CI. `yarn constraints --fix` applies them.
const { repository } = require("./package.json");

module.exports = {
  async constraints({ Yarn }) {
    for (const workspace of Yarn.workspaces()) {
      if (workspace.cwd !== ".") {
        // So that whoever finds a package on npm finds its source.
        workspace.set("repository", { ...repository, directory: workspace.cwd });
      }
    }
  },
};
