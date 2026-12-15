import { oxlintNativeRuleNames } from "#/constants/oxlint-native-rule-names";
import type { OpinionatedConfig, OpinionatedConfigList } from "#/shared/configs";
import type { OxlintOverride, OxlintPreset, OxlintRules } from "./oxlint-preset";
import { toOxlintRules } from "./to-oxlint-rules";

const nativeRuleNames = new Set(Object.values(oxlintNativeRuleNames));

/**
 * ### Preset de ESLint -> `.oxlintrc.json`
 *
 * Una sola fuente de verdad: el preset de oxlint se deriva del de ESLint, asi
 * severidad y opciones no pueden divergir. Los bloques sin `files` van a
 * `rules`; los que tienen `files`, a `overrides` en el mismo orden (oxlint
 * resuelve esos globs contra el proyecto aunque el preset viva en
 * node_modules). Si quedan reglas nativas con tipos, activa `typeAware`.
 *
 * ```ts
 * createOxlintPreset(configs.nest);
 * // { jsPlugins: [{ name: "skapxd", ... }], options: { typeAware: true },
 * //   rules: {}, overrides: [{ files: ["src/**\/*.ts"], rules: { ... } }] }
 * ```
 */
export function createOxlintPreset(
  eslintPreset: OpinionatedConfig | OpinionatedConfigList,
): OxlintPreset {
  const eslintConfigs = Array.isArray(eslintPreset) ? eslintPreset : [eslintPreset];
  // Un bloque global despues de uno con `files` pisaria reglas que en ESLint
  // ganan: oxlint aplica `overrides` siempre despues de `rules`.
  const firstScopedIndex = eslintConfigs.findIndex(({ files }) => files !== undefined);
  const misplacedGlobalConfig = firstScopedIndex === -1
    ? undefined
    : eslintConfigs.slice(firstScopedIndex).find(({ files }) => files === undefined);
  if (misplacedGlobalConfig) {
    throw new Error(
      `createOxlintPreset: el bloque "${misplacedGlobalConfig.name}" no tiene files y viene despues de un bloque con files; oxlint no puede respetar ese orden.`,
    );
  }

  const rules: OxlintRules = {};
  const overrides: OxlintOverride[] = [];

  for (const eslintConfig of eslintConfigs) {
    const oxlintRules = toOxlintRules(eslintConfig.rules);
    const files = eslintConfig.files?.flat();

    if (!files) {
      Object.assign(rules, oxlintRules);
      continue;
    }

    const hasOxlintRules = Object.keys(oxlintRules).length > 0;
    if (hasOxlintRules) {
      overrides.push({ files, rules: oxlintRules });
    }
  }

  const usesNativeTypedRules = [rules, ...overrides.map(({ rules: overrideRules }) => overrideRules)]
    .flatMap((ruleRecord) => Object.keys(ruleRecord))
    .some((ruleName) => nativeRuleNames.has(ruleName));

  return {
    jsPlugins: [{ name: "skapxd", specifier: "@skapxd/lint-agent" }],
    ...(usesNativeTypedRules ? { options: { typeAware: true } } : {}),
    ...(overrides.length > 0 ? { overrides } : {}),
    rules,
  };
}
