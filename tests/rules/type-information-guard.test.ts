import { rules } from "../../src/shared/rules";
import { createRuleTester } from "../rule-tester";

// Wrappers de typescript-eslint que exigen tipos: sin checker reportan una
// vez por archivo en vez de lanzar desde getParserServices (#220). Este
// archivo tambien corre dentro de oxlint via tests/oxlint-parity.test.ts.
const typedWrapperNames = [
  "no-floating-promises",
  "no-impossible-branch",
  "no-unsafe-argument",
  "no-unsafe-assignment",
  "no-unsafe-call",
  "no-unsafe-member-access",
  "no-unsafe-return",
  "no-unverified-cast",
] as const satisfies ReadonlyArray<keyof typeof rules>;

for (const ruleName of typedWrapperNames) {
  createRuleTester().run(ruleName, rules[ruleName], {
    invalid: [
      {
        code: "declare const data: any;\nexport const name = data.user.name;\nexport const other = data.other;",
        errors: [{ line: 1, messageId: "missingTypeInformation" }],
      },
    ],
    valid: [],
  });
}
