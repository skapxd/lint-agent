import { parseResolvedTsconfig } from "./parse-resolved-tsconfig";

// Las compilerOptions ya resueltas (JSONC y cadena de `extends` incluidas).
export function readResolvedTsconfig(tsconfigPath: string) {
  return parseResolvedTsconfig(tsconfigPath)?.options ?? null;
}
