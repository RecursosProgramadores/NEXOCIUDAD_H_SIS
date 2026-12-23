// NC-AGENDA-001. Todos los datos son ficticios y solo existen en esta prueba.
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

import { AgendaDetails } from "@/components/nexociudad/agenda-detail";
import { AgendaPage } from "@/components/nexociudad/agenda-page";
import { CulturalFormPage } from "@/components/nexociudad/cultural-form-page";
import { CityProvider } from "@/components/nexociudad/shared";
import {
  agendaItems,
  emptyFilters,
  filterAgenda,
  formatClock,
  isChristmasSeason,
  occursOn,
  routeSummary,
  toIcs,
} from "@/lib/agenda";
import { toLimaDay } from "@/lib/calendar";
import { fetchCityContent, type CityItem } from "@/lib/city-content";
import { ALL_DISTRICTS } from "@/lib/district-choice";
import { mapItems } from "@/lib/map-items";
import { readRoute } from "@/lib/panel/content";
import { allowedTransitions, canOpen } from "@/lib/panel/permissions";

import { expectEmptyNotice } from "./heading-order";

const now = Date.now();
const day = 86_400_000;
const iso = (offset: number) => new Date(now + offset).toISOString();
const group = {
  slug: "cuadrilla-ficticia",
  name: "Cuadrilla Ficticia de Prueba",
  summary: "Agrupación inventada para las pruebas.",
  organizer: "Junta ficticia",
};
const base = {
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
  group: null,
};
/** Dos fechas de la misma cuadrilla, una modificada, una cancelada y una de varios días. */
const events = [
  {
    ...base,
    slug: "cuadrilla-fecha-1",
    title: "Presentación ficticia uno",
    starts_at: iso(2 * day),
    status: "published",
    event_type: "cuadrilla",
    confirmation: "confirmed",
    district: { name: "Huánuco" },
    group,
    start_point: "Plaza ficticia",
    route_stops: ["Jr. Uno"],
    end_point: "Iglesia ficticia",
    start_latitude: -9.93,
    start_longitude: -76.24,
    end_latitude: -9.931,
    end_longitude: -76.241,
    route_path: [
      [-9.93, -76.24],
      [-9.931, -76.241],
    ],
    location_verified_on: "2026-12-01",
  },
  {
    ...base,
    slug: "cuadrilla-fecha-2",
    title: "Presentación ficticia dos",
    starts_at: iso(3 * day),
    status: "published",
    event_type: "cuadrilla",
    confirmation: "changed",
    change_note: "Cambio ficticio de hora",
    district: { name: "Amarilis" },
    group,
    start_point: "Parque ficticio",
    // Coordenadas sin comprobar: no deben llegar al mapa.
    start_latitude: -9.94,
    start_longitude: -76.25,
    location_verified_on: null,
  },
  {
    ...base,
    slug: "concierto-cancelado",
    title: "Concierto ficticio",
    starts_at: iso(4 * day),
    status: "cancelled",
    event_type: "concierto",
    confirmation: "cancelled",
    change_note: "Motivo ficticio",
    district: { name: "Huánuco" },
  },
  {
    ...base,
    slug: "feria-larga",
    title: "Feria ficticia larga",
    starts_at: iso(day),
    ends_at: iso(4 * day),
    all_day: true,
    status: "published",
    event_type: "feria",
    confirmation: "pending_confirmation",
    district: null,
  },
];
let rows: Record<string, unknown[]>;
const calls: { url: URL; body?: unknown }[] = [];

beforeEach(() => {
  vi.stubEnv("VITE_SUPABASE_URL", "https://ejemplo.test");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "clave-de-prueba");
  rows = {
    events,
    citizen_reports: [],
    road_closures: [],
    publications: [],
    services: [],
    places: [],
  };
  calls.length = 0;
  vi.stubGlobal("fetch", async (input: string, init?: RequestInit) => {
    const url = new URL(input);
    calls.push({ url, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    const name = url.pathname.split("/").at(-1) ?? "";
    if (name === "submit_cultural_activity")
      return Response.json("00000000-0000-4000-8000-0000000000aa");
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

const load = async () => agendaItems(await fetchCityContent());
const find = (items: CityItem[], ref: string) => items.find((item) => item.ref === ref)!;

describe("Datos de la agenda", () => {
  it("pide publicado y cancelado, nunca borradores", async () => {
    await load();
    const query = calls.find((call) => call.url.pathname.endsWith("/events"))!.url;
    expect(query.searchParams.get("status")).toBe("in.(published,cancelled)");
    expect(query.searchParams.get("select")).toContain("group:cultural_groups(");
  });

  it("cada fecha de una cuadrilla es una actividad aparte", async () => {
    const items = await load();
    const own = items.filter((item) => item.agenda?.group?.slug === group.slug);
    expect(own.map((item) => item.ref)).toEqual(["cuadrilla-fecha-1", "cuadrilla-fecha-2"]);
    expect(own.every(isChristmasSeason)).toBe(
      own.every((item) => ["12", "01"].includes(item.days.first.slice(5, 7))),
    );
  });

  it("solo usa coordenadas y recorridos comprobados", async () => {
    const items = await load();
    const verified = find(items, "cuadrilla-fecha-1");
    expect(verified.point).toEqual([-9.93, -76.24]);
    expect(verified.agenda?.end).toEqual([-9.931, -76.241]);
    expect(verified.agenda?.route).toHaveLength(2);
    const unchecked = find(items, "cuadrilla-fecha-2");
    expect(unchecked.point).toBeNull();
    expect(unchecked.agenda?.route).toBeNull();
    expect(mapItems(items, now).map((item) => item.ref)).toContain("cuadrilla-fecha-2");
  });

  it("lo cancelado queda rotulado como cancelado", async () => {
    const cancelled = find(await load(), "concierto-cancelado");
    expect(cancelled.agenda?.cancelled).toBe(true);
    expect(cancelled.agenda?.confirmation).toBe("cancelled");
    expect(cancelled.agenda?.changeNote).toBe("Motivo ficticio");
  });

  it("una actividad de varios días ocupa cada día y los filtros combinan", async () => {
    const items = await load();
    const long = find(items, "feria-larga") as (typeof items)[number];
    expect(occursOn(long, toLimaDay(now + 2 * day))).toBe(true);
    expect(occursOn(long, toLimaDay(now + 6 * day))).toBe(false);
    const inAmarilis = filterAgenda(items, { ...emptyFilters, district: "Amarilis" });
    // La de toda la ciudad sale en cualquier distrito.
    expect(inAmarilis.map((item) => item.ref)).toEqual(["feria-larga", "cuadrilla-fecha-2"]);
    expect(filterAgenda(items, { ...emptyFilters, type: "concierto" })).toHaveLength(1);
    expect(filterAgenda(items, { ...emptyFilters, q: "iglesia ficticia" })).toHaveLength(1);
    expect(filterAgenda(items, { ...emptyFilters, district: ALL_DISTRICTS })).toHaveLength(4);
    expect(routeSummary(find(items, "cuadrilla-fecha-1"))).toBe(
      "Plaza ficticia → Jr. Uno → Iglesia ficticia",
    );
  });

  it("escribe la hora como en Perú", () => {
    expect(formatClock("2026-12-21T23:00:00Z")).toBe("6:00 p. m.");
    expect(formatClock("2026-12-21T05:30:00Z")).toBe("12:30 a. m.");
  });

  it("arma un .ics válido, con estado y sin cortar caracteres", async () => {
    const items = await load();
    const ics = toIcs(find(items, "cuadrilla-fecha-1"), "https://nexociudad.test/evento/x", 0);
    expect(ics).toContain("BEGIN:VEVENT");
    expect(ics).toContain("STATUS:CONFIRMED");
    expect(ics).toMatch(/DTSTART:\d{8}T\d{6}Z/);
    expect(ics.split("\r\n").every((line) => new TextEncoder().encode(line).length <= 75)).toBe(
      true,
    );
    const cancelled = toIcs(find(items, "concierto-cancelado"), "https://x.test", 0);
    expect(cancelled).toContain("STATUS:CANCELLED");
    expect(cancelled).toContain("SUMMARY:CANCELADA · Concierto ficticio");
    const allDay = toIcs(find(items, "feria-larga"), "https://x.test", 0);
    expect(allDay).toContain("DTSTART;VALUE=DATE:");
    expect(allDay).toContain("STATUS:TENTATIVE");
  });
});

describe("Página de agenda", () => {
  it("muestra estados, la cuadrilla en Navidad y la ubicación pendiente", async () => {
    renderPage(<AgendaPage />);
    const list = await screen.findByRole("heading", { name: "Próximas actividades" });
    expect(list).toBeInTheDocument();
    const card = (name: string) => screen.getByRole("article", { name }) as HTMLElement;
    await screen.findByRole("article", { name: "Concierto ficticio" });
    const cancelled = card("Concierto ficticio");
    expect(within(cancelled).getByText("Cancelada")).toBeInTheDocument();
    expect(within(cancelled).getByText("Motivo ficticio")).toBeInTheDocument();
    expect(within(cancelled).queryByRole("button", { name: /Añadir al calendario/ })).toBeNull();
    const changed = card("Presentación ficticia dos");
    expect(within(changed).getByText("Modificada")).toBeInTheDocument();
    expect(within(changed).getByText("Cambio ficticio de hora")).toBeInTheDocument();
    expect(within(changed).getByText("Ubicación pendiente de verificación")).toBeInTheDocument();
    const confirmed = card("Presentación ficticia uno");
    expect(within(confirmed).getByText("Fecha confirmada")).toBeInTheDocument();
    expect(within(confirmed).getByText("Recorrido comprobado en el mapa")).toBeInTheDocument();
    expect(within(confirmed).getByRole("link", { name: /Ver detalle/ })).toHaveAttribute(
      "href",
      "/evento/cuadrilla-fecha-1",
    );
    expect(within(card("Feria ficticia larga")).getByText("Fecha por confirmar")).toBeVisible();
  });

  it("los filtros y la búsqueda reducen la lista y lo anuncian", async () => {
    renderPage(<AgendaPage />);
    await screen.findByRole("article", { name: "Concierto ficticio" });
    fireEvent.change(screen.getByLabelText("Tipo de actividad"), {
      target: { value: "cuadrilla" },
    });
    expect(screen.getByRole("status", { name: "" })).toHaveTextContent(
      "2 actividades con estos filtros",
    );
    expect(screen.queryByRole("article", { name: "Concierto ficticio" })).toBeNull();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "nada que coincida" } });
    expect(screen.getByText("Nada con estos filtros")).toBeInTheDocument();
    expectEmptyNotice("Nada con estos filtros", 3);
    fireEvent.click(screen.getByRole("button", { name: "Quitar filtros" }));
    expect(await screen.findAllByRole("article")).toHaveLength(4);
  });

  it("el calendario semanal y mensual marcan los días y filtran al elegir uno", async () => {
    const { container } = renderPage(<AgendaPage />);
    await screen.findByRole("article", { name: "Concierto ficticio" });
    const target = toLimaDay(now + 2 * day);
    fireEvent.click(screen.getByRole("button", { name: "Semana" }));
    expect(screen.getByRole("button", { name: "Semana" })).toHaveAttribute("aria-pressed", "true");
    // Si la fecha cae en la semana siguiente, se avanza.
    if (!container.querySelector(`.nc-agenda-grid time[datetime="${target}"]`))
      fireEvent.click(screen.getByRole("button", { name: "Ver semana siguiente" }));
    const cell = container
      .querySelector(`.nc-agenda-grid time[datetime="${target}"]`)!
      .closest(".nc-agenda-day") as HTMLElement;
    // Ese día: la cuadrilla y la feria de varios días.
    expect(cell.querySelectorAll(".nc-agenda-chip")).toHaveLength(2);
    const dayButton = within(cell).getByRole("button");
    expect(dayButton).toHaveAccessibleName(/2 actividades/);
    fireEvent.click(dayButton);
    expect(dayButton).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByRole("article")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Ver todas" }));
    expect(screen.getAllByRole("article")).toHaveLength(4);
    fireEvent.click(screen.getByRole("button", { name: "Mes" }));
    expect(container.querySelectorAll(".nc-agenda-weekday")).toHaveLength(7);
  });

  it("agrupa las fechas de la cuadrilla en Navidad en Huánuco", async () => {
    renderPage(<AgendaPage />);
    const section = await screen.findByRole("region", { name: /Navidad en Huánuco/ });
    const month = toLimaDay(now).slice(5, 7);
    if (month === "12" || month === "01") {
      await within(section).findByRole("heading", { name: group.name });
      const dates = within(section)
        .getAllByRole("link")
        .filter((link) => link.getAttribute("href")?.startsWith("/evento/"));
      expect(dates).toHaveLength(2);
    } else {
      expect(within(section).getByText(/Aún no hay presentaciones verificadas/)).toBeVisible();
    }
  });

  it("sin actividades invita a registrar una, y un fallo se puede reintentar", async () => {
    rows["events"] = [];
    renderPage(<AgendaPage />);
    expect(await screen.findByText("Todavía no hay actividades publicadas")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /Registrar una/ }).length).toBeGreaterThan(0);
    cleanup();
    vi.stubGlobal("fetch", async () => Response.json({ message: "x" }, { status: 500 }));
    renderPage(<AgendaPage />);
    expect(await screen.findByRole("button", { name: "Reintentar" })).toBeInTheDocument();
  });

  it("«Añadir al calendario» descarga un .ics sin servicios externos", async () => {
    const created: Blob[] = [];
    vi.stubGlobal(
      "URL",
      Object.assign(URL, {
        createObjectURL: (blob: Blob) => {
          created.push(blob);
          return "blob:prueba";
        },
        revokeObjectURL: () => undefined,
      }),
    );
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    renderPage(<AgendaPage />);
    fireEvent.click(
      await screen.findByRole("button", {
        name: "Añadir al calendario: Presentación ficticia uno",
      }),
    );
    expect(click).toHaveBeenCalled();
    expect(created[0]?.type).toContain("text/calendar");
    const text = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsText(created[0]!);
    });
    expect(text).toContain("UID:cuadrilla-fecha-1@nexociudad.pe");
    click.mockRestore();
  });
});

describe("Ficha de la actividad", () => {
  it("muestra recorrido, cambios y ubicación pendiente", async () => {
    const items = await load();
    const unchecked = find(items, "cuadrilla-fecha-2");
    renderPage(<AgendaDetails item={unchecked} agenda={unchecked.agenda!} />);
    expect(await screen.findByText("Qué cambió:")).toBeInTheDocument();
    expect(screen.getByText(/Ubicación pendiente de verificación/)).toBeInTheDocument();
    cleanup();
    const verified = find(items, "cuadrilla-fecha-1");
    renderPage(<AgendaDetails item={verified} agenda={verified.agenda!} />);
    const route = await screen.findByRole("list");
    expect(
      within(route)
        .getAllByRole("listitem")
        .map((li) => li.textContent),
    ).toEqual([
      expect.stringContaining("Plaza ficticia"),
      expect.stringContaining("Jr. Uno"),
      expect.stringContaining("Iglesia ficticia"),
    ]);
    expect(screen.getByRole("region", { name: /Mapa de Huánuco/ })).toBeInTheDocument();
  });
});

describe("Panel de eventos", () => {
  it("solo los eventos publicados se cancelan o finalizan, y solo con verificador", () => {
    expect(allowedTransitions(["verifier"], "published", false, true)).toEqual([
      "cancelled",
      "finished",
      "archived",
    ]);
    expect(allowedTransitions(["verifier"], "published", false, false)).toEqual(["archived"]);
    expect(allowedTransitions(["editor"], "published", true, true)).toEqual([]);
    expect(allowedTransitions(["admin"], "cancelled", false, true)).toEqual(["archived", "draft"]);
    expect(allowedTransitions(["editor"], "draft", true, true)).toContain("in_review");
    expect(allowedTransitions(["editor"], "in_review", true, true)).not.toContain("approved");
  });

  it("las cuadrillas tienen su módulo y el público no entra", () => {
    expect(canOpen(["editor"], "groups")).toBe(true);
    expect(canOpen(["moderator"], "groups")).toBe(false);
    expect(canOpen([], "events")).toBe(false);
  });

  it("el trazado exige puntos válidos y nunca inventa uno", () => {
    expect(readRoute("")).toBeNull();
    expect(readRoute("-9.93, -76.24\n-9.931 -76.241")).toEqual([
      [-9.93, -76.24],
      [-9.931, -76.241],
    ]);
    expect(() => readRoute("-9.93, -76.24")).toThrow("al menos dos puntos");
    expect(() => readRoute("-9.93, x\n1, 2")).toThrow();
  });
});

describe("Registro ciudadano", () => {
  it("pide solo lo necesario, exige autorización y envía a revisión sin publicar", async () => {
    rows["districts"] = [{ slug: "huanuco", name: "Huánuco" }];
    renderPage(<CulturalFormPage />);
    const submit = await screen.findByRole("button", { name: /Enviar para revisión/ });
    expect(submit).toBeDisabled();
    await waitFor(() =>
      expect(screen.getByRole("option", { name: "Huánuco" })).toBeInTheDocument(),
    );
    const fill = (label: RegExp, value: string) =>
      fireEvent.change(screen.getByLabelText(label), { target: { value } });
    fill(/^Nombre de la cuadrilla/, "Cuadrilla ficticia");
    fill(/^Persona u organización/, "Junta ficticia");
    fill(/^Distrito/, "huanuco");
    fill(/^Fecha/, "2027-12-21");
    fill(/^Hora de inicio/, "18:00");
    fill(/^Punto de inicio/, "Plaza ficticia");
    fill(/^Descripción/, "Descripción ficticia de una presentación de prueba.");
    fireEvent.click(screen.getByRole("checkbox", { name: /Autorizo a NexoCiudad/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /política de privacidad/ }));
    expect(submit).toBeEnabled();
    // Solo nombre y teléfono; sin correo, fuente ni video.
    expect(screen.queryByLabelText(/^Correo/)).toBeNull();
    expect(screen.queryByLabelText(/^Fuente/)).toBeNull();
    expect(screen.queryByLabelText(/^Video/)).toBeNull();
    fill(/^Nombre \*/, "Persona ficticia");
    fill(/^Teléfono/, "999000111");
    fireEvent.click(submit);
    expect(await screen.findByText("Gracias. El equipo la revisará.")).toBeInTheDocument();
    const sent = calls.find((call) => call.url.pathname.endsWith("submit_cultural_activity"));
    expect(sent?.body).toMatchObject({
      p_group_name: "Cuadrilla ficticia",
      p_publish_consent: true,
      p_starts_at: "2027-12-21T23:00:00.000Z",
      p_contact_phone: "999000111",
      p_contact_email: null,
      p_source_url: null,
      p_video_url: null,
    });
  });
});
