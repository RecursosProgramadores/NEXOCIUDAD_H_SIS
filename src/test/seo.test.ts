import { afterEach, describe, expect, it, vi } from "vitest";

import type { CityItem } from "@/lib/city-content";
import { itemNodes, pageHead } from "@/lib/seo";
import { fetchSitemap, sitemapXml, staticPaths } from "@/lib/sitemap";

const base: CityItem = {
  type: "event",
  ref: "danza-ficticia",
  category: "eventos",
  title: "Danza ficticia",
  summary: "Actividad de prueba.",
  district: "Amarilis",
  kind: "Cultura",
  tag: "Verificado",
  source: { name: "Fuente ficticia", url: null },
  date: "2027-01-06T20:00:00Z",
  dateLabel: "",
  updated: "",
  until: null,
  status: "",
  days: null,
  facts: [],
  point: null,
  body: "",
};
const agenda = {
  confirmation: "confirmed",
  cancelled: false,
  startsAt: "2027-01-07T01:00:00Z",
  endsAt: null,
  allDay: false,
  venue: null,
  organizer: null,
  startPoint: "Plaza ficticia",
  start: null,
  image: null,
} as unknown as NonNullable<CityItem["agenda"]>;

afterEach(() => vi.unstubAllGlobals());

describe("Metadatos", () => {
  it("cada página lleva canónica absoluta, Open Graph, tarjeta e imagen", () => {
    const head = pageHead({ title: "T", description: "D", path: "/agenda" });
    expect(head.links).toEqual([{ rel: "canonical", href: "https://nexociudad.com/agenda" }]);
    expect(head.meta).toContainEqual({
      property: "og:image",
      content: "https://nexociudad.com/compartir.jpg",
    });
    expect(head.meta).toContainEqual({ name: "twitter:card", content: "summary_large_image" });
    expect(head.meta).not.toContainEqual(expect.objectContaining({ name: "robots" }));
    expect(head.scripts).toEqual([]);
  });
});

describe("Datos estructurados", () => {
  it("un evento confirmado lleva la hora de Perú y su lugar", () => {
    expect(itemNodes({ ...base, agenda })[0]).toMatchObject({
      "@type": "Event",
      startDate: "2027-01-06T20:00:00-05:00",
      location: { name: "Plaza ficticia", address: { addressLocality: "Amarilis" } },
    });
  });

  it("con la fecha por confirmar no se declara, y cancelado se dice", () => {
    expect(
      itemNodes({ ...base, agenda: { ...agenda, confirmation: "pending_confirmation" } }),
    ).toEqual([]);
    expect(itemNodes({ ...base, agenda: { ...agenda, cancelled: true } })[0]).toMatchObject({
      eventStatus: "https://schema.org/EventCancelled",
    });
  });

  it("un lugar sin punto ni teléfono no los inventa", () => {
    const [node] = itemNodes({ ...base, type: "place", ref: "sitio" });
    expect(node).toMatchObject({ "@type": "Place", name: "Danza ficticia" });
    expect(node).not.toHaveProperty("geo");
    expect(node).not.toHaveProperty("telephone");
  });
});

describe("Mapa del sitio", () => {
  const config = { url: "https://base.example.test", publishableKey: "publica" };

  it("reúne páginas y contenido publicado, y pide todas las tandas", async () => {
    const calls: string[] = [];
    vi.stubGlobal("fetch", (url: string) => {
      calls.push(url);
      const full = url.includes("/places?") && url.includes("offset=0");
      const rows = Array.from({ length: full ? 1000 : 1 }, (_, i) => ({
        slug: full ? `lugar-${i}` : "ultimo",
        updated_at: "2026-12-22T10:00:00+00:00",
      }));
      return Promise.resolve(Response.json(rows));
    });
    const xml = await fetchSitemap(config);
    const urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1]);
    expect(urls).toHaveLength(staticPaths.length + 1000 + 7);
    expect(urls).toContain("https://nexociudad.com/lugar/ultimo");
    expect(xml).toContain("<lastmod>2026-12-22T10:00:00.000Z</lastmod>");
    expect(urls.join()).not.toMatch(/panel|seguimiento|buscar/);
    expect(calls.every((url) => /status=(eq\.published|in\.\(published)/.test(url))).toBe(true);
  });

  it("si la base falla no entrega un mapa a medias", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(Response.json({}, { status: 500 })));
    await expect(fetchSitemap(config)).rejects.toThrow();
  });

  it("escapa los caracteres especiales", () => {
    expect(sitemapXml([{ path: "/a?b=1&c=<2>" }])).toContain("/a?b=1&#38;c=&#60;2&#62;");
  });
});
