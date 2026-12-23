// Vigila que los módulos no se importen en círculo. Un ciclo solo falla según qué archivo se
// cargue primero, así que puede pasar inadvertido hasta que alguien reordena un import.
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import ts from "typescript";
import { beforeEach, describe, expect, it, vi } from "vitest";

const root = resolve("src");
const { options } = ts.parseJsonConfigFileContent(
  ts.readConfigFile("tsconfig.json", ts.sys.readFile).config,
  ts.sys,
  ".",
);
const toName = (file: string) => relative(root, file).replaceAll("\\", "/");

/**
 * A quién carga un archivo al ejecutarse. TypeScript lo compila primero, con lo que desaparecen
 * los imports de tipos, y resuelve cada dirección. `import()` no cuenta: se carga más tarde.
 */
function loads(file: string): string[] {
  const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), {
    fileName: file,
    compilerOptions: options,
  });
  return ts
    .createSourceFile(`${file}.js`, outputText, ts.ScriptTarget.ESNext)
    .statements.flatMap((node) => {
      const target =
        ts.isImportDeclaration(node) || ts.isExportDeclaration(node)
          ? node.moduleSpecifier
          : undefined;
      if (!target || !ts.isStringLiteral(target)) return [];
      const found = ts.resolveModuleName(target.text, file, options, ts.sys).resolvedModule;
      return found && !found.isExternalLibraryImport ? [toName(found.resolvedFileName)] : [];
    });
}

type Graph = Record<string, string[]>;

/** El primer círculo que encuentra, de principio a fin. Vacío si no hay ninguno. */
function findCycle(graph: Graph): string[] {
  const done = new Set<string>();
  const visit = (name: string, path: string[]): string[] => {
    if (path.includes(name)) return [...path.slice(path.indexOf(name)), name];
    if (done.has(name)) return [];
    for (const next of graph[name] ?? []) {
      const cycle = visit(next, [...path, name]);
      if (cycle.length > 0) return cycle;
    }
    done.add(name);
    return [];
  };
  for (const name of Object.keys(graph)) {
    const cycle = visit(name, []);
    if (cycle.length > 0) return cycle;
  }
  return [];
}

describe("imports en círculo", () => {
  const graph: Graph = Object.fromEntries(
    readdirSync(root, { recursive: true, encoding: "utf8" })
      .map((name) => join(root, name))
      .filter((file) => /\.tsx?$/.test(file) && !toName(file).startsWith("test/"))
      .map((file) => [toName(file), loads(file)]),
  );

  it("reconoce un círculo, y lee los imports de verdad", () => {
    expect(findCycle({ a: ["b"], b: ["c"], c: ["b"] })).toEqual(["b", "c", "b"]);
    expect(findCycle({ a: ["b", "c"], b: ["c"], c: [] })).toEqual([]);
    expect(graph["lib/city-content.ts"]).toContain("lib/traffic.ts");
    // Solo usa su tipo: al ejecutarse no lo carga.
    expect(graph["lib/traffic.ts"]).not.toContain("lib/city-content.ts");
  });

  it("no hay ninguno en la aplicación", () => {
    expect(findCycle(graph).join(" → ")).toBe("");
  });
});

describe("cada módulo se puede cargar el primero", () => {
  const modules = import.meta.glob([
    "../lib/*.ts",
    // Fallaba al cargarse antes que el resto.
    "../components/nexociudad/works-detail.tsx",
  ]);

  beforeEach(() => {
    vi.resetModules();
  });

  it.each(Object.entries(modules))("%s", async (_name, load) => {
    await expect(load()).resolves.toBeDefined();
  });
});
