// Mensaje unico de las reglas que no pueden decidir sin el checker: un solo
// reporte por archivo en vez de hallazgos inventados (#220).
export const missingTypeInformationMessage =
  "Esta regla necesita informacion de tipos y el linter no se la dio: sin el checker de TypeScript no puede decidir nada en este archivo, asi que no reporta hallazgos. En ESLint activa `languageOptions.parserOptions.projectService: true` (los presets backend, frontend, package, nest y los bloques tipados de next y astro ya lo traen). En oxlint no la cargues desde el plugin JS: hereda el preset `dist/oxlint/<preset>.oxlintrc.json` (corre la equivalente nativa con `options.typeAware`) y deja las reglas que usan el checker en ESLint con `configs.oxlintCompanion.<preset>`.";
