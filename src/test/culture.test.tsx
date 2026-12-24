// NC-EVENTOS-CULTURA-001. Todos los datos son ficticios y solo existen en esta prueba.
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

import { AgendaPage } from "@/components/nexociudad/agenda-page";
import { CulturalFormPage } from "@/components/nexociudad/cultural-form-page";
import { CultureDetailPage } from "@/components/nexociudad/culture-detail-page";
import { CulturePage } from "@/components/nexociudad/culture-page";
import { CityProvider } from "@/components/nexociudad/shared";
import { emptyCultureFilters, fetchCulture, fetchCultureItem, filterCulture } from "@/lib/culture";
import { contentTypes, type ContentField } from "@/lib/panel/content";
import { allowedTransitions, canOpen } from "@/lib/panel/permissions";

import { expectEmptyNotice } from "./heading-order";

const now = Date.now();
const day = 86_400_000;
const iso = (offset: number) => new Date(now + offset).toISOString();

const photo = {
  kind: "image",
  url: "https://fotos.example.test/galeria.webp",
  youtube_id: null,
  title: "Foto ficticia",
  alt_text: "Danzantes ficticios en una plaza",
  author: "Autor ficticio",
  license: "CC BY 4.0",
  license_url: null,
  source_url: "https://fotos.example.test",
  is_official: false,
};
const groupBase = {
  organizer: "Junta ficticia",
  public_contact: null,
  neighborhood: "Barrio ficticio",
  period_label: null,
  is_christmas: false,
  featured_position: null,
  confirmation: "confirmed",
  change_note: null,
  image_url: null,
  image_alt: null,
  image_credit: null,
  image_license: null,
  image_source_url: null,
  video_url: null,
  source_url: "https://fuente.example.test/cultura",
  verified_on: null,
  updated_at: "2026-12-20T15:00:00Z",
  district: { name: "Huánuco" },
  source: null,
  place: null,
};
const culture = [
  {
    ...groupBase,
    slug: "cuadrilla-ficticia",
    name: "Cuadrilla Ficticia de Prueba",
    group_type: "cuadrilla",
    summary: "Agrupación inventada para las pruebas.",
    is_christmas: true,
    featured_position: 1,
    image_url: "https://fotos.example.test/principal.webp",
    image_alt: "Cuadrilla ficticia bailando",
    image_credit: "Autor ficticio",
    image_license: "Permiso de la junta",
    image_source_url: "https://fotos.example.test",
  },
  {
    ...groupBase,
    slug: "festividad-modificada",
    name: "Festividad Ficticia",
    group_type: "festividad",
    summary: "Festividad inventada con un cambio de fecha.",
    confirmation: "changed",
    change_note: "Cambio ficticio de fecha",
    district: { name: "Amarilis" },
    featured_position: 2,
  },
  {
    ...groupBase,
    slug: "concierto-cancelado",
    name: "Concierto Cultural Ficticio",
    group_type: "concierto",
    summary: "Concierto inventado que se canceló.",
    confirmation: "cancelled",
    change_note: "Motivo ficticio",
  },
];
const group = {
  slug: "cuadrilla-ficticia",
  name: "Cuadrilla Ficticia de Prueba",
  summary: "Agrupación inventada para las pruebas.",
  organizer: "Junta ficticia",
};
const eventBase = {
  summary: "Resumen ficticio de prueba",
  verification: "verified",
  source_url: "https://fuente.example.test/programa",
  updated_at: "2026-12-20T15:00:00Z",
  source: null,
  all_day: false,
  ends_at: null,
  organizer: null,
  venue_name: null,
  category: { slug: "eventos" },
  place: null,
  status: "published",
  event_type: "cuadrilla",
  district: { name: "Huánuco" },
  group,
};
const events = [
  {
    ...eventBase,
    slug: "cuadrilla-fecha-1",
    title: "Presentación ficticia uno",
    starts_at: iso(2 * day),
    confirmation: "confirmed",
    start_point: "Plaza ficticia",
    route_stops: ["Jr. Uno"],
    end_point: "Iglesia ficticia",
  },
  {
    ...eventBase,
    slug: "cuadrilla-fecha-2",
    title: "Presentación ficticia dos",
    starts_at: iso(3 * day),
    confirmation: "changed",
    change_note: "Cambio ficticio de hora",
    start_point: "Parque ficticio",
  },
  {
    ...eventBase,
    slug: "otra-actividad",
    title: "Actividad sin ficha",
    starts_at: iso(4 * day),
    confirmation: "confirmed",
    event_type: "concierto",
    group: null,
  },
];
let rows: Record<string, unknown[]>;
const calls: URL[] = [];

beforeEach(() => {
  vi.stubEnv("VITE_SUPABASE_URL", "https://ejemplo.test");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "clave-de-prueba");
  rows = {
    cultural_groups: culture,
    events,
    citizen_reports: [],
    road_closures: [],
    publications: [],
    services: [],
    places: [],
    districts: [
      { slug: "huanuco", name: "Huánuco" },
      { slug: "amarilis", name: "Amarilis" },
    ],
  };
  calls.length = 0;
  vi.stubGlobal("fetch", async (input: string) => {
    const url = new URL(input);
    calls.push(url);
    const name = url.pathname.split("/").at(-1) ?? "";
    if (name === "submit_cultural_activity")
      return Response.json("00000000-0000-4000-8000-0000000000aa");
    if (name === "cultural_groups" && url.searchParams.get("slug")) {
      const slug = url.searchParams.get("slug")!.slice(3);
      return Response.json(
        culture
          .filter((item) => item.slug === slug)
          .map((item) => ({
            ...item,
            history: "Primer párrafo.\n\nSegundo párrafo.",
            media: [photo],
          })),
      );
    }
    return Response.json(rows[name] ?? []);
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function renderPage(page: ReactNode) {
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

describe("Datos de Eventos y cultura", () => {
  it("pide solo lo publicado y nunca las notas internas", async () => {
    const items = await fetchCulture();
    const query = calls.find((url) => url.pathname.endsWith("/cultural_groups"))!;
    expect(query.searchParams.get("status")).toBe("eq.published");
    const select = query.searchParams.get("select")!;
    expect(select).not.toContain("review_note");
    expect(select).not.toContain("reference_urls");
    expect(items[0]?.image).toMatchObject({
      author: "Autor ficticio",
      license: "Permiso de la junta",
    });
  });

  it("la ficha trae historia y solo la galería aprobada", async () => {
    const item = await fetchCultureItem("cuadrilla-ficticia");
    const query = calls.at(-1)!;
    expect(query.searchParams.get("media.status")).toBe("eq.approved");
    expect(item?.history).toContain("Segundo párrafo");
    expect(item?.gallery).toHaveLength(1);
  });

  it("filtra por categoría, distrito y búsqueda", async () => {
    const items = await fetchCulture();
    expect(filterCulture(items, { ...emptyCultureFilters, type: "festividad" })).toHaveLength(1);
    expect(filterCulture(items, { ...emptyCultureFilters, district: "Amarilis" })).toHaveLength(1);
    expect(filterCulture(items, { ...emptyCultureFilters, q: "concierto" })).toHaveLength(1);
  });
});

describe("Página Eventos y cultura", () => {
  it("sin contenido muestra el aviso pedido", async () => {
    rows["cultural_groups"] = [];
    renderPage(<CulturePage />);
    expect(await screen.findByText("Aún no hay contenido")).toBeInTheDocument();
    expect(
      screen.getByText("Aquí aparecerá lo que publique el equipo de NexoCiudad sobre este tema."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: "Eventos y cultura" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Encuentros, cultura y actividades para compartir."),
    ).toBeInTheDocument();
  });

  it("destaca, enlaza con la Agenda y rotula cambios y cancelaciones", async () => {
    renderPage(<CulturePage />);
    const featured = await screen.findByRole("heading", {
      level: 2,
      name: "Cuadrilla Ficticia de Prueba",
    });
    const card = featured.closest("article")!;
    expect(
      within(card).getByRole("img", { name: "Cuadrilla ficticia bailando" }),
    ).toBeInTheDocument();
    expect(within(card).getByText(/Foto: Autor ficticio/)).toBeInTheDocument();
    await waitFor(() =>
      expect(
        within(card).getByRole("link", {
          name: /Ver en Agenda: Cuadrilla Ficticia de Prueba, 2 fechas/,
        }),
      ).toBeInTheDocument(),
    );
    expect(within(card).getByRole("link", { name: /Ver historia/ })).toBeInTheDocument();
    expect(screen.getAllByText("Cambio ficticio de fecha").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Motivo ficticio").length).toBeGreaterThan(0);
    // Navidad en Huánuco reúne la cuadrilla con sus presentaciones.
    const christmas = screen.getByRole("region", { name: /Navidad en Huánuco/ });
    expect(within(christmas).getAllByRole("listitem").length).toBeGreaterThanOrEqual(3);
  });

  it("los filtros se manejan con teclado y anuncian el resultado", async () => {
    renderPage(<CulturePage />);
    const chip = await screen.findByRole("button", { name: "Festividad" });
    expect(chip).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(chip);
    expect(chip).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("status")).toHaveTextContent("1 ficha con estos filtros");
    fireEvent.click(screen.getByRole("button", { name: /Quitar filtros/ }));
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "nada-coincide" } });
    expect(screen.getByText("Nada con estos filtros")).toBeInTheDocument();
    expectEmptyNotice("Nada con estos filtros", 2);
  });
});

describe("Ficha editorial", () => {
  it("muestra historia, varias fechas, galería y fuente", async () => {
    const item = (await fetchCultureItem("cuadrilla-ficticia"))!;
    renderPage(<CultureDetailPage item={item} />);
    expect(await screen.findByRole("heading", { level: 1, name: item.name })).toBeInTheDocument();
    expect(screen.getByText("Segundo párrafo.")).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.getAllByRole("link", { name: /^Ver en Agenda: Presentación ficticia/ }),
      ).toHaveLength(2),
    );
    expect(
      screen.getByText("Recorrido: Plaza ficticia → Jr. Uno → Iglesia ficticia"),
    ).toBeInTheDocument();
    expect(screen.getByText("Cambio ficticio de hora")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: photo.alt_text })).toBeInTheDocument();
    expect(
      screen.getByText("Registrada y revisada por el equipo de NexoCiudad."),
    ).toBeInTheDocument();
    expect(screen.getByText(/Actualizado el/)).toBeInTheDocument();
  });

  it("una ficha cancelada lo dice y explica el motivo", async () => {
    const item = (await fetchCultureItem("concierto-cancelado"))!;
    renderPage(<CultureDetailPage item={item} />);
    expect(
      await screen.findByText("Cancelado. Sus fechas no siguen vigentes."),
    ).toBeInTheDocument();
    expect(screen.getByText("Motivo ficticio")).toBeInTheDocument();
  });
});

describe("Conexión con la Agenda", () => {
  it("«Ver en Agenda» muestra solo sus fechas y vuelve con «Conocer el evento»", async () => {
    renderPage(<AgendaPage culture="cuadrilla-ficticia" />);
    expect(await screen.findByText(/Mostrando las fechas de/)).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getAllByRole("link", { name: /Conocer el evento/ }).length).toBeGreaterThan(0),
    );
    expect(screen.queryByText("Actividad sin ficha")).toBeNull();
    expect(screen.getAllByText("Presentación ficticia uno").length).toBeGreaterThan(0);
  });
});

describe("Panel de eventos", () => {
  it("la ficha cultural pide lo esencial y no repite la galería", () => {
    const fields: readonly ContentField[] = contentTypes.groups.fields;
    const more = fields.findIndex((field) => field.collapsed);
    expect(fields.slice(0, more).map((field) => field.name)).toEqual([
      "name",
      "group_type",
      "summary",
      "history",
      "district_id",
      "neighborhood",
      "source_url",
      "confirmation",
    ]);
    expect(fields.filter((field) => /image|video/.test(field.name))).toEqual([]);
  });

  it("nada se publica sin aprobación y el público no entra", () => {
    expect(allowedTransitions(["editor"], "draft", true)).not.toContain("published");
    expect(allowedTransitions(["verifier"], "in_review", false)).toContain("approved");
    expect(allowedTransitions(["verifier"], "approved", false)).toContain("published");
    expect(canOpen([], "groups")).toBe(false);
    expect(canOpen([], "events")).toBe(false);
  });
});

describe("Formulario rápido", () => {
  it("la imagen es opcional y lleva un solo aviso", async () => {
    renderPage(<CulturalFormPage />);
    expect(await screen.findByText(/Afiche o foto \(opcional\)/)).toBeInTheDocument();
    expect(
      screen.getByText(
        "Solo imágenes propias o con permiso, sin rostros de menores ni documentos. Las ve el equipo para comprobar la actividad.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/^Nombre \*/)).toBeRequired();
    expect(screen.getByLabelText(/^Teléfono/)).toBeRequired();
    expect(screen.queryByLabelText(/^Correo/)).toBeNull();
  });
});
