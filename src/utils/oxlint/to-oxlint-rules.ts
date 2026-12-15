import { oxlintNativeRuleNames } from "#/constants/oxlint-native-rule-names";
import { typeAwareRuleNames } from "#/constants/type-aware-rule-names";
import type { OpinionatedRules } from "#/shared/configs";
import { getPluginRuleName } from "./get-plugin-rule-name";
import type { OxlintRules } from "./oxlint-preset";

// Traduce las reglas de un bloque de ESLint a oxlint: las que consultan el
// checker se omiten (viven en configs.oxlintCompanion), los wrappers con tipos
// pasan a su nativa con la misma severidad y opciones, y el resto queda igual
// bajo el plugin JS `skapxd`.
export function toOxlintRules(rules: OpinionatedRules) {
  const oxlintRules: OxlintRules = {};

  for (const [ruleId, ruleEntry] of Object.entries(rules)) {
    const ruleName = getPluginRuleName(ruleId);
    const runsOnlyInEslint = ruleEntry === undefined || typeAwareRuleNames.has(ruleName);
    if (runsOnlyInEslint) {
      continue;
    }

    const nativeRuleName = oxlintNativeRuleNames[ruleName];
    oxlintRules[nativeRuleName ?? ruleId] = ruleEntry;
  }

  return oxlintRules;
}
