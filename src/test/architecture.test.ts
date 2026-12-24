// Vigila que los módulos no se importen en círculo. Un ciclo solo falla según qué archivo se
// cargue primero, así que puede pasar inadvertido hasta que alguien reordena un import.
// También vigila que la web pública no arrastre el código del panel.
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

/** Todos los archivos de la aplicación, con lo que carga cada uno. */
const readGraph = (): Graph =>
  Object.fromEntries(
    readdirSync(root, { recursive: true, encoding: "utf8" })
      .map((name) => join(root, name))
      .filter((file) => /\.tsx?$/.test(file) && !toName(file).startsWith("test/"))
      .map((file) => [toName(file), loads(file)]),
  );

describe("imports en círculo", () => {
  const graph = readGraph();

  it("reconoce un círculo, y lee los imports de verdad", () => {
    expect(findCycle({ a: ["b"], b: ["c"], c: ["b"] })).toEqual(["b", "c", "b"]);
    expect(findCycle({ a: ["b", "c"], b: ["c"], c: [] })).toEqual([]);
    expect(graph["lib/city/service.ts"]).toContain("lib/traffic.ts");
    // Un archivo que solo reexporta también cuenta.
    expect(graph["lib/city-content.ts"]).toContain("lib/city/queries.ts");
    // Solo usa su tipo: al ejecutarse no lo carga.
    expect(graph["lib/traffic.ts"]).not.toContain("lib/city-content.ts");
  });

  it("no hay ninguno en la aplicación", () => {
    expect(findCycle(graph).join(" → ")).toBe("");
  });
});

/**
 * Lo que una ruta carga aunque nadie la abra. El compilador aparta `component`, `errorComponent` y
 * `notFoundComponent`; todo lo demás viaja en el archivo que descarga cualquier visitante.
 */
function startupImports(file: string): string[] {
  const apart = ["component", "errorComponent", "notFoundComponent"];
  const source = ts.createSourceFile(
    file,
    readFileSync(file, "utf8"),
    ts.ScriptTarget.ESNext,
    true,
  );
  const imported = new Map<string, string>();
  const local = new Map<string, ts.Node>();
  const pending: ts.Node[] = [];
  const used = new Set<string>();
  for (const node of source.statements) {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const names = node.importClause?.namedBindings;
      if (!names || !ts.isNamedImports(names) || node.importClause?.isTypeOnly) continue;
      for (const name of names.elements) imported.set(name.name.text, node.moduleSpecifier.text);
    } else if (ts.isFunctionDeclaration(node) && node.name) {
      local.set(node.name.text, node);
    } else if (ts.isVariableStatement(node)) {
      for (const item of node.declarationList.declarations) {
        if (item.name.getText() === "Route") pending.push(item);
        else local.set(item.name.getText(), item);
      }
    }
  }
  const read = (node: ts.Node) => {
    if (ts.isPropertyAssignment(node) && apart.includes(node.name.getText())) return;
    // De `a.b` solo cuenta `a`.
    if (ts.isPropertyAccessExpression(node)) return read(node.expression);
    if (ts.isIdentifier(node) && !used.has(node.text)) {
      used.add(node.text);
      const declared = local.get(node.text);
      if (declared) pending.push(declared);
    }
    ts.forEachChild(node, read);
  };
  while (pending.length > 0) read(pending.pop()!);
  return [...used].flatMap((name) => {
    const from = imported.get(name);
    const found = from && ts.resolveModuleName(from, file, options, ts.sys).resolvedModule;
    return found && !found.isExternalLibraryImport ? [toName(found.resolvedFileName)] : [];
  });
}

describe("la web pública no descarga el panel", () => {
  const graph = readGraph();
  const reach = (start: string[]) => {
    const seen = new Set<string>();
    const pending = [...start];
    while (pending.length > 0) {
      const name = pending.pop()!;
      if (seen.has(name)) continue;
      seen.add(name);
      pending.push(...(graph[name] ?? []));
    }
    return seen;
  };
  const heavy = [
    "lib/supabase.ts",
    "lib/panel/session.ts",
    "lib/panel/content.ts",
    ...Object.keys(graph).filter((name) => name.startsWith("lib/panel/editorial/")),
  ];
  const routes = readdirSync(join(root, "routes")).map((name) => `routes/${name}`);

  it("reconoce lo que una pantalla del panel sí necesita", () => {
    expect(heavy.length).toBeGreaterThan(15);
    expect(reach(["routes/panel.obras.$id.tsx"])).toContain("lib/supabase.ts");
    expect(startupImports(join(root, "routes/panel.obras.index.tsx"))).toEqual([
      "lib/panel/filters.ts",
    ]);
  });

  it.each(routes)("%s", (route) => {
    const loaded = reach(startupImports(join(root, route)));
    expect(heavy.filter((name) => loaded.has(name))).toEqual([]);
  });

  it("ni a través de los componentes y datos públicos", () => {
    const publicFiles = Object.keys(graph).filter(
      (name) =>
        /^(components\/nexociudad\/|domains\/|lib\/(city\/)?[^/]+$)/.test(name) &&
        name !== "lib/supabase.ts",
    );
    expect(publicFiles.length).toBeGreaterThan(60);
    expect(heavy.filter((name) => reach(publicFiles).has(name))).toEqual([]);
  });
});

describe("los dominios", () => {
  const graph = readGraph();
  const domains = Object.keys(graph).filter((name) => name.startsWith("domains/"));

  it("no dependen de pantallas, rutas ni panel", () => {
    expect(domains).toContain("domains/works/rules.ts");
    const wrong = domains.flatMap((name) =>
      graph[name]!.filter((to) => /^(components|routes|hooks|lib\/panel)\//.test(to)),
    );
    expect(wrong).toEqual([]);
  });

  it("no pasan por el archivo antiguo que los reexporta", () => {
    expect(domains.filter((name) => graph[name]!.includes("lib/works.ts"))).toEqual([]);
  });
});

describe("cada módulo se puede cargar el primero", () => {
  const modules = import.meta.glob([
    "../lib/*.ts",
    "../lib/city/*.ts",
    "../lib/panel/editorial/*.ts",
    "../domains/**/*.ts",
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
