import type { TSESTree } from "@typescript-eslint/utils";
import { dirname, normalize, resolve } from "node:path";
import { anchorFileExists } from "#/utils/project/anchor-file-exists";
import { findProjectFile } from "#/utils/project/find-project-file";
import { getStrictTsconfigOptions } from "#/utils/options/get-strict-tsconfig-options";
import { getTsconfigReportFile } from "#/utils/project/get-tsconfig-report-file";
import { matchesAnyGlob } from "#/utils/matching/matches-any-glob";
import { readResolvedTsconfig } from "#/utils/project/read-resolved-tsconfig";
import type { RuleModule, RuleContext } from "#/utils/rule-authoring/rule-types";

export const requiresStrictTsconfig: RuleModule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "El tsconfig debe ser implacable: sin los flags estrictos, el compilador no puede hacer irrepresentables los estados invalidos.",
    },
    messages: {
      missingTsconfig:
        "No encontre un tsconfig.json legible en el proyecto. El sistema completo descansa en que el compilador verifique los tipos: sin tsconfig resoluble, esa premisa no se puede comprobar. Crea o ubica un tsconfig.json en la raiz del proyecto, o corrige la ejecucion (cwd/ruta del archivo) para que la regla lo resuelva.",
      missingStrictFlags:
        "El tsconfig no activa: {{missing}}. Sin `strict`, el sistema de tipos esta apagado a medias; sin `noImplicitReturns`, una rama puede salir sin valor y el compilador calla; sin `noUncheckedIndexedAccess`, acceder a un array/objeto dinamico finge que nunca devuelve undefined. Estos flags son los que convierten los estados invalidos en errores de compilacion — agregalos en compilerOptions.",
    },
    schema: [
      {
        additionalProperties: false,
        properties: {
          allowFilePatterns: {
            items: { type: "string" },
            type: "array",
          },
          anchorFilePatterns: {
            items: { type: "string" },
            type: "array",
          },
          requiredCompilerOptions: {
            items: { type: "string" },
            type: "array",
          },
        },
        type: "object",
      },
    ],
  },
  create(context: RuleContext) {
    const options = getStrictTsconfigOptions(context.options[0]);
    const filename = context.filename ?? context.getFilename();

    const isAllowedFilePattern = matchesAnyGlob(filename, options.allowFilePatterns);
    if (isAllowedFilePattern) {
      return {};
    }

    const isAnchor = matchesAnyGlob(filename, options.anchorFilePatterns);

    return {
      Program(node: TSESTree.Program) {
        const absoluteFilename = resolve(context.cwd ?? process.cwd(), filename);
        const tsconfigPath = findProjectFile(
          dirname(absoluteFilename),
          "tsconfig.json",
        );

        // Un aviso por proyecto, siempre en el mismo archivo: el ancla si
        // existe; si no, el archivo que el tsconfig elige (el primero en
        // orden alfabetico, prefiriendo src/). Sin tsconfig del que elegir,
        // cada archivo avisa. Nada depende del orden del run (#220).
        const projectRoot = tsconfigPath ? dirname(tsconfigPath) : context.cwd ?? process.cwd();
        const reportFile = tsconfigPath ? getTsconfigReportFile(tsconfigPath) : null;
        const isElectedReportFile = reportFile === null || reportFile === normalize(absoluteFilename);
        const ownsProjectReport = isAnchor ||
          (!anchorFileExists(projectRoot, options.anchorFilePatterns) && isElectedReportFile);
        if (!ownsProjectReport) {
          return;
        }

        const compilerOptions = tsconfigPath
          ? readResolvedTsconfig(tsconfigPath)
          : null;

        if (!compilerOptions) {
          context.report({ messageId: "missingTsconfig", node });

          return;
        }

        const missing = options.requiredCompilerOptions.filter(
          (flag: string) => compilerOptions[flag] !== true,
        );

        const hasMissing = missing.length > 0;
        if (hasMissing) {
          context.report({
            data: { missing: missing.map((flag: string) => `\`${flag}\``).join(", ") },
            messageId: "missingStrictFlags",
            node,
          });
        }
      },
    };
  },
};
