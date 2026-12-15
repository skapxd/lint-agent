import type { OpinionatedConfig } from "#/shared/configs";
import { pickTypeAwareRules } from "./pick-type-aware-rules";

// El mismo bloque de ESLint (languageOptions, files, plugins) con solo las
// reglas que necesitan el checker: lo que queda para `oxlint && eslint`.
export function createOxlintCompanionConfig(
  eslintConfig: OpinionatedConfig,
): OpinionatedConfig {
  return {
    ...eslintConfig,
    name: `${eslintConfig.name}/oxlint-companion`,
    rules: pickTypeAwareRules(eslintConfig.rules),
  };
}
