import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, it, vi } from "vitest";

/**
 * Paridad ESLint ↔ oxlint (#220): re-corre los casos sin tipos de
 * tests/rules/*.test.ts dentro del RuleTester de oxlint (oxlint/plugins-dev),
 * sin reescribirlos. Mismos errores (messageId, linea, columna) que en ESLint,
 * y cualquier throw de una regla —lo que en oxlint es "Error running JS
 * plugin" y tumba el archivo entero— falla el caso. Cubre el grupo A, el
 * aviso unico de las reglas que necesitan tipos y los wrappers sin tipos.
 */
vi.mock("./rule-tester", async () => {
  const { RuleTester } = await import("oxlint/plugins-dev");
  RuleTester.describe = describe;
  RuleTester.it = it;
  RuleTester.itOnly = it.only;

  return {
    createRuleTester() {
      const ruleTester = new RuleTester({
        cwd: process.cwd(),
        eslintCompat: true,
        languageOptions: { parserOptions: { lang: "tsx" } },
      });

      return {
        run(ruleName: string, rule: unknown, testCases: unknown) {
          ruleTester.run(
            `oxlint: ${ruleName}`,
            rule as Parameters<typeof ruleTester.run>[1],
            testCases as Parameters<typeof ruleTester.run>[2],
          );
        },
      };
    },
  };
});

const rulesTestDir = path.join(import.meta.dirname, "rules");
const untypedRuleTestFiles = readdirSync(rulesTestDir)
  .filter((fileName) => fileName.endsWith(".test.ts") && !fileName.includes(".typed."))
  .sort();

for (const fileName of untypedRuleTestFiles) {
  await import(path.join(rulesTestDir, fileName));
}
