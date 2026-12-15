// Escribe dist/oxlint/<preset>.oxlintrc.json desde el build (no <preset>.json:
// el preset `package` seria un package.json dentro de dist/oxlint): el proyecto consumidor los
// hereda con `"extends": ["./node_modules/@skapxd/lint-agent/dist/oxlint/<preset>.oxlintrc.json"]`.
import { writeFileSync } from "node:fs";
import { oxlintPresets } from "../dist/oxlint/index.mjs";

for (const [presetName, preset] of Object.entries(oxlintPresets)) {
  const presetUrl = new URL(`../dist/oxlint/${presetName}.oxlintrc.json`, import.meta.url);
  writeFileSync(presetUrl, `${JSON.stringify(preset, null, 2)}\n`);
}
