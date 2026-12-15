import type { Linter } from "eslint";

export type OxlintRules = Record<string, Linter.RuleEntry>;

export type OxlintOverride = {
  files: string[];
  rules: OxlintRules;
};

// Subconjunto de `.oxlintrc.json` que generan los presets: lo que un proyecto
// hereda con `extends`.
export type OxlintPreset = {
  jsPlugins: Array<{ name: string; specifier: string }>;
  options?: { typeAware: boolean };
  overrides?: OxlintOverride[];
  rules: OxlintRules;
};
