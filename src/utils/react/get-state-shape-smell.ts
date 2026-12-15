import type { TSESTree } from "@typescript-eslint/utils";
import { matchesAnyPattern } from "#/utils/matching/matches-any-pattern";
import { memberIsBoolean } from "#/utils/ast/member-is-boolean";

// Analiza los miembros de un tipo, interface o CLASE buscando la forma
// enferma: un flag boolean de "en proceso" conviviendo con un campo de error
// como miembros independientes. Devuelve { flag, error } o null. Aplica
// igual en front (estado de UI) y en back (clases de jobs, schemas que
// PERSISTEN la inconsistencia).
type StateShapeOptions = {
  errorPatterns: readonly string[];
  loadingPatterns: readonly string[];
};

export function getStateShapeSmell(
  members: readonly TSESTree.Node[],
  options: StateShapeOptions,
) {
  let flag: string | null = null;
  let error: string | null = null;

  for (const member of members) {
    const isShapeMember =
      member.type === "TSPropertySignature" || member.type === "PropertyDefinition";
    if (!isShapeMember) {
      continue;
    }

    const key = member.key;
    const hasIdentifierKey = key.type === "Identifier";
    if (!hasIdentifierKey) {
      continue;
    }

    const name = key.name;
    const typeAnnotation = member.typeAnnotation;
    // Un callback no es estado: `onError` en unas props es un handler
    // legítimo, no un campo de error conviviendo con el flag.
    const isCallback =
      /^on[A-Z]/.test(name) ||
      // `?.`: oxlint representa la anotacion ausente con `null`.
      typeAnnotation?.typeAnnotation.type === "TSFunctionType";

    if (isCallback) {
      continue;
    }

    // Los patrones se comparan en minúsculas: isLoading, IsLoading y
    // is_loading son la misma enfermedad. El TIPO del campo de error no
    // importa (Error, string, code numérico, boolean): la enfermedad es la
    // coexistencia, no el tipo.
    const comparableName = name.toLowerCase();

    const isLoadingFlag = memberIsBoolean(member) &&
      matchesAnyPattern(comparableName, options.loadingPatterns);
    if (
      isLoadingFlag
    ) {
      flag = name;
      continue;
    }

    const matchesAllowedPattern = matchesAnyPattern(comparableName, options.errorPatterns);
    if (matchesAllowedPattern) {
      error = name;
    }
  }

  return flag && error ? { error, flag } : null;
}
