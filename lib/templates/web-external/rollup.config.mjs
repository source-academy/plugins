import commonjs from "@rollup/plugin-commonjs";
import nodeResolve from "@rollup/plugin-node-resolve";
import terser from "@rollup/plugin-terser";
import typescript from "@rollup/plugin-typescript";

// The host provides these when it loads the plugin, through the `require` that wrap.mjs passes in.
// Everything else is bundled.
const external = [
  "react",
  "react-dom",
  "react/jsx-runtime",
  "react/jsx-dev-runtime",
  "@blueprintjs/core",
];

/** @type {import('rollup').RollupOptions} */
export default {
  input: "src/index.ts",
  output: { file: "dist/index.cjs", format: "cjs", exports: "default" },
  external,
  plugins: [
    nodeResolve({ browser: true, preferBuiltins: false }),
    commonjs(),
    typescript({ declaration: false }),
    terser(),
  ],
};
