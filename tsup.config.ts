import { defineConfig } from "tsup";
import pkg from "./package.json" with { type: "json" };

export default defineConfig({
  clean: true,
  define: {
    __PKG_VERSION__: JSON.stringify(pkg.version),
  },
  dts: true,
  entry: [
    "src/index.ts",
    "src/astro/index.ts",
    "src/nest/index.ts",
    "src/next/index.ts",
    "src/oxlint/index.ts",
    "src/shared/index.ts",
    "src/cli.ts",
  ],
  format: ["esm", "cjs"],
  // Los presets de oxlint se publican como JSON (extends no resuelve modulos).
  onSuccess: "node scripts/write-oxlint-presets.mjs",
  sourcemap: true,
  target: "es2022",
  tsconfig: "tsconfig.build.json",
});
