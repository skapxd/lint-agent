### `skapxd/nest-requires-swagger-plugin`

Las reglas de swagger del preset (`nest-no-swagger-in-controllers`, `nest-dto-requires-api-property`) descansan sobre una premisa: el plugin `@nestjs/swagger` activo en `nest-cli.json`, que introspecciona DTOs y tipos de retorno. Esta regla **verifica la premisa en vez de asumirla**: anclada al entrypoint (`mainFilePatterns`, default `src/main.ts`, un reporte por proyecto), sube por las carpetas hasta el `nest-cli.json` real y exige:

```jsonc
// nest-cli.json
{
  "compilerOptions": {
    "plugins": []                 // ❌ las reglas Swagger quedan sin premisa
  }
}
```

```jsonc
// nest-cli.json
{
  "compilerOptions": {
    "plugins": ["@nestjs/swagger"]   // ✅ (también acepta { "name": "..." })
  }
}
```

Sin el plugin, el swagger queda vacío — y como el preset prohíbe documentarlo a mano en los controllers, el error te lo dice en el primer lint, no en el primer deploy.

Si la regla **no encuentra un `nest-cli.json` legible**, la acción es crear o corregir el `nest-cli.json` en la raíz Nest, o ejecutar el lint desde el paquete correcto; con el archivo resuelto, ya configuras el plugin en `compilerOptions`.

**oxlint**: grupo A, corre en oxlint como plugin JS `skapxd/nest-requires-swagger-plugin` ([oxlint](../oxlint.md)).

---

[Indice de reglas](./README.md) | [README principal](../../README.md)
