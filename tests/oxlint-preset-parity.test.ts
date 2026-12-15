import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { ESLint, type Linter } from "eslint";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import plugin from "../src/index";
import { oxlintNativeRuleNames } from "../src/constants/oxlint-native-rule-names";
import { oxlintPresets } from "../src/oxlint";
import type { OpinionatedConfig } from "../src/shared/configs";

/**
 * Paridad de punta a punta (#220): el preset de oxlint (los mismos objetos
 * que el build escribe en dist/oxlint/<preset>.oxlintrc.json) mas
 * configs.oxlintCompanion.<preset> deben reportar exactamente lo mismo
 * (regla, archivo, linea) que el preset completo de ESLint sobre un proyecto
 * con violaciones de los tres grupos.
 *
 * oxlint carga el plugin desde un bundle propio en node_modules/.cache, no
 * desde dist/: tests/cli.test.ts reconstruye dist/ (con clean) en paralelo.
 */
const require = createRequire(import.meta.url);
const repoRoot = path.join(import.meta.dirname, "..");
const pluginBundleDir = path.join(repoRoot, "node_modules", ".cache", `oxlint-parity-${process.pid}`);
const tsupBin = path.join(path.dirname(require.resolve("tsup/package.json")), "dist", "cli-default.js");
const oxlintBin = path.join(path.dirname(require.resolve("oxlint/package.json")), "bin", "oxlint");
const presetNames = ["astro", "backend", "base", "frontend", "nest", "next", "package"] as const;
type PresetName = (typeof presetNames)[number];

const nativeToPluginRuleId = new Map(
  Object.entries(oxlintNativeRuleNames).map(([ruleName, nativeName]) => [nativeName, `skapxd/${ruleName}`]),
);

// Una violacion o mas por grupo: A (AST), B (nativas con tipos), C (checker).
// Sin archivo ancla a proposito: requires-strict-tsconfig debe avisar en el
// mismo archivo en los dos linters aunque oxlint reparta los archivos entre
// hilos (el que elige el tsconfig: src/app/api/route.ts).
const fixtureFiles: Record<string, string> = {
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
    // Sin --no-config correria el onSuccess del build y escribiria en dist/.
    const build = spawnSync(
      process.execPath,
      [tsupBin, "src/index.ts", "--no-config", "--format", "esm", "--out-dir", pluginBundleDir, "--target", "es2022", "--tsconfig", "tsconfig.build.json", "--define.__PKG_VERSION__", "\"0.0.0-oxlint-parity\""],
      { cwd: repoRoot, encoding: "utf8" },
    );
    expect(build.status, build.stderr).toBe(0);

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
  afterAll(() => {
    rmSync(fixtureDir, { force: true, recursive: true });
    rmSync(pluginBundleDir, { force: true, recursive: true });
  });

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
    const preset = oxlintPresets[presetName];
    // El specifier publicado es el nombre del paquete; aqui se apunta al
    // bundle propio del test.
    const jsPlugins = preset.jsPlugins.map((jsPlugin) => ({ ...jsPlugin, specifier: path.join(pluginBundleDir, "index.mjs") }));
    writeFileSync(path.join(fixtureDir, ".oxlintrc.json"), JSON.stringify({ ...preset, categories: { correctness: "off" }, jsPlugins }));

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
