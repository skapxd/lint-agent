import type { OpinionatedConfigList } from "#/shared/configs";
import { createOxlintCompanionConfig } from "./create-oxlint-companion-config";

// Version lista (astro, next, nest): los bloques que se quedan sin reglas
// sobran, oxlint ya los cubre enteros.
export function createOxlintCompanionConfigList(
  eslintConfigs: OpinionatedConfigList,
): OpinionatedConfigList {
  return eslintConfigs
    .map(createOxlintCompanionConfig)
    .filter((companionConfig) => Object.keys(companionConfig.rules).length > 0);
}
