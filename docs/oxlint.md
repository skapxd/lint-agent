# Lint Agent con oxlint

[README principal](../README.md)

Un proyecto que ya usa oxlint adopta Lint Agent con dos piezas: un preset de oxlint que corre todo lo que no necesita el checker de TypeScript, y una configuración complementaria de ESLint con lo que sí lo necesita. Juntas reparten las reglas del preset de ESLint equivalente sin repetir ninguna.

## Instalación

```bash
pnpm add -D @skapxd/lint-agent oxlint oxlint-tsgolint eslint typescript typescript-eslint
```

`oxlint-tsgolint` hace falta en los presets con reglas de tipos nativas (`backend`, `frontend`, `package`, `nest`, `next`, `astro`): el preset trae `options.typeAware: true`.

## Configuración

`.oxlintrc.json`:

```json
{
  "extends": ["./node_modules/@skapxd/lint-agent/dist/oxlint/backend.oxlintrc.json"]
}
```

`eslint.config.ts`:

```ts
import skapxd from "@skapxd/lint-agent";

export default [skapxd.configs.oxlintCompanion.backend];
```

Para `astro`, `next` y `nest` el complemento es una lista: `...skapxd.configs.oxlintCompanion.nest`.

```bash
oxlint && eslint .
```

Presets disponibles, con el mismo nombre en los dos lados: `base`, `backend`, `frontend`, `package`, `nest`, `next` y `astro`. Severidad, opciones y bloques por `files` son los del preset de ESLint del mismo nombre.

### Desde código: `oxlint.config.ts`

Para ajustar el preset (apagar una regla, cambiar sus opciones, sumar las tuyas), `@skapxd/lint-agent/oxlint` exporta los mismos presets como objetos en `oxlintPresets`:

```ts
import { defineConfig } from "oxlint";
import { oxlintPresets } from "@skapxd/lint-agent/oxlint";

const preset = oxlintPresets.backend;

export default defineConfig({
  ...preset,
  rules: { ...preset.rules, "skapxd/no-else": "off" },
});
```

oxlint detecta `oxlint.config.ts` sin `-c` y necesita Node 22.18 o superior para ejecutar TypeScript. Las reglas ajustadas por `files` viven en `preset.overrides`.

## Qué corre dónde

| Grupo | Dónde corre | Reglas |
| --- | --- | --- |
| A | oxlint, como plugin JS `skapxd/*` | Las que solo miran el AST, el filesystem o el `tsconfig`, y los wrappers de typescript-eslint que no usan tipos (`no-explicit-any`, `no-non-null-assertion`, `no-silenced-compiler`, `prefer-type-over-interface`, `no-magic-numbers`). |
| B | oxlint, como regla nativa con tipos | `no-floating-promises` → `typescript/no-floating-promises`, `no-unsafe-*` → `typescript/no-unsafe-*`, `no-unverified-cast` → `typescript/no-unsafe-type-assertion`, `no-impossible-branch` → `typescript/no-unnecessary-condition`. |
| C | ESLint, en `configs.oxlintCompanion` | Las que consultan el checker: `await-requires-result`, `async-functions-return-result`, `result-error-requires-*`, `no-rethrow-result-error`, `trysafe-only-at-boundary`, `no-anonymous-condition`, `no-promise-chain`, `prefer-abort-signal`, `prefer-schema-validation` y las de Nest que leen tipos. |

Cada ficha de [docs/reglas/](./reglas/README.md) dice en qué grupo está su regla.

## Qué cambia respecto a ESLint

- Las reglas del grupo B reportan con el mensaje de oxlint, no con el de Lint Agent: el hallazgo es el mismo, pero el texto no enseña el fix con `unknown`, `trySafe` ni schemas. La ficha de cada regla conserva esa guía.
- Una regla del grupo B cargada desde el plugin JS en oxlint, o en ESLint sin `parserOptions.projectService`, reporta un único `missingTypeInformation` por archivo en lugar de hallazgos: sin tipos no puede decidir. `await-requires-result` hace lo mismo en el primer `await` del archivo.

---

[Indice de reglas](./reglas/README.md) | [README principal](../README.md)
