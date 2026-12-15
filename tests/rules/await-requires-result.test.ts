import { rules } from "../../src/shared/rules";
import { createRuleTester } from "../rule-tester";

// Sin informacion de tipos la regla no puede distinguir un await sobre
// Promise<Result> de uno crudo: un solo aviso por archivo, nunca un hallazgo
// por await (#220). El comportamiento con tipos vive en el .typed.test.ts.
createRuleTester().run(
  "await-requires-result",
  rules["await-requires-result"]!,
  {
    invalid: [
      {
        code: "async function f() { await g(); await h(); }",
        errors: [{ line: 1, column: 22, messageId: "missingTypeInformation" }],
      },
      {
        code: "async function f() { await trySafe(() => g()); }",
        errors: [{ messageId: "missingTypeInformation" }],
      },
    ],
    valid: [
      "async function f() { return g(); }",
      {
        code: "async function f() { await g(); }",
        filename: "src/main.ts",
        options: [{ allowFilePatterns: ["src/main.ts"] }],
      },
    ],
  },
);
