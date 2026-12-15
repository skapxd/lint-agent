import { expect, it } from "vitest";
import { rules } from "../../src/shared/rules";
import { createRuleTester } from "../rule-tester";

it("missingTsconfig da una accion concreta", () => {
  const message = rules["requires-strict-tsconfig"]!.meta.messages?.missingTsconfig ?? "";

  expect(message).toContain("Crea o ubica un tsconfig.json");
});

// La regla lee el tsconfig.json REAL subiendo desde el archivo linteado,
// con la API de TypeScript (soporta JSONC y resuelve `extends`).
createRuleTester().run(
  "requires-strict-tsconfig",
  rules["requires-strict-tsconfig"]!,
  {
    invalid: [
      {
        // strict solo no basta: no implica noImplicitReturns ni
        // noUncheckedIndexedAccess
        code: "export const bootstrap = 1;",
        errors: [{ messageId: "missingStrictFlags" }],
        filename: "tests/fixtures/ts-loose/src/main.ts",
        options: [{ anchorFilePatterns: ["**/src/main.ts"] }],
      },
      {
        // un proyecto SIN archivo ancla (Astro, librerias) no se queda sin
        // guardian: reporta el archivo que elige el tsconfig, el primero en
        // orden alfabetico prefiriendo src/ (no el primero del run: en oxlint
        // ese orden depende del hilo)
        code: "export const helper = 1;",
        errors: [{ messageId: "missingStrictFlags" }],
        filename: "tests/fixtures/ts-loose-anchorless/src/lib/helper.ts",
        options: [{ anchorFilePatterns: ["**/src/main.ts"] }],
      },
      {
        // tsconfig de solucion (`files: []` + references, como Vite): elige
        // entre los archivos de los proyectos referenciados
        code: "export const alpha = 1;",
        errors: [{ messageId: "missingStrictFlags" }],
        filename: "tests/fixtures/ts-solution-anchorless/src/alpha.ts",
        options: [{ anchorFilePatterns: ["**/src/main.ts"] }],
      },
    ],
    valid: [
      {
        code: "export const bootstrap = 1;",
        filename: "tests/fixtures/ts-strict/src/main.ts",
        options: [{ anchorFilePatterns: ["**/src/main.ts"] }],
      },
      // los flags heredados vía `extends` cuentan
      {
        code: "export const bootstrap = 1;",
        filename: "tests/fixtures/ts-extends/src/main.ts",
        options: [{ anchorFilePatterns: ["**/src/main.ts"] }],
      },
      // fuera del anchor la regla no corre si el proyecto SI tiene archivo
      // ancla: el reporte le pertenece a ese archivo (un reporte por proyecto)
      {
        code: "export const helper = 1;",
        filename: "tests/fixtures/ts-loose/src/utils/helper.ts",
        options: [{ anchorFilePatterns: ["**/src/main.ts"] }],
      },
      // sin ancla, los archivos que el tsconfig no elige callan aunque se
      // linteen antes que el elegido: un solo aviso por proyecto
      {
        code: "export const zeta = 1;",
        filename: "tests/fixtures/ts-loose-anchorless/src/lib/zeta.ts",
        options: [{ anchorFilePatterns: ["**/src/main.ts"] }],
      },
      // `scripts/build.ts` ordena antes que `src/`, pero se prefiere src/
      {
        code: "export const build = 1;",
        filename: "tests/fixtures/ts-loose-anchorless/scripts/build.ts",
        options: [{ anchorFilePatterns: ["**/src/main.ts"] }],
      },
      {
        code: "export const beta = 1;",
        filename: "tests/fixtures/ts-solution-anchorless/src/beta.ts",
        options: [{ anchorFilePatterns: ["**/src/main.ts"] }],
      },
      // fallback en proyecto sin ancla pero con tsconfig implacable: silencio
      {
        code: "export const helper = 1;",
        filename: "tests/fixtures/ts-strict-anchorless/src/lib/helper.ts",
        options: [{ anchorFilePatterns: ["**/src/main.ts"] }],
      },
      // los flags requeridos son configurables
      {
        code: "export const bootstrap = 1;",
        filename: "tests/fixtures/ts-loose/src/main.ts",
        options: [
          {
            anchorFilePatterns: ["**/src/main.ts"],
            requiredCompilerOptions: ["strict"],
          },
        ],
      },
    ],
  },
);
