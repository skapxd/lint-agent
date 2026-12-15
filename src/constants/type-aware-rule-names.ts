// Reglas que consultan el checker de TypeScript (getTypeContext o
// parserServices.program). oxlint no les pasa tipos a los plugins JS, asi que
// en la compatibilidad con oxlint (#220) se quedan en ESLint: el preset de
// oxlint las omite y `configs.oxlintCompanion` las conserva con las mismas
// languageOptions de su preset. tests/oxlint-presets.test.ts verifica que la
// lista coincide con las reglas que importan esas utilidades.
export const typeAwareRuleNames: ReadonlySet<string> = new Set([
  "async-functions-return-result",
  "await-requires-result",
  "nest-controller-delegates-to-use-case",
  "nest-controller-injects-use-case",
  "nest-controller-input-dtos",
  "nest-controller-returns-dto",
  "nest-dto-no-class-decorator",
  "nest-no-direct-instantiation",
  "nest-no-result-response",
  "nest-use-case-no-result-response",
  "no-anonymous-condition",
  "no-promise-chain",
  "no-rethrow-result-error",
  "prefer-abort-signal",
  "prefer-schema-validation",
  "result-error-requires-cause",
  "result-error-requires-handling",
  "result-error-requires-modeling",
  "trysafe-only-at-boundary",
]);
