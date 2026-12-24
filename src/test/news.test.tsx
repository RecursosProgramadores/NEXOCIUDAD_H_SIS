// NC-NOTICIAS-001. Todos los datos son ficticios y solo existen en esta prueba.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DetailPage } from "@/components/nexociudad/detail-page";
import { NewsPage } from "@/components/nexociudad/news-page";
import { CityProvider } from "@/components/nexociudad/shared";
import { fetchCityContent, fetchCityItem, fetchNews } from "@/lib/city-content";
import { loadCityItem, detailHead } from "@/lib/city-detail";
import { ALL_DISTRICTS } from "@/lib/district-choice";
import { mapKind } from "@/lib/map-items";
import type { pageHead } from "@/lib/seo";
import { filterNews, newsTopics, splitNews, type NewsItem } from "@/lib/news";

import { expectEmptyNotice } from "./heading-order";

const photo = {
  kind: "image",
  url: "https://fotos.example.test/noticia.webp",
  youtube_id: null,
  title: "Foto ficticia",
  alt_text: "Obra ficticia en una calle",
  author: "Autor ficticio",
  license: "Cedida",
  license_url: null,
  source_url: "https://fotos.example.test",
  is_official: false,
};
const video = {
  ...photo,
  kind: "video",
  url: "https://www.youtube.com/watch?v=aaaaaaaaaaa",
  youtube_id: "aaaaaaaaaaa",
  title: "Video ficticio",
  alt_text: null,
  license: null,
  author: "Canal ficticio",
};
const base = {
  summary: "Resumen ficticio de la noticia",
  verification: "verified",
  source_url: "https://fuente.example.test/nota",
  updated_at: "2026-12-20T15:00:00Z",
  kind: "editorial",
  published_at: "2026-12-20T15:00:00Z",
  expires_at: null,
  district: null,
  source: { name: "Municipalidad ficticia", url: null },
  category: { slug: "noticias" },
  status: "published",
  origin: "municipality",
};
const obra = {
  ...base,
  slug: "obra-ficticia",
  title: "Obra ficticia en marcha",
  category: { slug: "obras" },
  district: { name: "Amarilis" },
  media: [photo],
  edited_at: "2026-12-21T15:00:00Z",
};
const corte = {
  ...base,
  slug: "corte-ficticio",
  title: "Corte de agua ficticio",
  category: { slug: "agua" },
  district: { name: "Huánuco" },
};
const vieja = {
  ...base,
  slug: "en-revision",
  title: "Noticia que se corrige",
  status: "needs_update",
};
let publications: Record<string, unknown>[];
const calls: URL[] = [];

/** Aplica los mismos filtros de estado, tipo y slug que la base. */
function answer(url: URL) {
  const list = (name: string) => url.searchParams.get(name)?.replace(/^(in\.\(|eq\.)|\)$/g, "");
  return publications.filter(
    (row) =>
      (list("status") ?? "").split(",").includes(String(row["status"])) &&
      (!list("kind") || list("kind")!.split(",").includes(String(row["kind"]))) &&
      (!list("slug") || row["slug"] === list("slug")),
  );
}

beforeEach(() => {
  vi.stubEnv("VITE_SUPABASE_URL", "https://ejemplo.test");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "clave-de-prueba");
  publications = [obra, corte, vieja];
  calls.length = 0;
  vi.stubGlobal("fetch", async (input: string) => {
    const url = new URL(input);
    calls.push(url);
    const name = url.pathname.split("/").at(-1);
    if (name === "publications") return Response.json(answer(url));
    if (name === "districts")
      return Response.json([
        { slug: "huanuco", name: "Huánuco" },
        { slug: "amarilis", name: "Amarilis" },
      ]);
    return Response.json([]);
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function show(page: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createRouter({
    routeTree: createRootRoute({ component: () => <CityProvider>{page}</CityProvider> }),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  return render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router as never} />
    </QueryClientProvider>,
  );
}
const cards = () => screen.getAllByRole("link", { name: /^Leer noticia:/ });
const all = { q: "", topic: "", district: ALL_DISTRICTS };

describe("Datos de Noticias", () => {
  it("pide solo lo público y nunca los campos internos", async () => {
    await fetchNews();
    await fetchCityItem("publication", "obra-ficticia");
    expect(calls[0]!.searchParams.get("status")).toBe("in.(published,needs_update)");
    expect(calls[0]!.searchParams.get("media.status")).toBe("eq.approved");
    for (const url of calls) {
      expect(url.searchParams.get("select")).not.toMatch(
        /source_text|report_id|review_note|review_checks|created_by|approved_by/,
      );
    }
  });

  it("ni borradores, ni en revisión, ni archivadas, ni guías", async () => {
    publications = [
      ...["draft", "in_review", "approved", "archived"].map((status) => ({
        ...base,
        slug: status.replace("_", "-"),
        title: `Noticia ${status}`,
        status,
      })),
      { ...base, slug: "guia", title: "Guía ficticia", kind: "guide" },
    ];
    expect(await fetchNews()).toEqual([]);
    await expect(loadCityItem("publication", "archived")).rejects.toMatchObject({
      isNotFound: true,
    });
  });

  it("lo que se está actualizando no llega a la portada ni al mapa, pero su enlace funciona", async () => {
    const items = await fetchCityContent();
    expect(items.map((item) => item.ref)).toEqual(["obra-ficticia", "corte-ficticio"]);
    expect(mapKind(items[0]!)).toBeNull();
    expect((await fetchCityItem("publication", "en-revision"))?.tag).toBe("En actualización");
  });

  it("filtra por categoría, distrito y texto", async () => {
    const items = (await fetchNews()) as NewsItem[];
    const refs = (filters: object) =>
      filterNews(items, { ...all, ...filters }).map((item) => item.ref);
    expect(refs({ topic: "agua" })).toEqual(["corte-ficticio"]);
    // Lo que vale para toda la ciudad aparece en cualquier distrito.
    expect(refs({ district: "Amarilis" })).toEqual(["obra-ficticia", "en-revision"]);
    expect(refs({ q: "OBRA" })).toEqual(["obra-ficticia"]);
    expect(refs({ q: "municipalidad", topic: "obras" })).toEqual(["obra-ficticia"]);
    expect(Object.keys(newsTopics)).toHaveLength(14);
  });

  it("destaca lo elegido por el equipo y nunca lo que se está actualizando", async () => {
    publications = [obra, { ...corte, featured_position: 1 }, { ...vieja, featured_position: 2 }];
    const { featured, latest, updating } = splitNews((await fetchNews()) as NewsItem[]);
    expect(featured.map((item) => item.ref)).toEqual(["corte-ficticio"]);
    expect(latest.map((item) => item.ref)).toEqual(["obra-ficticia"]);
    expect(updating.map((item) => item.ref)).toEqual(["en-revision"]);
  });
});

describe("Página de Noticias", () => {
  it("muestra categoría, distrito, fechas, fuente y verificación", async () => {
    show(<NewsPage />);
    const card = (await screen.findByRole("heading", { name: "Obra ficticia en marcha" })).closest(
      "article",
    )!;
    expect(within(card).getByText("Obras")).toBeInTheDocument();
    expect(within(card).getByText("Amarilis")).toBeInTheDocument();
    expect(within(card).getByText(/Actualizada el/)).toBeInTheDocument();
    expect(within(card).getByText(/Municipalidad ficticia/)).toBeInTheDocument();
    expect(within(card).getByText("Verificado")).toBeInTheDocument();
    expect(within(card).getByRole("img", { name: "Obra ficticia en una calle" })).toBeVisible();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Noticias y actualidad");
    // Lo desactualizado va aparte y no cuenta como actualidad.
    expect(screen.getByText("2 noticias de actualidad")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "En actualización" })).toBeInTheDocument();
  });

  it("sin foto no inventa una", async () => {
    publications = [corte];
    show(<NewsPage />);
    await screen.findByRole("heading", { name: "Corte de agua ficticio" });
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("los filtros se manejan con controles con nombre y anuncian el resultado", async () => {
    show(<NewsPage />);
    fireEvent.change(await screen.findByLabelText("Categoría"), { target: { value: "agua" } });
    expect(cards()).toHaveLength(1);
    expect(screen.getByText("1 noticia con estos filtros")).toHaveAttribute("role", "status");
    fireEvent.change(screen.getByLabelText("Buscar"), { target: { value: "nada parecido" } });
    expect(screen.getByText("Ninguna noticia con estos filtros")).toBeInTheDocument();
    expectEmptyNotice("Ninguna noticia con estos filtros", 2);
    fireEvent.click(screen.getByRole("button", { name: "Quitar filtros" }));
    expect(cards()).toHaveLength(3);
  });

  it("carga de nueve en nueve", async () => {
    publications = Array.from({ length: 12 }, (_, index) => ({
      ...base,
      slug: `n-${index}`,
      title: `Noticia ficticia ${index}`,
    }));
    show(<NewsPage />);
    const more = await screen.findByRole("button", { name: "Ver más noticias" });
    expect(cards()).toHaveLength(10);
    expect(screen.getByText("Mostrando 9 de 11")).toBeInTheDocument();
    fireEvent.click(more);
    expect(cards()).toHaveLength(12);
    expect(screen.queryByRole("button", { name: "Ver más noticias" })).toBeNull();
  });

  it("distingue vacío de fallo", async () => {
    publications = [];
    show(<NewsPage />);
    expect(
      await screen.findByRole("heading", { level: 2, name: "Aún no hay noticias publicadas" }),
    ).toBeInTheDocument();
    cleanup();
    vi.stubGlobal("fetch", async () => new Response("", { status: 500 }));
    show(<NewsPage />);
    expect(await screen.findByRole("button", { name: "Reintentar" })).toBeInTheDocument();
    expect(screen.queryByText("Aún no hay noticias publicadas")).toBeNull();
  });
});

describe("Detalle de una noticia", () => {
  const open = async (row: Record<string, unknown>) => {
    publications = [row];
    const item = (await fetchCityItem("publication", String(row["slug"])))!;
    show(<DetailPage item={item} />);
    await screen.findByRole("heading", { level: 1 });
    return item;
  };

  it("muestra correcciones, video, lugar y actividad, y permite reportar un error", async () => {
    await open({
      ...obra,
      body: "Primer párrafo.\n\nSegundo párrafo.",
      occurred_at: "2026-12-19T15:00:00Z",
      byline: "Redacción ficticia",
      correction_note: "La fecha era otra",
      corrected_at: "2026-12-21T15:00:00Z",
      media: [photo, video],
      place: { slug: "plaza", name: "Plaza ficticia" },
      event: { slug: "feria", title: "Feria ficticia", starts_at: "2026-12-24T15:00:00Z" },
    });
    expect(screen.getByText("La fecha era otra")).toBeInTheDocument();
    expect(screen.getByText("Fecha del hecho")).toBeInTheDocument();
    expect(screen.getByText("Redacción ficticia")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Plaza ficticia/ })).toHaveAttribute(
      "href",
      "/lugar/plaza",
    );
    expect(screen.getByRole("link", { name: /Feria ficticia/ })).toHaveAttribute(
      "href",
      "/evento/feria",
    );
    // YouTube no se carga hasta que se pide.
    expect(document.querySelector("iframe")).toBeNull();
    expect(screen.getByRole("button", { name: /Reproducir/ })).toBeInTheDocument();
    expect(
      within(screen.getByRole("navigation", { name: "Ruta de navegación" })).getByRole("link", {
        name: "Noticias",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Enviar una corrección de este contenido" }),
    ).toHaveAttribute("href", expect.stringContaining("tipo=correccion"));
  });

  it("avisa de lo que se está actualizando", async () => {
    await open({ ...vieja, update_note: "Se confirma el horario ficticio" });
    expect(screen.getByText("Noticia en actualización")).toBeInTheDocument();
    expect(screen.getByText("Se confirma el horario ficticio")).toBeInTheDocument();
  });

  it("dice que viene de un reporte ciudadano, sin señalar a nadie", async () => {
    const item = await open({ ...corte, origin: "citizen_report", source: null, source_url: null });
    expect(item.source).toEqual({
      name: "Reporte ciudadano verificado por NexoCiudad",
      url: null,
    });
    expect(screen.getByText(/No publicamos quién lo\s+envió/)).toBeInTheDocument();
  });

  it("con la fuente fuera de servicio conserva el enlace original", async () => {
    const item = await open({ ...corte, source: null });
    expect(item.source).toEqual({
      name: "fuente.example.test",
      url: "https://fuente.example.test/nota",
    });
  });
});

describe("SEO de una noticia", () => {
  it("título, descripción, canónica, fechas y datos estructurados", async () => {
    publications = [
      { ...obra, seo_title: "Obra ficticia", title: "Obra </script><b>ficticia", media: [photo] },
    ];
    const item = (await fetchCityItem("publication", "obra-ficticia")) as NewsItem;
    const head = detailHead(item) as ReturnType<typeof pageHead>;
    expect(head.meta).toContainEqual({ title: "Obra ficticia | NexoCiudad" });
    expect(head.meta).toContainEqual({
      property: "article:modified_time",
      content: "2026-12-21T15:00:00Z",
    });
    expect(head.links).toEqual([
      { rel: "canonical", href: "https://nexociudad.com/publicacion/obra-ficticia" },
    ]);
    expect(head.scripts[0]!.type).toBe("application/ld+json");
    const text = head.scripts[0]!.children;
    expect(text).not.toContain("</script>");
    const [article, trail] = JSON.parse(text)["@graph"];
    expect(article).toMatchObject({
      "@type": "NewsArticle",
      headline: "Obra </script><b>ficticia",
      datePublished: "2026-12-20T15:00:00Z",
      isBasedOn: "https://fuente.example.test/nota",
    });
    expect(trail).toMatchObject({ "@type": "BreadcrumbList" });
  });

  it("lo que no existe responde como no encontrado", async () => {
    await expect(loadCityItem("publication", "no-existe")).rejects.toMatchObject({
      isNotFound: true,
    });
    await waitFor(() => expect(calls.length).toBeGreaterThan(0));
  });
});
