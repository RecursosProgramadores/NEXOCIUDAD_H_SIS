// NC-ALERTAS-001. Avisos, zonas y entidades ficticias: solo existen en esta prueba.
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

import { AlertsPage } from "@/components/nexociudad/alerts-page";
import { DetailPage } from "@/components/nexociudad/detail-page";
import { CityProvider } from "@/components/nexociudad/shared";
import {
  ALERT_NOTICE,
  alertPhones,
  alertSearchSchema,
  alertState,
  alertTone,
  DANGER_NOTICE,
  isAlert,
  isOpenAlert,
  NO_ALERT_POINT,
  splitAlerts,
  type AlertFilters,
  type AlertItem,
} from "@/lib/alerts";
import { fetchCityContent, fetchNews } from "@/lib/city-content";
import { isActiveNow, isCurrent, mapItems, mapKind, stateLabel } from "@/lib/map-items";
import { contentTypes, withDetails } from "@/lib/panel/content";
import { toPanelError } from "@/lib/panel/errors";
import { canEditContent, canOpen } from "@/lib/panel/permissions";

import { expectEmptyNotice } from "./heading-order";

const HOUR = 3_600_000;
// Una sola hora base: si cambia el milisegundo entre dos filas, cambia su orden.
const START = Date.now();
const from = (hours: number) => new Date(START + hours * HOUR).toISOString();
const row = (slug: string, more: object = {}) => ({
  verification: "official",
  source_url: "https://www.gob.pe/ficticio",
  source: null,
  updated_at: from(-1),
  published_at: from(-3),
  slug,
  title: `Aviso ficticio ${slug}`,
  summary: "Resumen ficticio de prueba",
  kind: "editorial",
  occurred_at: from(-10),
  expires_at: from(30),
  verified_on: "2026-12-22",
  checked_at: from(-1),
  category: { slug: "alertas" },
  district: { name: "Huánuco" },
  institution: "Entidad Ficticia Uno",
  affected_area: "Zona ficticia norte",
  advice: "Consejo ficticio de prueba",
  latitude: null,
  longitude: null,
  location_verified_on: null,
  alert_type: "meteorologica",
  alert_level: "importante",
  level_basis: "Aviso ficticio de nivel naranja",
  alert_state: "active",
  issued_at: "2026-12-20T05:00:00Z",
  close_condition: null,
  closed_at: null,
  ...more,
});
const placed = { latitude: -9.93, longitude: -76.24, location_verified_on: "2026-12-22" };

let publications: object[];
let asked: string[];
let fails = false;
beforeEach(() => {
  vi.stubEnv("VITE_SUPABASE_URL", "https://ejemplo.test");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "clave-de-prueba");
  Element.prototype.scrollIntoView = vi.fn();
  fails = false;
  asked = [];
  publications = [
    row("vigente", placed),
    row("grave", {
      alert_level: "critica",
      alert_type: "hidrologica",
      edited_at: from(-1),
      district: { name: "Amarilis" },
      institution: "Entidad Ficticia Dos",
    }),
    row("futura", { occurred_at: from(20), alert_level: "critica" }),
    row("resuelta", { alert_state: "resolved", closed_at: from(-2), expires_at: from(700) }),
    row("cancelada", { alert_state: "cancelled", closed_at: from(-4), expires_at: from(700) }),
    row("vencida", { occurred_at: from(-50), expires_at: from(-1) }),
    row("abierta", {
      alert_type: "vial",
      alert_level: "alta",
      close_condition: "Hasta que reabran la vía ficticia",
      district: null,
    }),
  ];
  vi.stubGlobal("fetch", async (input: string) => {
    asked.push(decodeURIComponent(input));
    const name = new URL(input).pathname.split("/").at(-1);
    return fails
      ? Response.json({}, { status: 500 })
      : Response.json(name === "publications" ? publications : []);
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
function Page({ start = {} }: { start?: AlertFilters }) {
  const [filters, setFilters] = useState<AlertFilters>(start);
  return <AlertsPage filters={filters} onChange={setFilters} />;
}
const titles = (section?: HTMLElement) =>
  (section ? within(section) : screen)
    .queryAllByRole("heading", { level: 3, name: /^Aviso ficticio/ })
    .map(({ textContent }) => textContent!.replace("Aviso ficticio ", ""));
const section = async (name: string) =>
  (await screen.findByRole("heading", { level: 2, name })).closest("section")!;
const load = async () => {
  const items = (await fetchCityContent()).filter(isAlert);
  return Object.fromEntries(items.map((item) => [item.ref, item])) as Record<string, AlertItem>;
};

describe("Estado de una alerta", () => {
  it("distingue vigente, próxima, actualizada, resuelta, cancelada y vencida", async () => {
    const alerts = await load();
    const now = Date.now();
    expect(
      ["vigente", "futura", "grave", "resuelta", "cancelada", "vencida"].map((ref) =>
        alertState(alerts[ref]!, now),
      ),
    ).toEqual(["active", "upcoming", "updated", "resolved", "cancelled", "expired"]);
    expect(isOpenAlert(alerts["vencida"]!, now)).toBe(false);
    expect(isOpenAlert(alerts["resuelta"]!, now)).toBe(false);
  });

  it("ordena por el nivel de la fuente y separa lo cerrado", async () => {
    const { open, closed } = splitAlerts(Object.values(await load()), Date.now());
    expect(open.map(({ ref }) => ref)).toEqual(["grave", "abierta", "vigente", "futura"]);
    expect(closed.map(({ ref }) => ref).sort()).toEqual(["cancelada", "resuelta"]);
  });

  it("cada familia tiene su color, y la gravedad manda", () => {
    expect(alertTone({ type: "meteorologica", level: "preventiva" })).toBe("prevent");
    expect(alertTone({ type: "vial", level: "importante" })).toBe("important");
    expect(alertTone({ type: "servicio", level: "importante" })).toBe("service");
    expect(alertTone({ type: "servicio", level: "alta" })).toBe("high");
    expect(alertTone({ type: "comunicado", level: "preventiva" })).toBe("info");
  });

  it("al mapa solo llegan las alertas abiertas y con punto comprobado", async () => {
    const alerts = await load();
    const now = Date.now();
    expect(mapKind(alerts["vigente"]!)).toBe("alert");
    expect(mapKind(alerts["resuelta"]!)).toBeNull();
    expect(isCurrent(alerts["vencida"]!, now)).toBe(false);
    expect(mapItems([alerts["vencida"]!], now)).toEqual([]);
    expect(alerts["grave"]!.point).toBeNull();
    expect(isActiveNow(alerts["futura"]!, now)).toBe(false);
    expect(stateLabel(alerts["vigente"]!, now)).toBe("Activa");
  });

  it("no sale en Noticias", async () => {
    expect((await load())["vigente"]!.news?.isNews).toBe(false);
    asked = [];
    await fetchNews();
    expect(asked[0]).toContain("alert_type=is.null");
  });
});

describe("Página de alertas", () => {
  it("nunca muestra como activa una alerta vencida o cerrada", async () => {
    show(() => <Page />);
    expect(titles(await section("Alertas activas"))).toEqual([
      "grave",
      "abierta",
      "vigente",
      "futura",
    ]);
    expect(titles(await section("Alertas resueltas"))).toEqual(["resuelta", "cancelada"]);
    expect(screen.queryByText("Aviso ficticio vencida")).toBeNull();
    expect(screen.getByText(ALERT_NOTICE)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "4 alertas oficiales" })).toBeInTheDocument();
  });

  it("combina filtros y se pueden quitar", async () => {
    show(() => <Page start={{ gravedad: "critica" }} />);
    await section("Alertas activas");
    expect(titles()).toEqual(["grave", "futura"]);
    fireEvent.change(screen.getByRole("combobox", { name: "Estado" }), {
      target: { value: "actualizadas" },
    });
    expect(titles()).toEqual(["grave"]);
    fireEvent.change(screen.getByRole("combobox", { name: "Institución" }), {
      target: { value: "entidad-ficticia-uno" },
    });
    expect(screen.getByText("Ninguna alerta con estos filtros")).toBeInTheDocument();
    expectEmptyNotice("Ninguna alerta con estos filtros", 2);
    fireEvent.click(screen.getByRole("button", { name: "Quitar filtros" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Estado" }), {
      target: { value: "canceladas" },
    });
    expect(titles()).toEqual(["cancelada"]);
  });

  it("al filtrar por distrito conserva las que abarcan varias zonas, y busca sin tildes", async () => {
    show(() => <Page start={{ distrito: "amarilis" }} />);
    await section("Alertas activas");
    expect(titles()).toEqual(["grave", "abierta"]);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "vial" } });
    expect(titles()).toEqual(["abierta"]);
  });

  it("solo ofrece el mapa si el punto está comprobado, y lo dice si falta", async () => {
    show(() => <Page />);
    await section("Alertas activas");
    expect(
      screen.getByRole("button", { name: "Ver en el mapa: Aviso ficticio vigente" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Ver en el mapa: Aviso ficticio grave/ }),
    ).toBeNull();
    const card = screen
      .getByRole("heading", { level: 3, name: "Aviso ficticio grave" })
      .closest("article")!;
    expect(within(card).getByText(NO_ALERT_POINT)).toBeInTheDocument();
    expect(within(card).getByRole("link", { name: /Fuente oficial/ })).toHaveAttribute(
      "href",
      "https://www.gob.pe/ficticio",
    );
    expect(
      screen.getByText("3 alertas no están en el mapa: su ubicación no está disponible."),
    ).toBeInTheDocument();
  });

  it("sin alertas no afirma que no haya riesgo", async () => {
    publications = [];
    show(() => <Page />);
    expect(
      await screen.findByRole("heading", { name: "No hay alertas oficiales publicadas" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/No significa que no haya riesgo/)).toBeInTheDocument();
    expect(screen.queryByRole("searchbox")).toBeNull();
    // Fondo y texto propios: dentro de un banner oscuro no hereda el blanco.
    expect(screen.getByRole("link", { name: "Ver fuentes oficiales" })).toHaveClass(
      "bg-background",
      "text-foreground",
    );
    expect(await section("Recomendaciones oficiales")).toBeInTheDocument();
  });

  it("si la base no responde lo dice, sin anunciar calma, y deja los teléfonos", async () => {
    fails = true;
    show(() => <Page />);
    expect(await screen.findByRole("button", { name: "Reintentar" })).toBeInTheDocument();
    expect(screen.queryByText("No hay alertas oficiales publicadas")).toBeNull();
    expect(screen.getByRole("link", { name: /Llamar al 116/ })).toBeInTheDocument();
  });

  it("el reporte ciudadano se anuncia como pendiente de verificar", async () => {
    show(() => <Page />);
    await section("Alertas activas");
    expect(screen.getByText(/reporte ciudadano pendiente de verificación/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Sugerir una incidencia/ })).toHaveAttribute(
      "href",
      "/reportar?tipo=reporte&tema=desastres",
    );
  });

  it("descarta filtros inventados en la dirección", () => {
    expect(alertSearchSchema.parse({ gravedad: "apocalipsis", aviso: "x" })).toEqual({});
  });
});

describe("Ficha de una alerta", () => {
  it("destaca a quién llamar mientras siga abierta y muestra el sustento", async () => {
    const alerts = await load();
    show(() => <DetailPage item={alerts["abierta"]!} />);
    expect(await screen.findByText(DANGER_NOTICE)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /110/ })).toHaveAttribute("href", "tel:110");
    expect(screen.getByText("Hasta que reabran la vía ficticia")).toBeInTheDocument();
    expect(screen.getByText("Aviso ficticio de nivel naranja")).toBeInTheDocument();
    expect(screen.queryByText("Toda la ciudad")).toBeNull();
  });

  it("una resuelta no pide llamar", async () => {
    const alerts = await load();
    show(() => <DetailPage item={alerts["resuelta"]!} />);
    expect(await screen.findByText("Resuelta")).toBeInTheDocument();
    expect(screen.queryByText(DANGER_NOTICE)).toBeNull();
  });

  it("elige los teléfonos según el tipo", () => {
    expect(alertPhones("incendio").map(({ number }) => number)).toEqual(["116", "115"]);
    expect(alertPhones("geologica")[0]!.number).toBe("115");
  });
});

describe("Panel de alertas", () => {
  const values = {
    title: "Aviso ficticio",
    institution: "SENAMHI",
    issued_at: "2026-12-20",
    occurred_at: "2026-12-21T05:00:00.000Z",
    expires_at: "2026-12-24T05:00:00.000Z",
    close_condition: null,
    documents: [],
    latitude: null,
    longitude: null,
  };
  it("pide fecha de fin o condición de cierre, y en orden", () => {
    expect(() => withDetails("alerts", { ...values, expires_at: null }, undefined)).toThrow(
      /condición de cierre/,
    );
    expect(() =>
      withDetails("alerts", { ...values, expires_at: values.occurred_at }, undefined),
    ).toThrow(/posterior/);
    expect(
      withDetails(
        "alerts",
        { ...values, expires_at: null, close_condition: "Hasta nuevo aviso oficial" },
        undefined,
      ),
    ).toMatchObject({ issued_at: "2026-12-20T05:00:00.000Z", origin: "institution" });
  });

  it("explica los rechazos de la base", () => {
    const text = (name: string) =>
      toPanelError({ code: "23514", message: `violates constraint "${name}"` }).message;
    expect(text("publications_alert_official")).toMatch(/fuente oficial/);
    expect(text("publications_alert_unique")).toMatch(/ya está registrada/);
  });

  it("solo la abren y editan los roles que corresponden", () => {
    expect(canOpen(["analyst"], "alerts")).toBe(true);
    expect(canOpen(["moderator"], "alerts")).toBe(false);
    expect(canEditContent(["analyst"], "draft")).toBe(false);
    expect(canEditContent(["editor"], "draft")).toBe(true);
    expect(
      contentTypes.alerts.fields.filter((field) => "required" in field && field.required),
    ).toHaveLength(11);
  });
});
