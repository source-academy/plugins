import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    exclude: [...configDefaults.exclude, "eslint-rules/**"],
    coverage: {
      provider: "istanbul",
      reporter: "lcov",
      exclude: ["**/dist"],
    },
  },
});
