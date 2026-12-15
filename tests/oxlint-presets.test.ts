import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import plugin from "../src/index";
import { oxlintNativeRuleNames } from "../src/constants/oxlint-native-rule-names";
import { typeAwareRuleNames } from "../src/constants/type-aware-rule-names";
import { oxlintPresets } from "../src/oxlint";
import type { OpinionatedConfig } from "../src/shared/configs";
import { createOxlintPreset } from "../src/utils/oxlint/create-oxlint-preset";
import type { OxlintPreset } from "../src/utils/oxlint/oxlint-preset";

const require = createRequire(import.meta.url);
const oxlintBin = path.join(path.dirname(require.resolve("oxlint/package.json")), "bin", "oxlint");
const rulesDir = path.join(import.meta.dirname, "..", "src", "rules");
const presetNames = ["astro", "backend", "base", "frontend", "nest", "next", "package"] as const;
const nativeToPluginRuleId = new Map(
  Object.entries(oxlintNativeRuleNames).map(([ruleName, nativeName]) => [nativeName, `skapxd/${ruleName}`]),
);

function getEslintConfigs(presetName: (typeof presetNames)[number]): OpinionatedConfig[] {
  const preset = plugin.configs[presetName];
  return Array.isArray(preset) ? preset : [preset];
}

function getCompanionConfigs(presetName: (typeof presetNames)[number]): OpinionatedConfig[] {
  const companion = plugin.configs.oxlintCompanion[presetName];
  return Array.isArray(companion) ? companion : [companion];
}

function getOxlintRuleIds(preset: OxlintPreset) {
  return [preset.rules, ...(preset.overrides ?? []).map(({ rules }) => rules)]
    .flatMap((rules) => Object.keys(rules))
    .map((ruleId) => nativeToPluginRuleId.get(ruleId) ?? ruleId);
}

describe("clasificacion de reglas para oxlint", () => {
  it("typeAwareRuleNames lista exactamente las reglas que consultan el checker", () => {
    const rulesUsingChecker = readdirSync(rulesDir)
      .filter((fileName) => {
        const source = readFileSync(path.join(rulesDir, fileName), "utf8");
        return /getTypeContext\(|isParserServicesWithTypeInformation\(/.test(source);
      })
      .map((fileName) => fileName.replace(/\.ts$/, ""))
      .sort();

    expect([...typeAwareRuleNames].sort()).toEqual(rulesUsingChecker);
  });

  it("toda regla que declara requiresTypeChecking corre en ESLint o en una nativa de oxlint", () => {
    const rulesRequiringTypes = Object.entries(plugin.rules)
      .filter(([, rule]) => {
        const docs = rule.meta["docs"] as { requiresTypeChecking?: boolean } | undefined;
        return docs?.requiresTypeChecking === true;
      })
      .map(([ruleName]) => ruleName);

    const uncoveredRules = rulesRequiringTypes.filter(
      (ruleName) => !typeAwareRuleNames.has(ruleName) && !(ruleName in oxlintNativeRuleNames),
    );
    expect(uncoveredRules).toEqual([]);

    for (const ruleName of Object.keys(oxlintNativeRuleNames)) {
      expect(rulesRequiringTypes).toContain(ruleName);
    }
  });

  it("oxlint reconoce todas las nativas", () => {
    // oxlint rechaza la config con "Rule ... not found" si un nombre no
    // existe. Mas estable que leer `oxlint --rules`, que en CI sale vacio.
    const configDir = mkdtempSync(path.join(tmpdir(), "skapxd-oxlint-rules-"));
    const nativeRules = Object.fromEntries(Object.values(oxlintNativeRuleNames).map((nativeName) => [nativeName, "error"]));
    writeFileSync(path.join(configDir, ".oxlintrc.json"), JSON.stringify({ rules: nativeRules }));
    writeFileSync(path.join(configDir, "empty.ts"), "export {};\n");

    const { status, stderr, stdout } = spawnSync(process.execPath, [oxlintBin, "empty.ts"], {
      cwd: configDir,
      encoding: "utf8",
    });
    rmSync(configDir, { force: true, recursive: true });

    expect(`${stdout}${stderr}`).not.toMatch(/not found/);
    expect(status).toBe(0);
  });
});

describe.each(presetNames)("preset %s: oxlint + companion de ESLint", (presetName) => {
  it("reparten las reglas del preset de ESLint sin perder ni duplicar ninguna", () => {
    const eslintRuleIds = getEslintConfigs(presetName).flatMap(({ rules }) => Object.keys(rules));
    const oxlintRuleIds = getOxlintRuleIds(oxlintPresets[presetName]);
    const companionRuleIds = getCompanionConfigs(presetName).flatMap(({ rules }) => Object.keys(rules));

    expect(oxlintRuleIds.filter((ruleId) => companionRuleIds.includes(ruleId))).toEqual([]);
    expect(new Set([...oxlintRuleIds, ...companionRuleIds])).toEqual(new Set(eslintRuleIds));
  });

  it("el companion solo trae reglas que necesitan el checker", () => {
    for (const companionConfig of getCompanionConfigs(presetName)) {
      for (const ruleId of Object.keys(companionConfig.rules)) {
        expect(typeAwareRuleNames.has(ruleId.replace("skapxd/", ""))).toBe(true);
      }
      expect(companionConfig.name).toMatch(/\/oxlint-companion$/);
    }
  });

  it("conserva severidad y opciones de ESLint", () => {
    const eslintConfigs = getEslintConfigs(presetName);
    const preset = oxlintPresets[presetName];

    function getEslintEntry(ruleId: string, files: string[] | undefined) {
      const pluginRuleId = nativeToPluginRuleId.get(ruleId) ?? ruleId;
      const sourceConfig = [...eslintConfigs].reverse().find((eslintConfig) =>
        JSON.stringify(eslintConfig.files) === JSON.stringify(files) && pluginRuleId in eslintConfig.rules,
      );
      return sourceConfig?.rules[pluginRuleId];
    }

    for (const [ruleId, ruleEntry] of Object.entries(preset.rules)) {
      expect(ruleEntry).toEqual(getEslintEntry(ruleId, undefined));
    }
    for (const override of preset.overrides ?? []) {
      for (const [ruleId, ruleEntry] of Object.entries(override.rules)) {
        expect(ruleEntry).toEqual(getEslintEntry(ruleId, override.files));
      }
    }
  });
});

describe("forma de los presets", () => {
  it("carga el plugin por nombre de paquete y activa typeAware solo con nativas tipadas", () => {
    expect(oxlintPresets.base.jsPlugins).toEqual([{ name: "skapxd", specifier: "@skapxd/lint-agent" }]);
    expect(oxlintPresets.base.options).toBeUndefined();
    expect(oxlintPresets.backend.options).toEqual({ typeAware: true });
    expect(oxlintPresets.backend.rules["typescript/no-unsafe-member-access"]).toBe("error");
    expect(oxlintPresets.backend.rules["skapxd/no-explicit-any"]).toBe("error");
    expect(oxlintPresets.backend.rules["skapxd/await-requires-result"]).toBeUndefined();
  });

  it("traduce los bloques con files a overrides en el mismo orden", () => {
    expect(oxlintPresets.nest.overrides?.map(({ files }) => files)).toEqual([
      ["src/**/*.ts"],
      ["src/**/*.controller.ts", "src/**/*.gateway.ts"],
      ["**/*.spec.ts", "**/*.e2e-spec.ts"],
    ]);
    expect(oxlintPresets.next.rules["skapxd/no-else"]).toBe("error");
  });

  it("rechaza un bloque global despues de uno con files", () => {
    const pluginReference = plugin;
    expect(() =>
      createOxlintPreset([
        { files: ["src/**"], name: "scoped", plugins: { skapxd: pluginReference }, rules: {} },
        { name: "global", plugins: { skapxd: pluginReference }, rules: {} },
      ]),
    ).toThrow(/no tiene files/);
  });
});

describe("grupo B: reglas nativas con tipos en oxlint", () => {
  const fixtureDir = mkdtempSync(path.join(tmpdir(), "skapxd-oxlint-"));
  afterAll(() => rmSync(fixtureDir, { force: true, recursive: true }));

  it("marca el any invisible con oxlint-tsgolint", () => {
    const nativeRules = Object.fromEntries(
      Object.entries(oxlintPresets.backend.rules).filter(([ruleId]) => ruleId.startsWith("typescript/")),
    );
    writeFileSync(
      path.join(fixtureDir, ".oxlintrc.json"),
      JSON.stringify({ categories: { correctness: "off" }, options: oxlintPresets.backend.options, rules: nativeRules }),
    );
    writeFileSync(
      path.join(fixtureDir, "tsconfig.json"),
      JSON.stringify({ compilerOptions: { module: "ESNext", moduleResolution: "Bundler", strict: true, target: "ES2022" } }),
    );
    writeFileSync(
      path.join(fixtureDir, "input.ts"),
      "const data: unknown = JSON.parse(\"{}\");\nconst loose = data as any;\nexport const name = loose.user;\n",
    );

    // oxlint sale con 1 cuando hay hallazgos: se lee stdout igual.
    const { stdout } = spawnSync(process.execPath, [oxlintBin, "-f", "json", "input.ts"], {
      cwd: fixtureDir,
      encoding: "utf8",
    });
    const codes = (JSON.parse(stdout) as { diagnostics: Array<{ code: string }> }).diagnostics.map(({ code }) => code);

    expect(codes).toContain("typescript(no-unsafe-member-access)");
  });
});
