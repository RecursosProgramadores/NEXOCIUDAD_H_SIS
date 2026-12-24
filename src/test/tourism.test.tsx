import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DetailPage } from "@/components/nexociudad/detail-page";
import { CityProvider } from "@/components/nexociudad/shared";
import { HomePage } from "@/components/nexociudad/home-page";
import { TourismPage } from "@/components/nexociudad/tourism-page";
import { fetchCityContent, fetchCityItem, searchItems } from "@/lib/city-content";
import { fieldValue, readContentForm } from "@/lib/panel/content";
import { toPanelError } from "@/lib/panel/errors";
import { canOpen } from "@/lib/panel/permissions";
import { missingData, readMediaForm, tourismFiltersSchema } from "@/lib/panel/tourism";
import { parseYoutubeId } from "@/lib/tourism";
import { tourismSearchSchema } from "@/lib/tourism-filters";

vi.mock("@/components/nexociudad/map-view", () => ({
  MapView: ({ points }: { points: { title: string }[] }) => (
    <div role="region" aria-label="Mapa">
      {points[0]?.title}
    </div>
  ),
}));

const photo = {
  kind: "image",
  url: "https://fotos.example.test/cueva.jpg",
  youtube_id: null,
  title: "Cueva ficticia",
  alt_text: "Entrada de una cueva ficticia",
  author: "Autoría ficticia",
  license: "CC BY-SA 4.0",
  license_url: "https://licencias.example.test/by-sa",
  source_url: "https://fotos.example.test/pagina",
  is_official: false,
};
const video = {
  ...photo,
  kind: "video",
  url: "https://www.youtube.com/watch?v=AAAAAAAAAAA",
  youtube_id: "AAAAAAAAAAA",
  title: "Video ficticio",
  author: "Canal ficticio",
};
const leoncioPrado = { slug: "leoncio-prado", name: "Leoncio Prado" };
const cave = {
  slug: "cueva-ficticia",
  name: "Cueva ficticia",
  summary: "Resumen ficticio de una línea.",
  description: "Descripción ficticia completa.",
  place_type: "tourism",
  address: null,
  latitude: -9.32,
  longitude: -76.02,
  verification: "verified",
  source_url: "https://fuente.example.test/cueva",
  published_at: "2026-12-19T15:00:00Z",
  updated_at: "2026-12-19T15:00:00Z",
  district: {
    slug: "mariano-damaso-beraun",
    name: "Mariano Dámaso Beraún",
    province: leoncioPrado,
  },
  source: { name: "Fuente ficticia", url: null },
  topics: ["cuevas", "naturaleza"],
  locality: "Caserío Ficticio",
  location_verified_on: null as string | null,
  verified_on: "2026-12-21",
  featured_position: 1,
  opening_hours: "De 8:00 a 17:00",
  practical_source_url: "https://fuente.example.test/horario",
  practical_checked_on: "2026-12-20",
  media: [photo, video],
  references: [
    {
      title: "Web ficticia",
      url: "https://web.example.test/",
      is_official: false,
      checked_on: "2026-12-20",
    },
  ],
};
const temple = {
  ...cave,
  slug: "templo-ficticio",
  name: "Templo ficticio",
  locality: null,
  topics: ["arqueologia"],
  featured_position: null,
  district: { slug: "huanuco", name: "Huánuco", province: { slug: "huanuco", name: "Huánuco" } },
  media: [],
};

let places: unknown[];
const urls: URL[] = [];

beforeEach(() => {
  vi.stubEnv("VITE_SUPABASE_URL", "https://ejemplo.test");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "clave-de-prueba");
  urls.length = 0;
  places = [cave, temple];
  vi.stubGlobal("fetch", async (input: string) => {
    const url = new URL(input);
    urls.push(url);
    return Response.json(url.pathname.endsWith("/places") ? places : []);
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

const form = (values: Record<string, string>) => {
  const data = new FormData();
  for (const [name, value] of Object.entries(values)) data.set(name, value);
  return data;
};

describe("Turismo público", () => {
  it("pide solo fichas publicadas y medios aprobados", async () => {
    await fetchCityContent();
    const query = urls.find((url) => url.pathname.endsWith("/places"))?.searchParams;
    expect(query?.get("status")).toBe("eq.published");
    expect(query?.get("media.status")).toBe("eq.approved");
  });

  it("no lleva al mapa un punto sin comprobar", async () => {
    expect((await fetchCityItem("place", "cueva-ficticia"))?.point).toBeNull();
    places = [{ ...cave, location_verified_on: "2026-12-21" }];
    expect((await fetchCityItem("place", "cueva-ficticia"))?.point).toEqual([-9.32, -76.02]);
  });

  it("no muestra una foto sin autoría o licencia", async () => {
    places = [{ ...cave, media: [{ ...photo, license: null }] }];
    expect((await fetchCityItem("place", "cueva-ficticia"))?.tourism?.image).toBeNull();
  });

  it("la búsqueda encuentra por provincia, caserío y categoría", async () => {
    const items = await fetchCityContent();
    for (const term of ["leoncio prado", "caserio ficticio", "cuevas"])
      expect(searchItems(items, term, []).map((item) => item.ref)).toEqual(["cueva-ficticia"]);
  });

  it("filtra por provincia y muestra destacados con distrito, fuente y crédito", async () => {
    const onChange = vi.fn();
    renderPage(<TourismPage filters={{}} onChange={onChange} />);
    expect(await screen.findByRole("heading", { name: "Destacados" })).toBeDefined();
    expect(screen.getByText("2 lugares")).toBeDefined();
    expect(screen.getAllByText("Mariano Dámaso Beraún, Leoncio Prado").length).toBeGreaterThan(0);
    expect(
      screen.getAllByText(/Fuente ficticia · Foto: Autoría ficticia, CC BY-SA 4.0/).length,
    ).toBeGreaterThan(0);
    fireEvent.change(screen.getByLabelText("Provincia"), { target: { value: "leoncio-prado" } });
    expect(onChange).toHaveBeenCalledWith({ provincia: "leoncio-prado", distrito: undefined });
  });

  it("con filtros muestra solo lo que coincide", async () => {
    renderPage(
      <TourismPage filters={{ provincia: "huanuco", tema: "arqueologia" }} onChange={vi.fn()} />,
    );
    expect(await screen.findByText("1 lugar")).toBeDefined();
    expect(screen.queryByText("Cueva ficticia")).toBeNull();
  });

  it("la portada muestra los destacados y enlaza al catálogo", async () => {
    renderPage(<HomePage />);
    expect(await screen.findByRole("heading", { name: "Lugares para conocer" })).toBeVisible();
    expect(screen.getByRole("link", { name: /Ver todos los lugares/ })).toHaveAttribute(
      "href",
      "/categoria/turismo",
    );
  });

  it("sin fichas publicadas lo dice, sin ejemplos", async () => {
    places = [];
    renderPage(<TourismPage filters={{}} onChange={vi.fn()} />);
    expect(await screen.findByText("Todavía no hay lugares publicados")).toBeDefined();
  });

  it("la ficha dice lo que no se sabe y no carga YouTube hasta pulsar", async () => {
    const item = await fetchCityItem("place", "cueva-ficticia");
    const { container } = renderPage(<DetailPage item={item!} />);
    expect(await screen.findByText(/Ubicación pendiente/)).toBeDefined();
    expect(screen.queryByRole("region", { name: "Mapa" })).toBeNull();
    expect(screen.getAllByText("Consultar antes de viajar").length).toBeGreaterThan(1);
    expect(screen.getByText("De 8:00 a 17:00")).toBeDefined();
    expect(screen.getByText(/verificada por última vez el 21 de diciembre de 2026/)).toBeDefined();
    expect(screen.getByText(/Referencia, no oficial/)).toBeDefined();
    expect(container.innerHTML).not.toMatch(/youtube-nocookie|ytimg/);
    expect(screen.getByRole("link", { name: "Ver en YouTube" }).getAttribute("href")).toBe(
      "https://www.youtube.com/watch?v=AAAAAAAAAAA",
    );
    fireEvent.click(screen.getByRole("button", { name: /Reproducir: Video ficticio/ }));
    expect(screen.getByTitle("Video ficticio").getAttribute("src")).toContain(
      "https://www.youtube-nocookie.com/embed/AAAAAAAAAAA",
    );
  });

  it("los filtros de la dirección descartan valores extraños", () => {
    expect(tourismSearchSchema.parse({ provincia: "a,b)", tema: "cuevas" })).toEqual({
      provincia: undefined,
      tema: "cuevas",
    });
  });
});

describe("Enlaces de YouTube", () => {
  it.each([
    ["dQw4w9WgXcQ", "dQw4w9WgXcQ"],
    ["https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3", "dQw4w9WgXcQ"],
    ["https://youtu.be/dQw4w9WgXcQ", "dQw4w9WgXcQ"],
    ["https://m.youtube.com/shorts/dQw4w9WgXcQ", "dQw4w9WgXcQ"],
    ["https://youtube.com.otro.example/watch?v=dQw4w9WgXcQ", undefined],
    ["javascript:alert(1)//dQw4w9WgXcQ", undefined],
    ["https://www.youtube.com/@canal", undefined],
    ["https://www.youtube.com/watch?v=corto", undefined],
  ])("%s", (text, id) => expect(parseYoutubeId(text)).toBe(id));
});

describe("Panel de turismo", () => {
  it("entran administración, edición, verificación y análisis", () => {
    for (const role of ["admin", "editor", "verifier", "analyst"] as const)
      expect(canOpen([role], "tourism")).toBe(true);
    for (const role of ["moderator", "source_operator"] as const)
      expect(canOpen([role], "tourism")).toBe(false);
  });

  it("lee categorías, fechas y textos vacíos del formulario", () => {
    const data = form({ name: "Lugar", verified_on: "2026-12-21", safety_notes: " " });
    data.append("topics", "cuevas");
    data.append("topics", "naturaleza");
    expect(readContentForm("tourism", data)).toMatchObject({
      topics: ["cuevas", "naturaleza"],
      verified_on: "2026-12-21",
      practical_checked_on: null,
      safety_notes: null,
      description: "",
    });
    expect(
      fieldValue({ name: "topics", label: "", kind: "topics" }, {
        topics: ["cuevas", "naturaleza"],
      } as never),
    ).toBe("cuevas,naturaleza");
  });

  it("rechaza enlaces inseguros y normaliza los videos", () => {
    const image = {
      url: "javascript:alert(1)",
      source_url: "https://a.example.test",
      title: "Foto",
    };
    expect(() => readMediaForm("image", form(image))).toThrow(/https:\/\//);
    expect(() => readMediaForm("video", form({ url: "https://vimeo.com/1" }))).toThrow(/YouTube/);
    expect(
      readMediaForm(
        "video",
        form({ url: "https://youtu.be/dQw4w9WgXcQ", title: "T", author: "C" }),
      ),
    ).toMatchObject({
      youtube_id: "dQw4w9WgXcQ",
      url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    });
  });

  it("dice qué le falta a cada ficha", () => {
    const row = {
      description: "",
      latitude: -9.3,
      location_verified_on: null,
      verified_on: null,
      media: [{ status: "pending" }, { status: "approved" }],
    };
    expect(missingData(row)).toEqual([
      "Sin descripción",
      "Ubicación por comprobar",
      "Sin verificar",
      "1 foto o video por revisar",
    ]);
  });

  it("los filtros inválidos no rompen la lista", () => {
    expect(tourismFiltersSchema.parse({ estado: "x", tema: "otro", provincia: "1" })).toMatchObject(
      {
        estado: "todos",
        pagina: 1,
      },
    );
  });

  it("explica por qué la base rechaza una ficha", () => {
    const reject = (name: string) =>
      toPanelError({ code: "23514", message: `violates check constraint "${name}"` }).message;
    expect(reject("places_tourism_ready")).toMatch(/fecha de verificación/);
    expect(reject("places_practical_has_source")).toMatch(/fuente/);
  });
});
