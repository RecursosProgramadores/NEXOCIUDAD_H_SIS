// NC-RUTA-NEGRITOS-001. Todos los datos son ficticios y solo existen en esta prueba.
import { existsSync } from "node:fs";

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

import { CultureDetailPage } from "@/components/nexociudad/culture-detail-page";
import { CulturePage } from "@/components/nexociudad/culture-page";
import { NegritosPage } from "@/components/nexociudad/negritos-page";
import { CityProvider } from "@/components/nexociudad/shared";
import {
  fetchCulture,
  fetchCultureItem,
  filterRoute,
  NEGRITOS_NOTICE,
  networkName,
  NO_DISTRICT,
} from "@/lib/culture";
import { negritosCast } from "@/lib/negritos-cast";
import { describeCultureChange } from "@/lib/panel/culture-history";
import {
  contentFiltersSchema,
  contentTypes,
  fieldValue,
  readContentForm,
  withDetails,
  type ContentField,
} from "@/lib/panel/content";
import { toPanelError } from "@/lib/panel/errors";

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
    alt_name: "Los Ficticios",
    brotherhood: "Cofradía Ficticia",
    tradition: "Corochanos",
    social_urls: ["https://www.facebook.com/ficticia"],
    consulted_on: "2026-12-21",
    group_type: "cuadrilla",
    summary: "Agrupación inventada para las pruebas.",
    is_negritos: true,
    featured_position: 1,
    media: [photo],
  },
  {
    ...groupBase,
    slug: "cuadrilla-sin-fecha",
    name: "Cuadrilla Sin Fecha",
    group_type: "cuadrilla",
    summary: "Otra agrupación inventada, sin fechas.",
    is_negritos: true,
    neighborhood: null,
    district: null,
    confirmation: "pending_confirmation",
  },
  {
    ...groupBase,
    slug: "feria-ficticia",
    name: "Feria Ficticia",
    group_type: "feria",
    summary: "Feria inventada, ajena a la ruta.",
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

describe("Datos de la ruta", () => {
  it("pide solo lo publicado y solo fotos aprobadas", async () => {
    const items = await fetchCulture();
    const query = calls.find((url) => url.pathname.endsWith("/cultural_groups"))!;
    expect(query.searchParams.get("status")).toBe("eq.published");
    expect(query.searchParams.get("media.status")).toBe("eq.approved");
    expect(query.searchParams.get("select")).not.toMatch(/review_note|reference_urls|authorized/);
    expect(items[0]?.image?.author).toBe("Autor ficticio");
    expect(items[1]?.image).toBeNull();
  });

  it("una ficha sin distrito no aparece en todos los distritos", async () => {
    const items = (await fetchCulture()).filter((item) => item.negritos);
    expect(filterRoute(items, { q: "", district: "Huánuco" })).toHaveLength(1);
    expect(filterRoute(items, { q: "", district: NO_DISTRICT })[0]?.slug).toBe(
      "cuadrilla-sin-fecha",
    );
    expect(filterRoute(items, { q: "los ficticios", district: "" })).toHaveLength(1);
  });

  it("reconoce las redes por su dominio real", () => {
    expect(networkName("https://m.facebook.com/x")).toBe("Facebook");
    expect(networkName("https://facebook.com.example.test/x")).toBe("facebook.com.example.test");
  });
});

describe("Página Ruta de los Negritos", () => {
  it("sin fichas publicadas presenta la danza y no inventa cuadrillas", async () => {
    rows["cultural_groups"] = [];
    renderPage(<NegritosPage />);
    expect(await screen.findByText("Estamos confirmando las primeras fichas")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: "Ruta de los Negritos de Huánuco" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/no es un registro oficial del Estado/)).toHaveTextContent(
      NEGRITOS_NOTICE,
    );
    expect(screen.queryByRole("article")).toBeNull();
  });

  it("muestra a los personajes con foto y autoría, y los retira después del 20 de enero", async () => {
    const clock = vi.spyOn(Date, "now");
    try {
      clock.mockReturnValue(Date.parse("2027-01-20T23:59:00-05:00"));
      renderPage(<NegritosPage />);
      const cast = (
        await screen.findByRole("heading", { name: "Quién es quién en la cuadrilla" })
      ).closest("section")!;
      expect(within(cast).getAllByRole("img")).toHaveLength(negritosCast.length);
      expect(within(cast).getAllByRole("link", { name: /^Foto original de/ })).toHaveLength(6);
      expect(within(cast).getByRole("link", { name: "CC BY-SA 4.0" })).toBeInTheDocument();
      expect(within(cast).getAllByText(/^Foto referencial/)).toHaveLength(2);
      for (const { image } of negritosCast) expect(existsSync(`public${image}`)).toBe(true);
      cleanup();
      clock.mockReturnValue(Date.parse("2027-01-21T00:00:00-05:00"));
      renderPage(<NegritosPage />);
      expect(await screen.findByText(/no es un registro oficial/)).toBeInTheDocument();
      expect(screen.queryByText("Turco y dama")).toBeNull();
    } finally {
      clock.mockRestore();
    }
  });

  it("separa destacadas, muestra «Fecha por confirmar» y enlaza la Agenda solo si hay fecha", async () => {
    renderPage(<NegritosPage />);
    const withDate = (
      await screen.findByRole("heading", { name: "Cuadrilla Ficticia de Prueba" })
    ).closest("article")!;
    await waitFor(() =>
      expect(within(withDate).getByRole("link", { name: /^Ver en Agenda/ })).toBeInTheDocument(),
    );
    expect(within(withDate).getByRole("img", { name: photo.alt_text })).toBeInTheDocument();
    const without = screen
      .getByRole("heading", { name: "Cuadrilla Sin Fecha" })
      .closest("article")!;
    expect(within(without).getByText("Fecha por confirmar")).toBeInTheDocument();
    expect(within(without).getByText("Pendiente de confirmación")).toBeInTheDocument();
    expect(within(without).getByText("Barrio y distrito por confirmar")).toBeInTheDocument();
    expect(within(without).queryByRole("link", { name: /^Ver en Agenda/ })).toBeNull();
    expect(within(without).getByRole("link", { name: /^Ver ficha/ })).toBeInTheDocument();
    expect(within(without).getByRole("link", { name: /^Fuente de/ })).toHaveAttribute(
      "href",
      groupBase.source_url,
    );
    expect(screen.queryByText("Feria Ficticia")).toBeNull();
  });

  it("busca y filtra por distrito", async () => {
    renderPage(<NegritosPage />);
    fireEvent.change(await screen.findByRole("searchbox"), { target: { value: "sin fecha" } });
    expect(screen.getByRole("status")).toHaveTextContent("1 cuadrilla con estos filtros");
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "Huánuco" } });
    expect(screen.getByText("Ninguna cuadrilla con estos filtros")).toBeInTheDocument();
  });

  it("Eventos y cultura presenta la ruta sin llenar su lista, y la búsqueda sí la encuentra", async () => {
    renderPage(<CulturePage />);
    expect(await screen.findByRole("link", { name: /Ver las 2 cuadrillas/ })).toBeInTheDocument();
    expect(screen.queryByText("Cuadrilla Sin Fecha")).toBeNull();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "sin fecha" } });
    expect(screen.getByText("Cuadrilla Sin Fecha")).toBeInTheDocument();
  });
});

describe("Ficha de una cuadrilla", () => {
  it("muestra aviso, datos, redes, consulta y vuelve a la ruta", async () => {
    const item = (await fetchCultureItem("cuadrilla-ficticia"))!;
    renderPage(<CultureDetailPage item={item} />);
    expect(await screen.findByText(/No es un registro oficial/)).toHaveTextContent(
      "La organización confirmó estos datos.",
    );
    for (const text of ["Los Ficticios", "Cofradía Ficticia", "Corochanos"])
      expect(screen.getByText(text)).toBeInTheDocument();
    expect(screen.queryByText("Responsable")).toBeNull();
    expect(screen.getByRole("link", { name: /Facebook/ })).toBeInTheDocument();
    expect(screen.getByText(/^Consultada el/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ruta de los Negritos" })).toBeInTheDocument();
  });

  it("sin fechas ni distrito lo dice, en vez de suponerlos", async () => {
    const item = (await fetchCultureItem("cuadrilla-sin-fecha"))!;
    renderPage(<CultureDetailPage item={item} />);
    expect(await screen.findByText("Fecha por confirmar")).toBeInTheDocument();
    expect(screen.getByText(/No es un registro oficial/)).toHaveTextContent(NEGRITOS_NOTICE);
    expect(screen.queryByText("Toda la ciudad")).toBeNull();
  });
});

describe("Panel de la ruta", () => {
  const fields = contentTypes.groups.fields as readonly ContentField[];

  it("guarda lo que pide y no toca lo que ya no se muestra", () => {
    const form = new FormData();
    form.set("name", "Cuadrilla ficticia");
    form.set("is_negritos", "on");
    form.set("social_urls", " https://a.test/1 \n\nhttps://a.test/2");
    const values = readContentForm("groups", form);
    expect(values).toMatchObject({
      is_negritos: true,
      social_urls: ["https://a.test/1", "https://a.test/2"],
    });
    for (const name of ["responsible_name", "brotherhood", "image_url", "consulted_on"])
      expect(values).not.toHaveProperty(name);
  });

  it("anota sola la consulta de la fuente y pide el motivo de un cambio", () => {
    const saved = { source_url: "https://a.test/1", consulted_on: "2026-12-01", source_id: "x" };
    expect(withDetails("groups", { source_url: saved.source_url }, saved)).not.toHaveProperty(
      "consulted_on",
    );
    const changed = withDetails("groups", { source_url: "https://a.test/2" }, saved);
    expect(changed["consulted_on"]).toMatch(/^20\d\d-\d\d-\d\d$/);
    expect(changed["source_id"]).toBeNull();
    expect(() => withDetails("groups", { confirmation: "cancelled" })).toThrow(/Más datos/);
  });

  it("una cuadrilla nueva parte marcada y el filtro acepta la ruta", () => {
    const field = fields.find(({ name }) => name === "is_negritos")!;
    expect(fieldValue(field, { is_negritos: true })).toBe("true");
    expect(contentFiltersSchema.parse({ ruta: "negritos", estado: "por_confirmar" })).toMatchObject(
      {
        ruta: "negritos",
        estado: "por_confirmar",
      },
    );
    expect(contentFiltersSchema.parse({ ruta: "otra" }).ruta).toBeUndefined();
  });

  it("explica qué falta para aprobar", () => {
    const message = (constraint: string) =>
      toPanelError({ code: "23514", message: `violates check constraint "${constraint}"` }).message;
    expect(message("cultural_groups_negritos_documented")).toContain("enlace de la fuente");
    expect(message("cultural_groups_responsible_authorized")).toContain("autorizó");
  });

  it("el historial se lee en palabras y omite columnas de control", () => {
    expect(
      describeCultureChange({
        columns: ["approved_by", "history", "status"],
        status: { from: "draft", to: "in_review" },
      }),
    ).toBe("De Borrador a En revisión · Historia o contexto cultural");
  });
});
