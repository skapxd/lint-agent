import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { ESLint, type Linter } from "eslint";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import plugin from "../src/index";
import { oxlintNativeRuleNames } from "../src/constants/oxlint-native-rule-names";
import type { OpinionatedConfig } from "../src/shared/configs";

/**
 * Paridad de punta a punta (#220): el preset publicado en
 * dist/oxlint/<preset>.oxlintrc.json mas configs.oxlintCompanion.<preset>
 * deben reportar exactamente lo mismo (regla, archivo, linea) que el preset
 * completo de ESLint sobre un proyecto con violaciones de los tres grupos.
 * Lee el dist: `pnpm build` antes (CI y el ritual ya lo hacen).
 */
const require = createRequire(import.meta.url);
const repoRoot = path.join(import.meta.dirname, "..");
const distOxlintDir = path.join(repoRoot, "dist", "oxlint");
const oxlintBin = path.join(path.dirname(require.resolve("oxlint/package.json")), "bin", "oxlint");
const presetNames = ["astro", "backend", "base", "frontend", "nest", "next", "package"] as const;
type PresetName = (typeof presetNames)[number];

const nativeToPluginRuleId = new Map(
  Object.entries(oxlintNativeRuleNames).map(([ruleName, nativeName]) => [nativeName, `skapxd/${ruleName}`]),
);

// Una violacion o mas por grupo: A (AST), B (nativas con tipos), C (checker).
// `src/index.ts` es el archivo ancla de requires-strict-tsconfig: sin ancla la
// regla reporta en "el primer archivo del run", que en oxlint depende del hilo
// (ver docs/oxlint.md).
const fixtureFiles: Record<string, string> = {
  "src/index.ts": "export { loadUserName } from \"./user-service\";",
  "src/user-service.ts": [
    "declare const payload: any;",
    "export async function loadUserName(url: string, retries: number) {",
    "  const response = await fetch(url);",
    "  const name = payload.user.name;",
    "  if (retries > 3) {",
    "    if (name) { return name; }",
    "  } else {",
    "    return response.status;",
    "  }",
    "  return fetch(url).then((result) => result.status);",
    "}",
  ].join("\n"),
  "src/app/api/route.ts": [
    "declare const body: any;",
    "export async function POST() {",
    "  const answer = await fetch(body.url);",
    "  return answer.status * 42;",
    "}",
  ].join("\n"),
  "src/components/user-card.tsx": [
    "export function UserCard(props: { name: string; visible: boolean }) {",
    "  function formatName() { return props.name.toUpperCase(); }",
    "  return props.visible ? <span>{formatName()}</span> : null;",
    "}",
  ].join("\n"),
};

type Finding = string;

function countFindings(findings: Finding[]) {
  const counts = new Map<Finding, number>();
  for (const finding of findings) {
    counts.set(finding, (counts.get(finding) ?? 0) + 1);
  }
  return Object.fromEntries([...counts].sort(([left], [right]) => left.localeCompare(right)));
}

function asConfigList(config: OpinionatedConfig | OpinionatedConfig[]): OpinionatedConfig[] {
  return Array.isArray(config) ? config : [config];
}

describe("paridad de punta a punta: oxlint + companion vs ESLint", () => {
  const fixtureDir = mkdtempSync(path.join(tmpdir(), "skapxd-oxlint-parity-"));

  beforeAll(() => {
    for (const [relativePath, source] of Object.entries(fixtureFiles)) {
      mkdirSync(path.dirname(path.join(fixtureDir, relativePath)), { recursive: true });
      writeFileSync(path.join(fixtureDir, relativePath), `${source}\n`);
    }
    writeFileSync(
      path.join(fixtureDir, "tsconfig.json"),
      JSON.stringify({
        compilerOptions: { jsx: "preserve", module: "ESNext", moduleResolution: "Bundler", strict: true, target: "ES2022", types: [] },
        include: ["src"],
      }),
    );
  });
  afterAll(() => rmSync(fixtureDir, { force: true, recursive: true }));

  async function lintWithEslint(configs: OpinionatedConfig[]) {
    const eslint = new ESLint({
      cwd: fixtureDir,
      overrideConfig: [
        { files: ["**/*.{ts,tsx}"] },
        ...configs,
        { languageOptions: { parserOptions: { tsconfigRootDir: fixtureDir } } },
      ] as Linter.Config[],
      overrideConfigFile: true,
    });
    const results = await eslint.lintFiles(["src"]);

    return results.flatMap(({ filePath, messages }) =>
      messages.map(({ line, ruleId }) => `${ruleId ?? "fatal"} ${path.relative(fixtureDir, filePath)}:${line}`),
    );
  }

  function lintWithOxlint(presetName: PresetName) {
    const presetPath = path.join(distOxlintDir, `${presetName}.oxlintrc.json`);
    const preset = JSON.parse(readFileSync(presetPath, "utf8")) as { jsPlugins: Array<{ name: string; specifier: string }> };
    // El specifier publicado es el nombre del paquete; aqui el paquete es este
    // repo, asi que se apunta al dist directamente.
    preset.jsPlugins = preset.jsPlugins.map((jsPlugin) => ({ ...jsPlugin, specifier: path.join(repoRoot, "dist", "index.mjs") }));
    writeFileSync(path.join(fixtureDir, ".oxlintrc.json"), JSON.stringify({ ...preset, categories: { correctness: "off" } }));

    const { status, stderr, stdout } = spawnSync(process.execPath, [oxlintBin, "-f", "json", "src"], {
      cwd: fixtureDir,
      encoding: "utf8",
    });
    expect(stderr, `oxlint salio con ${status}`).toBe("");
    const { diagnostics } = JSON.parse(stdout) as {
      diagnostics: Array<{ code: string; filename: string; labels: Array<{ span: { line: number } }>; message: string }>;
    };

    return diagnostics.map(({ code, filename, labels, message }) => {
      const match = /^([\w-]+)\(([\w-]+)\)$/.exec(code);
      const ruleId = match ? `${match[1]}/${match[2]}` : `oxlint: ${message}`;
      return `${nativeToPluginRuleId.get(ruleId) ?? ruleId} ${filename}:${labels[0]?.span.line ?? 0}`;
    });
  }

  it("el dist trae un preset por preset de ESLint", () => {
    for (const presetName of presetNames) {
      expect(existsSync(path.join(distOxlintDir, `${presetName}.oxlintrc.json`)), `falta dist/oxlint/${presetName}.oxlintrc.json: corre pnpm build`).toBe(true);
    }
  });

  it.each(presetNames)("preset %s", async (presetName) => {
    const oxlintFindings = lintWithOxlint(presetName);
    const companionFindings = await lintWithEslint(asConfigList(plugin.configs.oxlintCompanion[presetName]));
    const eslintFindings = await lintWithEslint(asConfigList(plugin.configs[presetName]));

    const oxlintRuleIds = new Set(oxlintFindings.map((finding) => finding.split(" ")[0]));
    const duplicatedRuleIds = companionFindings
      .map((finding) => finding.split(" ")[0])
      .filter((ruleId) => oxlintRuleIds.has(ruleId));

    expect(duplicatedRuleIds).toEqual([]);
    expect(countFindings([...oxlintFindings, ...companionFindings])).toEqual(countFindings(eslintFindings));
  }, 120_000);
});
