// NC-ELECTRICIDAD-001. Cortes, zonas y oficinas ficticios: solo existen en esta prueba.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DetailPage } from "@/components/nexociudad/detail-page";
import { PowerPage } from "@/components/nexociudad/power-page";
import { CityProvider } from "@/components/nexociudad/shared";
import { toLimaDay } from "@/lib/calendar";
import { fetchCityContent, fetchNews } from "@/lib/city-content";
import { isActiveNow, mapKind } from "@/lib/map-items";
import { withDetails } from "@/lib/panel/content";
import { toPanelError } from "@/lib/panel/errors";
import { canEditContent, canOpen } from "@/lib/panel/permissions";
import {
  isPower,
  powerPriority,
  powerSearchSchema,
  powerState,
  powerStateLabel,
  splitPower,
  type PowerFilters,
  type PowerItem,
} from "@/lib/power";
import { powerPhoto, powerPhotos } from "@/lib/power-photos";

import { expectEmptyNotice } from "./heading-order";

const from = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();
const notice = (slug: string, more: object = {}) => ({
  verification: "official",
  source_url: "https://www.gob.pe/ficticio",
  source: null,
  updated_at: from(-1),
  published_at: from(-3),
  slug,
  title: `Aviso ficticio ${slug}`,
  summary: "Resumen ficticio de prueba",
  kind: "editorial",
  expires_at: from(48),
  occurred_at: from(-2),
  verified_on: "2026-12-22",
  checked_at: from(-1),
  category: { slug: "electricidad" },
  district: { name: "Huánuco" },
  power_type: "corte-programado",
  power_state: "scheduled",
  institution: "Electrocentro",
  affected_area: "Jirón Ficticio",
  restores_at: from(4),
  advice: null,
  latitude: -9.93,
  longitude: -76.24,
  location_verified_on: "2026-12-22",
  ...more,
});
const unplaced = { latitude: null, longitude: null, location_verified_on: null };

let tables: Record<string, unknown[]>;
let asked: string[];
let fails = false;
beforeEach(() => {
  vi.stubEnv("VITE_SUPABASE_URL", "https://ejemplo.test");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "clave-de-prueba");
  Element.prototype.scrollIntoView = vi.fn();
  fails = false;
  asked = [];
  tables = {
    publications: [
      notice("programado", {
        occurred_at: from(20),
        restores_at: from(26),
        district: { name: "Amarilis" },
      }),
      notice("en-horario"),
      notice("activo", { power_type: "corte-inesperado", power_state: "active", ...unplaced }),
      notice("sin-confirmar", { restores_at: from(-1) }),
      notice("resuelto", { power_state: "resolved" }),
      notice("cable", { power_type: "cable-caido", power_state: "active", restores_at: null }),
      notice("luminaria", {
        power_type: "alumbrado",
        power_state: "active",
        restores_at: null,
        institution: "Municipalidad Provincial de Huánuco",
      }),
      notice("vencido", { expires_at: from(-1) }),
      notice("consejo", {
        power_type: "seguridad",
        power_state: null,
        affected_area: null,
        restores_at: null,
        expires_at: null,
        kind: "guide",
        institution: "Osinergmin",
        ...unplaced,
      }),
    ],
  };
  vi.stubGlobal("fetch", async (input: string) => {
    asked.push(decodeURIComponent(input));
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
function Page({ start = {} }: { start?: PowerFilters }) {
  const [filters, setFilters] = useState<PowerFilters>(start);
  return <PowerPage filters={filters} onChange={setFilters} />;
}
const card = async (slug: string) =>
  (await screen.findByRole("heading", { name: `Aviso ficticio ${slug}` })).closest("article")!;
const titles = () =>
  screen
    .queryAllByRole("heading", { level: 3, name: /^Aviso ficticio/ })
    .map(({ textContent }) => textContent!.replace("Aviso ficticio ", ""));
const section = (name: string) =>
  screen.getByRole("heading", { level: 2, name }).closest("section")!;
const items = async () => {
  const all = (await fetchCityContent()).filter(isPower);
  return (slug: string) => all.find(({ ref }) => ref === slug) as PowerItem;
};

describe("estado y prioridad", () => {
  it("el horario mueve el estado, pero nunca da por resuelto un corte", async () => {
    const get = await items();
    const now = Date.now();
    const state = (slug: string) => powerState(get(slug), now);
    expect(state("programado")).toBe("scheduled");
    expect(state("en-horario")).toBe("active");
    expect(powerStateLabel(get("en-horario"), now)).toBe("Activo según el horario anunciado");
    expect(state("activo")).toBe("active");
    expect(powerStateLabel(get("activo"), now)).toBe("Activo");
    expect(state("sin-confirmar")).toBe("unconfirmed");
    expect(powerStateLabel(get("sin-confirmar"), now)).toBe("Restablecimiento por confirmar");
    expect(state("resuelto")).toBe("resolved");
    expect(state("vencido")).toBe("expired");
    expect(state("consejo")).toBeNull();
  });

  it("los riesgos van primero y lo vencido no sale", async () => {
    const get = await items();
    const now = Date.now();
    expect(powerPriority(get("cable"), now)).toBe("alta");
    expect(powerPriority(get("programado"), now)).toBe("media");
    expect(powerPriority(get("resuelto"), now)).toBe("baja");
    const all = splitPower(await fetchCityContent(), now);
    expect(all.incidents.some(({ ref }) => ref === "vencido")).toBe(false);
    expect(all.incidents.at(-1)!.ref).toBe("resuelto");
  });
});

describe("página de electricidad", () => {
  it("reparte los avisos por sección y dice su estado con palabras", async () => {
    show(() => <Page />);
    expect(within(await card("activo")).getByText("Activo")).toBeTruthy();
    expect(
      within(section("Cortes programados")).getByText("Aviso ficticio programado"),
    ).toBeTruthy();
    expect(within(section("Alumbrado público")).getByText("Aviso ficticio luminaria")).toBeTruthy();
    expect(within(section("Resueltos hace poco")).getByText("Resuelto")).toBeTruthy();
    expect(
      within(section("Consejos de seguridad")).getByText("Aviso ficticio consejo"),
    ).toBeTruthy();
    expect(within(await card("cable")).getByText("Prioridad alta")).toBeTruthy();
    expect(titles()[0]).toBe("cable");
    expect(titles()).not.toContain("vencido");
    expect(document.body.textContent).not.toMatch(/en tiempo real/i);
    expect(document.body.textContent).toContain("aléjate del lugar");
  });

  it("cada tarjeta enlaza el comunicado y el canal oficial", async () => {
    show(() => <Page />);
    const box = await card("activo");
    expect(
      within(box)
        .getByRole("link", { name: /Ver comunicado oficial/ })
        .getAttribute("href"),
    ).toBe("https://www.gob.pe/ficticio");
    expect(
      within(box)
        .getByRole("link", { name: /Cómo reportar un problema a Electrocentro/ })
        .getAttribute("href"),
    ).toContain("electrocentro");
    expect(within(box).getByText(/Verificado:/)).toBeTruthy();
    // Sin punto comprobado no hay botón de mapa.
    expect(within(box).getByText(/Ubicación no disponible/)).toBeTruthy();
    expect(within(box).queryByRole("button", { name: /Ver en el mapa/ })).toBeNull();
    expect(
      within(await card("cable")).getByRole("link", { name: /Cómo reportar un problema a Osin/ }),
    ).toBeTruthy();
  });

  it("combina distrito, tipo, estado, institución, día y texto", async () => {
    show(() => <Page />);
    await card("activo");
    const pick = (label: string, value: string) =>
      fireEvent.change(screen.getByLabelText(label), { target: { value } });
    const clear = () => fireEvent.click(screen.getByRole("button", { name: "Quitar filtros" }));
    pick("Distrito", "huanuco");
    pick("Estado", "activo");
    pick("Tipo de aviso", "corte-inesperado");
    expect(titles()).toEqual(["activo"]);
    clear();
    pick("Institución", "municipalidad-provincial-de-huanuco");
    expect(titles()).toEqual(["luminaria"]);
    clear();
    pick("Día", toLimaDay(from(21)));
    pick("Estado", "programado");
    expect(titles()).toEqual(["programado"]);
    pick("Día", toLimaDay(from(24 * 20)));
    expect(screen.getByText("Nada con estos filtros")).toBeTruthy();
    expectEmptyNotice("Nada con estos filtros", 2);
    clear();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzz" } });
    expect(titles()).toEqual([]);
  });

  it("el mapa lleva solo puntos comprobados y se maneja con teclado", async () => {
    show(() => <Page />);
    const pin = await screen.findByRole(
      "button",
      { name: "Cable caído: Aviso ficticio cable" },
      { timeout: 12_000 },
    );
    expect(screen.queryByRole("button", { name: /^Corte inesperado: / })).toBeNull();
    expect(screen.queryByRole("button", { name: /: Aviso ficticio resuelto/ })).toBeNull();
    fireEvent.click(pin);
    const popup = screen.getByRole("dialog", { name: "Aviso ficticio cable" });
    expect(document.activeElement).toBe(popup);
    expect(within(popup).getByText("Activo")).toBeTruthy();
    // A una avería no se guía a nadie.
    expect(within(popup).queryByRole("link", { name: /Cómo llegar/ })).toBeNull();
    fireEvent.keyDown(popup, { key: "Escape" });
    expect(document.activeElement).toBe(pin);
  }, 20_000);

  it("sin avisos lo dice y deja a mano los canales; si falla, avisa", async () => {
    tables = {};
    show(() => <Page />);
    expect(
      await screen.findByRole("heading", { name: "No hay cortes confirmados ahora" }),
    ).toBeTruthy();
    expect(screen.getByRole("link", { name: /0801 71 002/ }).getAttribute("href")).toBe(
      "tel:080171002",
    );
    expect(screen.getByRole("link", { name: /1840/ }).getAttribute("href")).toBe("tel:1840");
    expect(screen.getByRole("link", { name: /Luminaria apagada/ }).getAttribute("href")).toContain(
      "gob.pe/9304",
    );
    expect(screen.getByText(/no atiende averías/)).toBeTruthy();
    cleanup();
    fails = true;
    show(() => <Page />);
    expect(await screen.findByRole("alert")).toBeTruthy();
    // Un fallo no se presenta como «no hay cortes».
    expect(screen.queryByText(/No hay cortes confirmados/)).toBeNull();
  });

  it("ignora un valor inválido en la dirección", () => {
    expect(powerSearchSchema.parse({ situacion: "otro", fecha: "ayer" })).toEqual({});
    expect(powerSearchSchema.parse({ fecha: "2026-12-24" })).toEqual({ fecha: "2026-12-24" });
  });
});

describe("resto de la web", () => {
  it("la ficha muestra lo que falta sin inventarlo", async () => {
    const all = await fetchCityContent();
    const item = all.find(({ ref }) => ref === "activo")!;
    show(() => <DetailPage item={{ ...item, power: { ...item.power!, restoresAt: null } }} />);
    const term = await screen.findByText("Restablecimiento estimado");
    expect(term.nextElementSibling!.textContent).toBe("La fuente no lo indica");
    expect(screen.getByText(/Ubicación no disponible/)).toBeTruthy();
    expect(screen.getByRole("link", { name: /Ver comunicado oficial/ })).toBeTruthy();
  });

  it("va al mapa como aviso eléctrico y no a Noticias", async () => {
    const get = await items();
    const now = Date.now();
    expect(mapKind(get("cable"))).toBe("power");
    expect(mapKind(get("resuelto"))).toBeNull();
    expect(mapKind(get("consejo"))).toBeNull();
    expect(isActiveNow(get("programado"), now)).toBe(false);
    expect(isActiveNow(get("en-horario"), now)).toBe(true);
    expect(get("activo").news?.isNews).toBe(false);
    await fetchNews();
    expect(asked.at(-1)).toContain("power_type=is.null");
  });
});

describe("fotos", () => {
  it("cada foto tiene su archivo WebP, su autoría y su licencia", () => {
    for (const { url, author, licenseUrl, sourceUrl } of Object.values(powerPhotos)) {
      const bytes = readFileSync(`public${url}`);
      expect(bytes.subarray(8, 12).toString()).toBe("WEBP");
      expect(bytes.length).toBeLessThan(200_000);
      expect(author).not.toBe("");
      expect(licenseUrl).toMatch(/^https:/);
      expect(sourceUrl).toMatch(/^https:\/\/(commons\.wikimedia\.org|unsplash\.com)\//);
    }
  });

  it("un consejo lleva foto; un corte o un riesgo, nunca una ajena", async () => {
    const get = await items();
    expect(powerPhoto(get("consejo"))).toBe(powerPhotos.tablero);
    for (const slug of ["activo", "cable", "luminaria"])
      expect(powerPhoto(get(slug))).toBeUndefined();
    show(() => <Page />);
    expect((await card("consejo")).querySelector("img")).toHaveAttribute(
      "src",
      "/electricidad/tablero.webp",
    );
    expect((await card("activo")).querySelector("img")).toBeNull();
    expect(screen.getByText(/no tomadas en Huánuco/)).toHaveTextContent("Levi Trimmer");
    expect(screen.getByRole("link", { name: "Puente de Amarilis" })).toHaveAttribute(
      "href",
      powerPhotos.amarilis.sourceUrl,
    );
  });
});

describe("panel", () => {
  const values = {
    power_type: "corte-programado",
    power_state: "scheduled",
    institution: "Electrocentro",
    affected_area: "Jirón Ficticio",
    occurred_at: from(1),
    restores_at: null,
    expires_at: from(5),
    latitude: null,
    longitude: null,
  };
  it("exige lo imprescindible y completa lo técnico", () => {
    expect(withDetails("power", values)).toMatchObject({
      kind: "editorial",
      origin: "service_company",
      location_verified_on: null,
    });
    expect(() => withDetails("power", { ...values, affected_area: null })).toThrow(/zona/);
    expect(() => withDetails("power", { ...values, expires_at: from(0) })).toThrow(/Vence/);
    expect(() => withDetails("power", { ...values, restores_at: from(9) })).toThrow(/entre/);
    expect(
      withDetails("power", { ...values, power_type: "seguridad", institution: "Osinergmin" }),
    ).toMatchObject({ kind: "guide", power_state: null, affected_area: null });
  });

  it("respeta los roles y explica los rechazos de la base", () => {
    expect(canOpen(["editor"], "power")).toBe(true);
    expect(canOpen(["moderator"], "power")).toBe(false);
    expect(canEditContent(["editor"], "published")).toBe(false);
    expect(canEditContent(["verifier"], "published")).toBe(true);
    const say = (message: string) => toPanelError({ message, code: "23505" }).message;
    expect(say("publications_power_unique")).toMatch(/ya está registrado/);
    expect(say("publications_power_official")).toMatch(/fuente oficial/);
  });
});
