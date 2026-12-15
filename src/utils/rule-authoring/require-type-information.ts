import { getTypeContext } from "#/utils/type-aware/get-type-context";
import type { RuleModule } from "./rule-types";

export const missingTypeInformationMessageId = "missingTypeInformation";

// Envuelve el `create` de una regla que exige tipos: sin checker (ESLint sin
// projectService, u oxlint, que no les pasa tipos a los plugins JS) reporta
// una sola vez por archivo en vez de lanzar desde getParserServices — oxlint
// trata ese throw como "Error running JS plugin" y deja de revisar el archivo
// entero.
export function requireTypeInformation(
  create: RuleModule["create"],
): RuleModule["create"] {
  return (context) => {
    const hasTypeInformation = getTypeContext(context) !== null;
    if (hasTypeInformation) {
      return create(context);
    }

    return {
      Program(node) {
        context.report({ messageId: missingTypeInformationMessageId, node });
      },
    };
  };
}
