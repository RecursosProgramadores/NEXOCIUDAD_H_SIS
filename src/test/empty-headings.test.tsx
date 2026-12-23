// Cada página sin nada publicado: su aviso lleva el nivel que le toca y no se salta ninguno.
// Va en h2 si cuelga del título de la página, y en h3 si su sección ya tiene título propio.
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

import { AgendaPage } from "@/components/nexociudad/agenda-page";
import { AlertsPage } from "@/components/nexociudad/alerts-page";
import { CommercePage } from "@/components/nexociudad/commerce-page";
import { CommunityPage } from "@/components/nexociudad/community-page";
import { CulturePage } from "@/components/nexociudad/culture-page";
import { EducationPage } from "@/components/nexociudad/education-page";
import { FollowUpPage } from "@/components/nexociudad/follow-up-page";
import { HealthPage } from "@/components/nexociudad/health-page";
import { HomePage } from "@/components/nexociudad/home-page";
import { JobsPage } from "@/components/nexociudad/jobs-page";
import { MapPage } from "@/components/nexociudad/map-page";
import { NegritosPage } from "@/components/nexociudad/negritos-page";
import { NewsPage } from "@/components/nexociudad/news-page";
import { CategoryPage, SearchPage, ServicesPage } from "@/components/nexociudad/pages";
import { PowerPage } from "@/components/nexociudad/power-page";
import { ProceduresPage } from "@/components/nexociudad/procedures-page";
import { SecurityPage } from "@/components/nexociudad/security-page";
import { CityProvider } from "@/components/nexociudad/shared";
import { TourismPage } from "@/components/nexociudad/tourism-page";
import { TrafficPage } from "@/components/nexociudad/traffic-page";
import { WorksPage } from "@/components/nexociudad/works-page";

import { expectEmptyNotice, headingJumps } from "./heading-order";

const TOKEN = "00000000-0000-4000-8000-0000000000aa";
const none = { filters: {}, onChange: () => {} };

beforeEach(() => {
  vi.stubEnv("VITE_SUPABASE_URL", "https://ejemplo.test");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "clave-de-prueba");
  vi.stubGlobal("fetch", async (input: string) =>
    Response.json(String(input).includes("/rpc/get_participation") ? null : []),
  );
});
afterEach(() => {
  cleanup();
  window.location.hash = "";
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function show(page: ReactNode) {
  const router = createRouter({
    routeTree: createRootRoute({ component: () => page }),
    history: createMemoryHistory({ initialEntries: ["/"] }),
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

const pages: [name: string, page: ReactNode, notice: string, level: 2 | 3][] = [
  ["Noticias", <NewsPage />, "Aún no hay noticias publicadas", 2],
  ["Eventos y cultura", <CulturePage />, "Aún no hay contenido", 2],
  ["Educación", <EducationPage {...none} />, "Todavía no hay oportunidades publicadas", 2],
  ["Empleos", <JobsPage {...none} />, "Todavía no hay oportunidades vigentes", 2],
  ["Trámites", <ProceduresPage {...none} />, "Estamos revisando el directorio", 2],
  ["Turismo", <TourismPage {...none} />, "Todavía no hay lugares publicados", 2],
  ["Búsqueda", <SearchPage query="semáforo" />, "No encontramos coincidencias", 2],
  ["Agenda", <AgendaPage />, "Todavía no hay actividades publicadas", 3],
  ["Comunidad", <CommunityPage {...none} />, "Todavía no hay participaciones publicadas", 3],
  ["Inicio", <HomePage />, "No hay cierres de calle ni alertas publicadas", 3],
  ["Mapa", <MapPage />, "Todavía no hay nada publicado", 3],
  ["Ruta de los Negritos", <NegritosPage />, "Estamos confirmando las primeras fichas", 3],
  ["Servicios", <ServicesPage />, "Aún no hay servicios publicados", 3],
  ["Una categoría", <CategoryPage slug="agua" />, "Aún no hay contenido", 3],
];

describe("Encabezados sin nada publicado", () => {
  it.each(pages)("%s", async (_name, page, notice, level) => {
    show(page);
    await screen.findByText(notice);
    expectEmptyNotice(notice, level);
  });

  // Estas lo dicen sin un aviso de lista vacía.
  it.each<[string, ReactNode, string | RegExp]>([
    ["Alertas", <AlertsPage {...none} />, "No hay alertas oficiales publicadas"],
    ["Comercio", <CommercePage {...none} />, /abre con los primeros negocios/],
    ["Electricidad", <PowerPage {...none} />, "No hay cortes confirmados ahora"],
    ["Obras", <WorksPage {...none} />, "Aún no hay obras publicadas"],
    ["Salud", <HealthPage {...none} />, /no hay campañas con fecha confirmada/],
    ["Seguridad", <SecurityPage {...none} />, /No hay alertas ni comunicados oficiales/],
    ["Tránsito", <TrafficPage {...none} />, /No tenemos incidencias comprobadas/],
  ])("%s", async (_name, page, text) => {
    show(page);
    await screen.findByText(text);
    expect(headingJumps()).toEqual([]);
  });
});

describe("Encabezados al buscar algo que no está", () => {
  it.each<[string, ReactNode, string]>([
    ["Educación", <EducationPage {...none} />, "No encontramos nada con estos filtros"],
    ["Electricidad", <PowerPage {...none} />, "Nada con estos filtros"],
    ["Salud", <HealthPage {...none} />, "No encontramos nada con estos filtros"],
    ["Seguridad", <SecurityPage {...none} />, "No encontramos nada con estos filtros"],
    ["Trámites", <ProceduresPage {...none} />, "Estamos revisando el directorio"],
  ])("%s", async (_name, page, notice) => {
    show(page);
    fireEvent.change(await screen.findByRole("searchbox"), { target: { value: "zzzz" } });
    await screen.findByText(notice);
    expectEmptyNotice(notice, 2);
  });

  it("Seguimiento con un código desconocido", async () => {
    window.location.hash = TOKEN;
    show(<FollowUpPage />);
    await screen.findByText("No encontramos ningún envío con ese enlace");
    expectEmptyNotice("No encontramos ningún envío con ese enlace", 2);
  });
});
