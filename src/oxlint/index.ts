import { configs } from "#/index";
import { createOxlintPreset } from "#/utils/oxlint/create-oxlint-preset";

// Un preset de oxlint por preset de ESLint. El build los escribe tambien como
// dist/oxlint/<preset>.oxlintrc.json para heredarlos con `extends` desde .oxlintrc.json.
export const oxlintPresets = {
  astro: createOxlintPreset(configs.astro),
  backend: createOxlintPreset(configs.backend),
  base: createOxlintPreset(configs.base),
  frontend: createOxlintPreset(configs.frontend),
  nest: createOxlintPreset(configs.nest),
  next: createOxlintPreset(configs.next),
  package: createOxlintPreset(configs.package),
};
export type { OxlintPreset } from "#/utils/oxlint/oxlint-preset";
