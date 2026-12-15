// Wrappers de typescript-eslint que exigen tipos, con su regla nativa en
// oxlint (que recibe tipos de oxlint-tsgolint). El preset de oxlint activa la
// nativa con las mismas opciones; se pierde el mensaje propio, que es el costo
// de la velocidad. Los wrappers que no exigen tipos (no-explicit-any,
// no-magic-numbers...) siguen como plugin JS y conservan su mensaje.
export const oxlintNativeRuleNames: Readonly<Record<string, string>> = {
  "no-floating-promises": "typescript/no-floating-promises",
  "no-impossible-branch": "typescript/no-unnecessary-condition",
  "no-unsafe-argument": "typescript/no-unsafe-argument",
  "no-unsafe-assignment": "typescript/no-unsafe-assignment",
  "no-unsafe-call": "typescript/no-unsafe-call",
  "no-unsafe-member-access": "typescript/no-unsafe-member-access",
  "no-unsafe-return": "typescript/no-unsafe-return",
  "no-unverified-cast": "typescript/no-unsafe-type-assertion",
};
