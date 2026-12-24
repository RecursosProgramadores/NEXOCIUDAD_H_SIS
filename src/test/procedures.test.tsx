import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DetailPage } from "@/components/nexociudad/detail-page";
import { ProceduresPage } from "@/components/nexociudad/procedures-page";
import { ReportPage } from "@/components/nexociudad/report-page";
import { CityProvider } from "@/components/nexociudad/shared";
import { fetchCityContent } from "@/lib/city-content";
import { reportSearchSchema } from "@/lib/community";
import { mapKind } from "@/lib/map-items";
import { contentTypes, withDetails } from "@/lib/panel/content";
import { allowedTransitions, canOpen } from "@/lib/panel/permissions";
import {
  directionsUrl,
  distance,
  LOCATION_PENDING,
  nearest,
  NOT_STATED,
  splitDirectory,
  type ProcedureFilters,
} from "@/lib/procedures";

import { expectEmptyNotice } from "./heading-order";

const now = "2026-12-22T15:00:00Z";
const base = (slug: string) => ({
  slug,
  verification: "official",
  source_url: "https://ejemplo.test/fuente",
  source: null,
  updated_at: now,
  published_at: now,
  summary: null,
});
const district = (name: string, slug: string) => ({
  name,
  slug,
  province: { slug: "huanuco", name: "Huánuco" },
});
const institution = (slug: string, more: object = {}) => ({
  ...base(slug),
  name: `Institución ficticia ${slug}`,
  description: "Descripción ficticia",
  place_type: "institution",
  institution_type: "municipalidad",
  address: "Jirón Ficticio 1",
  latitude: -9.93,
  longitude: -76.24,
  location_verified_on: "2026-12-22",
  verified_on: "2026-12-22",
  official_url: "https://ejemplo.test/",
  phone: "(062) 000-000",
  opening_hours: "Lunes a viernes de 8:00 a 16:00",
  featured_position: 1,
  district: district("Huánuco", "huanuco"),
  ...more,
});
const procedure = (slug: string, place: ReturnType<typeof institution>, more: object = {}) => ({
  ...base(slug),
  summary: "Resumen ficticio de prueba",
  name: `Trámite ficticio ${slug}`,
  requirements: ["Requisito ficticio"],
  steps: ["Paso ficticio"],
  schedule: null,
  cost: null,
  phone: null,
  email: null,
  website_url: "https://ejemplo.test/tramite",
  verified_on: "2026-12-22",
  place,
  category: { slug: "tramites" },
  district: null,
  procedure_topic: "identidad",
  modality: "presencial",
  ...more,
});

let tables: Record<string, unknown[]>;
let fails = false;
beforeEach(() => {
  vi.stubEnv("VITE_SUPABASE_URL", "https://ejemplo.test");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "clave-de-prueba");
  fails = false;
  Element.prototype.scrollIntoView = vi.fn();
  const uno = institution("uno");
  const dos = institution("dos", {
    institution_type: "educacion",
    location_verified_on: null,
    phone: null,
    opening_hours: null,
    featured_position: null,
    district: district("Amarilis", "amarilis"),
  });
  tables = {
    places: [dos, uno],
    services: [
      procedure("alfa", uno),
      procedure("beta", dos, { procedure_topic: "educacion", modality: null, steps: [] }),
    ],
    report_topics: [
      { kind: "correction", slug: "correccion-direccion", label: "Dirección incorrecta" },
      { kind: "correction", slug: "correccion-campana", label: "Campaña de salud vencida" },
    ],
  };
  vi.stubGlobal("fetch", async (input: string) => {
    const name = new URL(input).pathname.split("/").at(-1) ?? "";
    return fails ? Response.json({}, { status: 500 }) : Response.json(tables[name] ?? []);
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function show(component: () => React.ReactNode) {
  const router = createRouter({
    routeTree: createRootRoute({ component }),
    history: createMemoryHistory(),
  });
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <CityProvider>
        <RouterProvider router={router as never} />
      </CityProvider>
    </QueryClientProvider>,
  );
}
function Page({ start = {} }: { start?: ProcedureFilters }) {
  const [filters, setFilters] = useState<ProcedureFilters>(start);
  return <ProceduresPage filters={filters} onChange={setFilters} />;
}
const load = async () => splitDirectory(await fetchCityContent());

describe("página de trámites", () => {
  it("muestra trámites, instituciones, marcadores y leyenda", async () => {
    show(() => <Page />);
    expect(await screen.findByRole("heading", { name: "Trámites útiles" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Trámite ficticio alfa" })).toBeTruthy();
    // Solo la que tiene el punto comprobado llega al mapa; la otra sale en la lista y lo dice.
    expect(
      await screen.findByRole("button", { name: "Institución: Institución ficticia uno" }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Institución: Institución ficticia dos" }),
    ).toBeNull();
    expect(screen.getByText(LOCATION_PENDING)).toBeTruthy();
    const legend = screen.getByRole("list", { name: "Leyenda del mapa" });
    expect(legend.textContent).toBe("Municipalidad");
  });

  it("abre la ficha del marcador y Escape la cierra", async () => {
    show(() => <Page />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Institución: Institución ficticia uno" }),
    );
    const card = screen.getByRole("dialog", { name: "Institución ficticia uno" });
    expect(document.activeElement).toBe(card);
    for (const text of ["Jirón Ficticio 1", "Huánuco", "(062) 000-000"])
      expect(within(card).getByText(text)).toBeTruthy();
    expect(within(card).getByRole("link", { name: /Ver detalle/ })).toBeTruthy();
    fireEvent.keyDown(card, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("busca sin tildes y filtra por categoría, distrito e institución", async () => {
    show(() => <Page />);
    const search = await screen.findByRole("searchbox");
    await screen.findByRole("heading", { name: "Trámites útiles" });
    fireEvent.change(search, { target: { value: "tramite beta" } });
    expect(screen.queryByRole("link", { name: "Trámite ficticio alfa" })).toBeNull();
    // La institución aparece al buscar uno de sus trámites.
    expect(screen.getByRole("link", { name: "Institución ficticia dos" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Quitar filtros" }));

    fireEvent.click(screen.getByRole("button", { name: "Educación" }));
    expect(screen.queryByRole("link", { name: "Trámite ficticio alfa" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Todo" }));

    fireEvent.change(screen.getByLabelText("Institución"), { target: { value: "uno" } });
    expect(screen.queryByRole("link", { name: "Trámite ficticio beta" })).toBeNull();
    fireEvent.change(search, { target: { value: "zzz" } });
    expect(screen.getByText("No encontramos nada con estos filtros")).toBeTruthy();
    expectEmptyNotice("No encontramos nada con estos filtros", 2);
  });

  it("llama y lleva a la ruta solo con el destino", async () => {
    show(() => <Page />);
    const call = await screen.findByRole("link", { name: /Llamar a Institución ficticia uno/ });
    expect(call.getAttribute("href")).toBe("tel:062000000");
    const route = screen.getByRole("link", { name: /Cómo llegar a Institución ficticia uno/ });
    expect(route.getAttribute("href")).toBe(directionsUrl([-9.93, -76.24]));
    expect(route.getAttribute("href")).not.toContain("origin");
    expect(
      screen.queryByRole("link", { name: /Cómo llegar a Institución ficticia dos/ }),
    ).toBeNull();
  });

  it("pide la ubicación solo al pulsar y avisa si no se puede", async () => {
    const getCurrentPosition = vi.fn((_ok, fail) => fail());
    vi.stubGlobal(
      "navigator",
      Object.assign(Object.create(navigator), { geolocation: { getCurrentPosition } }),
    );
    show(() => <Page />);
    const button = await screen.findByRole("button", { name: "Usar mi ubicación" });
    expect(getCurrentPosition).not.toHaveBeenCalled();
    fireEvent.click(button);
    expect(await screen.findByText(/No pudimos ver tu ubicación/)).toBeTruthy();
  });

  it("tiene estado vacío y de error", async () => {
    tables = {};
    show(() => <Page />);
    expect(await screen.findByText("Estamos revisando el directorio")).toBeTruthy();
    cleanup();
    fails = true;
    show(() => <Page />);
    expect(await screen.findByRole("alert")).toBeTruthy();
  });
});

describe("fichas", () => {
  it("la institución enlaza su sitio, sus trámites y el aviso de error", async () => {
    const { institutions } = await load();
    show(() => <DetailPage item={institutions[0]!} />);
    const site = await screen.findByRole("link", { name: /Visitar sitio oficial/ });
    expect(site.getAttribute("href")).toBe("https://ejemplo.test/");
    expect(await screen.findByRole("link", { name: "Trámite ficticio alfa" })).toBeTruthy();
    const report = screen.getByRole("link", { name: "Reportar información incorrecta" });
    const search = new URL(report.getAttribute("href")!, "https://ejemplo.test").searchParams;
    expect(search.get("contenido")).toBe("/lugar/uno");
    expect(search.get("referencia")).toBe("Institución ficticia uno");
    expect(screen.getByText(/Verificado en la fuente oficial/)).toBeTruthy();
  });

  it("el trámite no completa lo que la fuente no dice", async () => {
    const { procedures } = await load();
    const beta = procedures.find(({ ref }) => ref === "beta")!;
    show(() => <DetailPage item={beta} />);
    await screen.findByRole("heading", { name: "Pasos" });
    // Quién, modalidad, costo, tiempo y pasos.
    expect(screen.getAllByText(NOT_STATED)).toHaveLength(5);
    expect(screen.getByText(new RegExp(LOCATION_PENDING))).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Cómo llegar/ })).toBeNull();
  });
});

describe("aviso de error", () => {
  it("trae la institución escrita y solo los motivos de este directorio", async () => {
    const search = reportSearchSchema.parse({
      tipo: "correccion",
      ambito: "tramites",
      contenido: "/lugar/uno",
      referencia: "Institución ficticia uno",
    });
    show(() => <ReportPage {...search} />);
    expect(await screen.findByDisplayValue("Institución ficticia uno")).toBeTruthy();
    expect(await screen.findByText("Dirección incorrecta")).toBeTruthy();
    expect(screen.queryByText("Campaña de salud vencida")).toBeNull();
  });
});

describe("reglas", () => {
  it("cada institución tiene un marcador y sus trámites no lo repiten", async () => {
    const { institutions, procedures } = await load();
    expect(institutions.map(({ ref }) => ref)).toEqual(["uno", "dos"]);
    expect(institutions.map(mapKind)).toEqual(["institution", "institution"]);
    expect(institutions[1]!.point).toBeNull();
    expect(procedures.map(mapKind)).toEqual([null, null]);
  });

  it("ordena por cercanía solo lo que tiene punto", async () => {
    const { institutions } = await load();
    expect(nearest(institutions, [-9.931, -76.24]).map(({ item }) => item.ref)).toEqual(["uno"]);
    expect(Math.round(distance([-9.93, -76.24], [-9.931, -76.24]))).toBe(111);
  });

  it("el panel fecha el punto y conserva el que no cambió", () => {
    const values = {
      official_url: "https://ejemplo.test/",
      source_url: null,
      phone: null,
      opening_hours: "8:00",
      verified_on: "2026-12-22",
      latitude: -9.93,
      longitude: -76.24,
    };
    const saved = withDetails("institutions", values, null as never) as Record<string, unknown>;
    expect(saved["place_type"]).toBe("institution");
    expect(saved["source_url"]).toBe("https://ejemplo.test/");
    expect(saved["location_verified_on"]).toBe("2026-12-22");
    const again = withDetails("institutions", { ...values, verified_on: "2026-12-30" }, {
      ...values,
      location_source: "OpenStreetMap",
      location_verified_on: "2026-12-22",
    } as never) as Record<string, unknown>;
    expect(again["location_source"]).toBe("OpenStreetMap");
    expect(again["location_verified_on"]).toBe("2026-12-22");
    expect(() =>
      withDetails("institutions", { ...values, phone: "1800", verified_on: null }, null as never),
    ).toThrow(/fecha/);
  });

  it("respeta los permisos y permite marcar como desactualizado", () => {
    for (const role of ["admin", "editor", "verifier", "analyst"] as const)
      expect(canOpen([role], "procedures")).toBe(true);
    expect(canOpen(["moderator"], "procedures")).toBe(false);
    expect(allowedTransitions(["admin"], "published", false, false, true)).toContain(
      "needs_update",
    );
    expect(allowedTransitions(["editor"], "in_review", false, false, true)).not.toContain(
      "approved",
    );
    for (const type of ["institutions", "procedures"] as const)
      expect(contentTypes[type].fields.some(({ label }) => /DNI|contraseña/i.test(label))).toBe(
        false,
      );
  });
});
