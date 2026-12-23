import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BusinessFormPage } from "@/components/nexociudad/business-form-page";
import { AlliesStrip, CommercePage } from "@/components/nexociudad/commerce-page";
import { DetailPage } from "@/components/nexociudad/detail-page";
import { CityProvider } from "@/components/nexociudad/shared";
import { fetchCityContent } from "@/lib/city-content";
import {
  activePromotion,
  businesses,
  homeAllies,
  limaToday,
  MAX_ALLIES,
  toLink,
  whatsappUrl,
  type BusinessFilters,
} from "@/lib/commerce";
import { mapKind } from "@/lib/map-items";
import { requestDefaults } from "@/lib/panel/commerce";
import { withDetails } from "@/lib/panel/content";
import { allowedTransitions, canOpen } from "@/lib/panel/permissions";

import { expectEmptyNotice } from "./heading-order";

const day = (offset: number) => limaToday(Date.now() + offset * 86_400_000);
const promotion = (more: object = {}) => ({
  tier: "featured",
  label: "aliado",
  offer: null,
  details: null,
  starts_on: day(-1),
  ends_on: day(5),
  on_home: true,
  position: null,
  ...more,
});
const business = (slug: string, more: object = {}) => ({
  slug,
  verification: "unverified",
  source_url: null,
  source: null,
  updated_at: "2026-12-22T15:00:00Z",
  published_at: "2026-12-22T15:00:00Z",
  summary: "Resumen ficticio de prueba",
  name: `Negocio ficticio ${slug}`,
  description: "",
  place_type: "commerce",
  business_type: "restaurantes",
  business_mode: "local",
  address: "Jirón Ficticio 1",
  latitude: -9.93,
  longitude: -76.24,
  location_verified_on: "2026-12-22",
  verified_on: "2026-12-22",
  verified_via: "visita",
  phone: "962 000 000",
  whatsapp: "962 000 000",
  social_url: "https://www.facebook.com/ficticio",
  official_url: null,
  opening_hours: "Todos los días",
  district: {
    name: "Huánuco",
    slug: "huanuco",
    province: { slug: "huanuco", name: "Huánuco" },
  },
  promotions: [],
  ...more,
});

let tables: Record<string, unknown[]>;
let fails = false;
let sent: Record<string, unknown> | undefined;
beforeEach(() => {
  vi.stubEnv("VITE_SUPABASE_URL", "https://ejemplo.test");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "clave-de-prueba");
  fails = false;
  sent = undefined;
  Element.prototype.scrollIntoView = vi.fn();
  window.scrollTo = vi.fn();
  tables = {
    places: [
      business("beta", { promotions: [promotion()] }),
      business("alfa", {
        business_type: "talleres",
        location_verified_on: null,
        district: { name: "Amarilis", slug: "amarilis", province: null },
      }),
    ],
  };
  vi.stubGlobal("fetch", async (input: string, init?: RequestInit) => {
    const name = new URL(input).pathname.split("/").at(-1) ?? "";
    if (name === "submit_business") {
      sent = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return Response.json("11111111-1111-4111-8111-111111111111");
    }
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
function Page() {
  const [filters, setFilters] = useState<BusinessFilters>({});
  return <CommercePage filters={filters} onChange={setFilters} />;
}
const load = async () => businesses(await fetchCityContent());

describe("página de comercio", () => {
  it("separa lo pagado, lo rotula y no altera el orden alfabético", async () => {
    show(() => <Page />);
    const heading = await screen.findByRole("heading", { name: "Destacados y ofertas vigentes" });
    const paid = heading.closest("section")!;
    expect(within(paid).getByText("Aliado de NexoCiudad")).toBeTruthy();
    expect(within(paid).getByText(/No es una recomendación/)).toBeTruthy();
    expect(within(paid).getByText(/Vigente hasta el/)).toBeTruthy();
    const list = screen.getByRole("list", { name: "Lista de negocios" });
    expect(
      within(list)
        .getAllByRole("heading")
        .map(({ textContent }) => textContent),
    ).toEqual(["Negocio ficticio alfa", "Negocio ficticio beta"]);
    expect(within(list).queryByText("Aliado de NexoCiudad")).toBeNull();
  });

  it("no muestra una promoción vencida ni una que no empezó", async () => {
    tables["places"] = [
      business("uno", { promotions: [promotion({ ends_on: day(-1), starts_on: day(-9) })] }),
      business("dos", { promotions: [promotion({ starts_on: day(1) })] }),
    ];
    show(() => <Page />);
    expect(await screen.findByRole("list", { name: "Lista de negocios" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Destacados y ofertas vigentes" })).toBeNull();
    const items = await load();
    expect(homeAllies(items)).toEqual([]);
  });

  it("solo pone en el mapa los puntos comprobados y Escape cierra la ficha", async () => {
    show(() => <Page />);
    // Leaflet se descarga al abrir el mapa: con el equipo cargado puede tardar.
    const pin = await screen.findByRole(
      "button",
      { name: "Comercio: Negocio ficticio beta" },
      { timeout: 12_000 },
    );
    expect(screen.queryByRole("button", { name: "Comercio: Negocio ficticio alfa" })).toBeNull();
    fireEvent.click(pin);
    const card = screen.getByRole("dialog", { name: "Negocio ficticio beta" });
    expect(document.activeElement).toBe(card);
    expect(within(card).getByRole("link", { name: /Cómo llegar/ })).toBeTruthy();
    fireEvent.keyDown(card, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(pin);
  });

  it("filtra por distrito, categoría y texto", async () => {
    show(() => <Page />);
    const list = () => screen.queryByRole("list", { name: "Lista de negocios" });
    await screen.findByRole("list", { name: "Lista de negocios" });
    fireEvent.change(screen.getByLabelText("Distrito"), { target: { value: "amarilis" } });
    expect(within(list()!).getAllByRole("heading")).toHaveLength(1);
    // El destacado es de otro distrito.
    expect(screen.queryByRole("heading", { name: "Destacados y ofertas vigentes" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Quitar filtros" }));
    const type = screen.getByRole("button", { name: /Talleres/ });
    fireEvent.click(type);
    expect(type.getAttribute("aria-pressed")).toBe("true");
    expect(within(list()!).getAllByRole("heading")[0]!.textContent).toBe("Negocio ficticio alfa");
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzz" } });
    expect(screen.getByText("Ningún negocio con estos filtros")).toBeTruthy();
    expectEmptyNotice("Ningún negocio con estos filtros", 2);
  });

  it("tiene estado vacío y de error", async () => {
    tables = {};
    show(() => <Page />);
    expect(await screen.findByText(/abre con los primeros negocios/)).toBeTruthy();
    expect(screen.getAllByRole("link", { name: /Registrar mi negocio/ })).toHaveLength(1);
    cleanup();
    fails = true;
    show(() => <Page />);
    expect(await screen.findByRole("alert")).toBeTruthy();
  });
});

describe("ficha", () => {
  it("la gratuita trae sus datos sin publicidad", async () => {
    const [alfa] = await load();
    show(() => <DetailPage item={alfa!} />);
    expect(await screen.findByRole("heading", { name: "Sobre este negocio" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "962 000 000" }).getAttribute("href")).toBe(
      "tel:962000000",
    );
    expect(screen.getByText("Visita del equipo de NexoCiudad")).toBeTruthy();
    expect(screen.queryByText(/patrocinado|Aliado de/)).toBeNull();
    expect(screen.queryByRole("link", { name: /Cómo llegar/ })).toBeNull();
    const report = screen.getByRole("link", { name: "Reportar información incorrecta" });
    expect(report.getAttribute("href")).toContain("ambito=comercio");
  });

  it("la patrocinada lo dice y muestra la oferta con su fecha", async () => {
    tables["places"] = [
      business("uno", {
        promotions: [
          promotion({ tier: "campaign", label: "anuncio", offer: "Oferta ficticia de prueba" }),
        ],
      }),
    ];
    const [item] = await load();
    show(() => <DetailPage item={item!} />);
    expect((await screen.findAllByText("Anuncio patrocinado")).length).toBeGreaterThan(0);
    expect(screen.getByText("Oferta ficticia de prueba")).toBeTruthy();
    expect(screen.getByText(/no es una\s+recomendación/)).toBeTruthy();
    expect(screen.getByRole("link", { name: /Escribir por WhatsApp/ })).toBeTruthy();
  });
});

describe("inicio", () => {
  it("no ocupa sitio sin aliados y como máximo muestra cuatro, por turnos", async () => {
    tables["places"] = Array.from({ length: 6 }, (_, index) =>
      business(`n${index}`, { promotions: [promotion()] }),
    );
    const items = await load();
    const today = limaToday();
    const first = homeAllies(items, today).map(({ item }) => item.ref);
    expect(first).toHaveLength(MAX_ALLIES);
    expect(homeAllies(items, day(1)).map(({ item }) => item.ref)).not.toEqual(first);
    show(() => <AlliesStrip items={items} />);
    expect(await screen.findByRole("heading", { name: "Aliados de NexoCiudad" })).toBeTruthy();
    cleanup();
    show(() => <AlliesStrip items={[]} />);
    expect(screen.queryByRole("heading")).toBeNull();
  });
});

describe("solicitud de un negocio", () => {
  it("envía los datos limpios y avisa de que queda en revisión", async () => {
    tables = {
      districts: [{ slug: "huanuco", name: "Huánuco" }],
      categories: [],
    };
    show(() => <BusinessFormPage type="talleres" />);
    const fill = (label: RegExp, value: string) =>
      fireEvent.change(screen.getByLabelText(label), { target: { value } });
    await screen.findByRole("option", { name: "Huánuco" });
    fill(/Nombre del negocio/, "Taller ficticio");
    fill(/Distrito/, "huanuco");
    fill(/Dirección/, "Jirón Ficticio 1");
    fill(/Teléfono del negocio/, "962-000-000");
    fill(/Horario/, "Todos los días");
    fill(/Facebook/, "facebook.com/ficticio");
    fill(/Descripción breve/, "Descripción ficticia de prueba");
    fill(/^Nombre \*/, "Persona Ficticia");
    fill(/Teléfono de contacto/, "962 000 001");
    const button = screen.getByRole("button", { name: /Enviar para revisión/ });
    expect(button).toHaveProperty("disabled", true);
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(button);
    await waitFor(() => expect(sent).toBeDefined());
    expect(sent).toMatchObject({
      p_business_type: "talleres",
      p_phone: "962 000 000",
      p_social_url: "https://facebook.com/ficticio",
      p_whatsapp: null,
    });
    expect(await screen.findByText(/no se publica automáticamente/)).toBeTruthy();
  });
});

describe("reglas", () => {
  it("prefiere la campaña y arma los enlaces", async () => {
    tables["places"] = [
      business("uno", {
        promotions: [promotion(), promotion({ tier: "campaign", offer: "Oferta ficticia" })],
      }),
    ];
    const [item] = await load();
    expect(activePromotion(item!.business)?.offer).toBe("Oferta ficticia");
    expect(mapKind(item!)).toBe("business");
    expect(whatsappUrl("962 000 000")).toBe("https://wa.me/51962000000");
    expect(whatsappUrl("+51 962 000 000")).toBe("https://wa.me/51962000000");
    expect(toLink("")).toBe("");
  });

  it("el panel rechaza superlativos, ofertas incompletas y fechas al revés", () => {
    const place = {
      summary: "Comida regional",
      business_mode: "local",
      address: "Jirón Ficticio 1",
      latitude: null,
      longitude: null,
      official_url: null,
      social_url: null,
    };
    expect(withDetails("businesses", place)).toMatchObject({ place_type: "commerce" });
    expect(() =>
      withDetails("businesses", { ...place, summary: "El mejor restaurante de la ciudad" }),
    ).toThrow(/mejor/);
    expect(() => withDetails("businesses", { ...place, address: null })).toThrow(/dirección/);
    const dates = { starts_on: "2026-12-22", ends_on: "2026-12-30", offer: null };
    expect(() => withDetails("promotions", { ...dates, tier: "campaign" })).toThrow(/oferta/);
    expect(() =>
      withDetails("promotions", { ...dates, tier: "featured", ends_on: "2026-12-01" }),
    ).toThrow(/fecha/);
  });

  it("una solicitud rellena la ficha sin darla por comprobada", () => {
    const values = requestDefaults(
      {
        details: { business_name: "Taller ficticio", business_type: "talleres" },
        description: "Descripción ficticia",
        district: { name: "Huánuco" },
      } as never,
      [{ id: "d1", name: "Huánuco" }],
    );
    expect(values).toMatchObject({ name: "Taller ficticio", district_id: "d1" });
    expect(values["verified_on"]).toBeUndefined();
    expect(values["verified_via"]).toBeUndefined();
  });

  it("respeta los permisos", () => {
    expect(canOpen(["moderator"], "commerce")).toBe(false);
    expect(allowedTransitions(["editor"], "in_review", true, true)).not.toContain("approved");
    expect(allowedTransitions(["verifier"], "published", false, true)).toContain("finished");
  });
});
