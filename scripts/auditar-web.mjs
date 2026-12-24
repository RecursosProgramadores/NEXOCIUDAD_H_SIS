// Revisa una web en marcha: sitemap, robots, estados, metadatos, JSON-LD, encabezados y enlaces.
// Uso: node scripts/auditar-web.mjs [http://127.0.0.1:8090]
const base = (process.argv[2] ?? "http://127.0.0.1:8090").replace(/\/+$/, "");
const OFFICIAL = "https://nexociudad.com";
const problems = new Map();
const fail = (what, where) => problems.set(what, [...(problems.get(what) ?? []), where]);
const local = (url) => url.replace(OFFICIAL, "") || "/";

const decode = (text) =>
  text
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
const attribute = (tag, name) => {
  const found = tag.match(new RegExp(`\\b${name}="([^"]*)"`, "i"));
  return found ? decode(found[1]) : undefined;
};
const get = (path) =>
  fetch(base + path, { redirect: "manual", signal: AbortSignal.timeout(30_000) });

async function each(list, work, size = 8) {
  const queue = [...list];
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (queue.length) await work(queue.shift());
    }),
  );
}

const robots = await (await get("/robots.txt")).text();
if (!robots.includes(`Sitemap: ${OFFICIAL}/sitemap.xml`)) fail("robots sin sitemap", "/robots.txt");
if (!/^Disallow: \/panel$/m.test(robots)) fail("robots no excluye el panel", "/robots.txt");
if ((await get("/no-existe-esta-pagina")).status !== 404) fail("404 mal servido", "/no-existe");
if ((await get("/llms.txt")).status !== 200) fail("falta", "/llms.txt");

const map = await get("/sitemap.xml");
const xml = await map.text();
if (map.status !== 200 || !map.headers.get("content-type")?.includes("xml"))
  fail("sitemap no disponible", String(map.status));
const pages = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => decode(match[1]));
if (new Set(pages).size !== pages.length) fail("sitemap con direcciones repetidas", "");
if (pages.some((url) => !url.startsWith(OFFICIAL))) fail("sitemap con otro dominio", "");

const titles = new Map();
const types = new Map();
const links = new Set();
await each(pages, async (url) => {
  const path = local(url);
  const response = await get(path);
  if (response.status !== 200) return fail(`estado ${response.status}`, path);
  const html = await response.text();
  const head = html.slice(0, html.indexOf("</head>"));
  const metas = [...head.matchAll(/<meta\b[^>]*>/gi)].map(([tag]) => tag);
  const meta = (name) =>
    metas
      .filter((tag) => (attribute(tag, "name") ?? attribute(tag, "property")) === name)
      .map((tag) => attribute(tag, "content"));

  const title = decode(head.match(/<title[^>]*>(.*?)<\/title>/s)?.[1] ?? "");
  if (!title) fail("sin título", path);
  titles.set(title, [...(titles.get(title) ?? []), path]);
  for (const name of ["description", "og:title", "og:description", "og:image", "og:url"])
    if (meta(name).length !== 1 || !meta(name)[0]) fail(`${name}: debe haber una`, path);
  if (!meta("og:image")[0]?.startsWith("https://")) fail("og:image no absoluta", path);
  if (meta("twitter:card").length !== 1) fail("twitter:card: debe haber una", path);
  if (meta("robots").some((value) => value.includes("noindex"))) fail("noindex en sitemap", path);

  const canonical = [...head.matchAll(/<link\b[^>]*rel="canonical"[^>]*>/gi)];
  if (canonical.length !== 1 || attribute(canonical[0][0], "href") !== url)
    fail("canónica distinta del sitemap", path);
  if (!/<html[^>]*lang="es-PE"/.test(html)) fail("idioma", path);

  const levels = [...html.matchAll(/<h([1-6])\b/g)].map((match) => Number(match[1]));
  if (levels.filter((level) => level === 1).length !== 1) fail("debe haber un h1", path);
  if (levels.some((level, index) => index && level > levels[index - 1] + 1))
    fail("salto de encabezado", path);
  for (const [tag] of html.matchAll(/<img\b[^>]*>/gi))
    if (attribute(tag, "alt") === undefined) fail("imagen sin alt", path);

  for (const [, text] of html.matchAll(
    /<script[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs,
  )) {
    try {
      const data = JSON.parse(text);
      if (data["@context"] !== "https://schema.org") throw new Error();
      for (const node of data["@graph"])
        types.set(node["@type"], (types.get(node["@type"]) ?? 0) + 1);
    } catch {
      fail("JSON-LD no válido", path);
    }
  }
  if (path !== "/" && !html.includes("BreadcrumbList")) fail("sin BreadcrumbList", path);
  for (const [tag] of html.matchAll(/<a\b[^>]*>/gi)) {
    const href = attribute(tag, "href");
    if (href?.startsWith("/")) links.add(href.split("#")[0]);
    else if (href?.startsWith("http:")) fail("enlace sin https", `${path} → ${href}`);
  }
});
for (const [title, where] of titles)
  if (where.length > 1) fail("título repetido", `${title}: ${where.slice(0, 3).join(", ")}`);

const known = new Set(pages.map(local));
const rest = [...links].filter((href) => href && !known.has(href));
await each(rest, async (href) => {
  const { status } = await get(href);
  if (status >= 400) fail(`enlace interno con ${status}`, href);
});

console.log(`${base}: ${pages.length} páginas y ${rest.length} enlaces más`);
console.log("JSON-LD:", Object.fromEntries(types));
for (const [what, where] of problems)
  console.log(`✗ ${what} (${where.length}): ${where.slice(0, 6).join(" · ")}`);
console.log(problems.size ? "" : "✓ Sin problemas");
process.exitCode = problems.size ? 1 : 0;
