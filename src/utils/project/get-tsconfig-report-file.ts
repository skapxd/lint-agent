import { dirname, join, normalize, sep } from "node:path";
import ts from "typescript";
import { parseResolvedTsconfig } from "./parse-resolved-tsconfig";

// Cache por tsconfig: sin ella, cada archivo linteado volveria a recorrer el
// proyecto para listar los archivos del tsconfig.
const reportFileByTsconfig = new Map<string, string | null>();

// En un proyecto sin archivo ancla, el aviso de requires-strict-tsconfig le
// pertenece a un archivo elegido del propio tsconfig: el primero en orden
// alfabetico, prefiriendo los de `src/` y saltando las declaraciones `.d.ts`.
// Determinista: no depende del orden en que el linter recorre los archivos
// ni de cuantos hilos usa (oxlint reparte los archivos entre varios). Un
// tsconfig de solucion (`"files": []` + `references`, como en Vite) no lista
// archivos: se elige entre los de los proyectos que referencia.
export function getTsconfigReportFile(tsconfigPath: string) {
  const cachedReportFile = reportFileByTsconfig.get(tsconfigPath);
  if (cachedReportFile !== undefined) {
    return cachedReportFile;
  }

  const sourceRoot = `${join(dirname(tsconfigPath), "src")}${sep}`;
  const parsedTsconfig = parseResolvedTsconfig(tsconfigPath);
  const referencedFileNames = (parsedTsconfig?.projectReferences ?? []).flatMap(
    (reference) => parseResolvedTsconfig(ts.resolveProjectReferencePath(reference))?.fileNames ?? [],
  );
  const sourceFiles = [...(parsedTsconfig?.fileNames ?? []), ...referencedFileNames]
    .map((fileName) => normalize(fileName))
    .filter((fileName) => !/\.d\.[cm]?ts$/.test(fileName))
    .sort();
  const reportFile =
    sourceFiles.find((fileName) => fileName.startsWith(sourceRoot)) ??
    sourceFiles[0] ??
    null;

  reportFileByTsconfig.set(tsconfigPath, reportFile);

  return reportFile;
}
