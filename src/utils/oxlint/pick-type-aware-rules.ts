import { typeAwareRuleNames } from "#/constants/type-aware-rule-names";
import type { OpinionatedRules } from "#/shared/configs";
import { getPluginRuleName } from "./get-plugin-rule-name";

// El complemento exacto de toOxlintRules: lo que oxlint no corre.
export function pickTypeAwareRules(rules: OpinionatedRules) {
  return Object.fromEntries(
    Object.entries(rules).filter(([ruleId]) => typeAwareRuleNames.has(getPluginRuleName(ruleId))),
  );
}
