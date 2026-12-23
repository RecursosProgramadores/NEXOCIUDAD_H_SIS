import { readFileSync } from "node:fs";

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
import { HealthPage } from "@/components/nexociudad/health-page";
import { CityProvider } from "@/components/nexociudad/shared";
import { fetchCityContent, fetchFacilities } from "@/lib/city-content";
import {
  emergencyPhones,
  guidancePhones,
  healthGuides,
  nationalCampaigns,
  type HealthFilters,
} from "@/lib/health";
import { healthPhotos } from "@/lib/health-photos";
import { mapKind } from "@/lib/map-items";
import { contentTypes, withDetails } from "@/lib/panel/content";
import { allowedTransitions, canOpen } from "@/lib/panel/permissions";

const now = "2026-12-22T15:00:00Z";
const day = 86_400_000;
const base = (slug: string) => ({
  slug,
  verification: "official",
  source_url: "https://ejemplo.test/fuente",
  source: { name: "Fuente ficticia", url: null },
  updated_at: now,
  published_at: now,
});
const campaign = (slug: string, days: number, more: object = {}) => ({
  ...base(slug),
  title: `Campaña ficticia ${slug}`,
  summary: "Resumen ficticio de prueba",
  starts_at: new Date(Date.now() + (days - 1) * day).toISOString(),
  ends_at: new Date(Date.now() + days * day).toISOString(),
  all_day: false,
  venue_name: null,
  organizer: "Institución ficticia",
  place: null,
  category: { slug: "salud" },
  district: { name: "Amarilis" },
  event_type: "salud",
  health_theme: "vacunacion",
  confirmation: "confirmed",
  verified_on: "2026-12-22",
  ...more,
});
const facility = (slug: string, district: string, more: object = {}) => ({
  ...base(slug),
  summary: null,
  name: `Centro ficticio ${slug}`,
  description: "",
  place_type: "health",
  address: "Jirón Ficticio 1",
  latitude: -9.93,
  longitude: -76.24,
  location_verified_on: "2026-12-22",
  verified_on: "2026-12-22",
  facility_type: "puesto-salud",
  facility_category: "I-1",
  operator: "Institución ficticia",
  district: {
    name: district,
    slug: district.toLowerCase(),
    province: { slug: "huanuco", name: "Huánuco" },
  },
  ...more,
});

let tables: Record<string, unknown[]>;
let fails = false;
let asked: URL[];
beforeEach(() => {
  vi.stubEnv("VITE_SUPABASE_URL", "https://ejemplo.test");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "clave-de-prueba");
  fails = false;
  asked = [];
  tables = {
    events: [campaign("vigente", 5), campaign("vencida", -1)],
    places: [
      facility("uno", "Amarilis"),
      facility("dos", "Ambo", {
        facility_type: "hospital",
        phone: "(062) 000-000",
        official_url: "https://ejemplo.test/hospital",
        opening_hours: "07:30 a 19:30",
      }),
      facility("tres", "Ambo", { location_verified_on: null }),
    ],
  };
  vi.stubGlobal("fetch", async (input: string) => {
    const url = new URL(input);
    asked.push(url);
    if (fails) return Response.json({}, { status: 500 });
    const name = url.pathname.split("/").at(-1) ?? "";
    // Como la base: el directorio de salud va aparte del resto de lugares.
    if (name === "places" && url.searchParams.get("place_type") === "neq.health")
      return Response.json([]);
    return Response.json(tables[name] ?? []);
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function show(component: () => React.JSX.Element) {
  const router = createRouter({
    routeTree: createRootRoute({ component }),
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
function Health() {
  const [filters, setFilters] = useState<HealthFilters>({});
  return <HealthPage filters={filters} onChange={setFilters} />;
}

describe("Teléfonos y orientación", () => {
  it("cada número se puede llamar y lleva fuente oficial", async () => {
    show(Health);
    for (const { number, name, href, sourceUrl } of [...emergencyPhones, ...guidancePhones]) {
      const links = await screen.findAllByRole("link", { name: new RegExp(name) });
      expect(links.some((link) => link.getAttribute("href") === href)).toBe(true);
      expect(href.replace(/\D/g, "")).toBe(number.replace(/\D/g, ""));
      expect(new URL(sourceUrl).hostname).toMatch(/\.gob\.pe$/);
    }
    expect(screen.getByText(/NexoCiudad no atiende emergencias médicas/)).toBeInTheDocument();
  });

  it("toda guía y campaña nacional enlaza a una institución, sin dosis", () => {
    for (const { sourceUrl } of healthGuides)
      expect(new URL(sourceUrl).hostname).toBe("www.gob.pe");
    for (const { url } of nationalCampaigns) expect(new URL(url).hostname).toBe("www.gob.pe");
    const text = healthGuides.flatMap(({ steps, seekCare }) => [...steps, seekCare]).join(" ");
    expect(text).not.toMatch(/\b\d+\s?(mg|ml|gotas|pastillas)\b/i);
  });
});

describe("Campañas", () => {
  it("muestra la vigente y no la vencida", async () => {
    show(Health);
    expect(await screen.findByRole("link", { name: "Campaña ficticia vigente" })).toHaveAttribute(
      "href",
      "/evento/vigente",
    );
    expect(screen.queryByText("Campaña ficticia vencida")).not.toBeInTheDocument();
  });

  it("lo que falta se consulta con la institución", async () => {
    const item = (await fetchCityContent()).find(({ ref }) => ref === "vigente")!;
    const facts = Object.fromEntries(item.facts.map(({ label, value }) => [label, value]));
    for (const label of ["Horario", "Lugar", "Quién puede participar", "Requisitos", "Teléfono"])
      expect(facts[label]).toBe("Consultar con la institución responsable");
    show(() => <DetailPage item={item} />);
    expect(await screen.findByText(/Esta información puede cambiar/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Abrir la fuente/ })).toHaveAttribute(
      "href",
      "https://ejemplo.test/fuente",
    );
  });
});

describe("Directorio", () => {
  it("filtra por distrito y ordena primero los hospitales", async () => {
    show(Health);
    const section = (await screen.findByRole("heading", { name: "Centros de salud" })).closest(
      "section",
    )!;
    await within(section).findByText("3 centros");
    expect(within(section).getAllByRole("heading", { level: 3 })[0]).toHaveTextContent("dos");
    fireEvent.change(screen.getByLabelText("Distrito"), { target: { value: "amarilis" } });
    expect(await within(section).findByText("1 centro")).toBeInTheDocument();
    expect(within(section).getByText("Centro ficticio uno")).toBeInTheDocument();
  });

  it("el teléfono se puede llamar, y sin horario se consulta", async () => {
    show(Health);
    expect(
      await screen.findByRole("link", { name: "Llamar a Centro ficticio dos: (062) 000-000" }),
    ).toHaveAttribute("href", "tel:062000000");
    expect(screen.getByText(/07:30 a 19:30 \(confirma los días\)/)).toBeInTheDocument();
    expect(
      screen.getAllByText("Horario: consultar con la institución responsable").length,
    ).toBeGreaterThan(0);
  });

  it("solo va al mapa con punto comprobado", async () => {
    const items = await fetchFacilities();
    expect(items.map(({ ref, point }) => [ref, point !== null])).toEqual([
      ["uno", true],
      ["dos", true],
      ["tres", false],
    ]);
    expect(items.map(mapKind)).toEqual(["health", "health", "health"]);
    const query = asked.at(-1)!.searchParams;
    expect(query.get("place_type")).toBe("eq.health");
    // Solo llegan fotos aprobadas, y una por centro.
    expect(query.get("media.status")).toBe("eq.approved");
    expect(query.get("media.limit")).toBe("1");
  });

  it("la ficha muestra lo que falta, el teléfono y la fecha de comprobación", async () => {
    const [plain, hospital] = await fetchFacilities();
    show(() => <DetailPage item={hospital!} />);
    expect(
      await screen.findByRole("link", { name: /^Llamar a Centro ficticio dos/ }),
    ).toHaveAttribute("href", "tel:062000000");
    expect(screen.getByText(/Ficha comprobada el/)).toBeInTheDocument();
    cleanup();
    show(() => <DetailPage item={plain!} />);
    expect(await screen.findByText("Horario registrado")).toBeInTheDocument();
    expect(screen.getAllByText("Consultar con la institución responsable").length).toBe(3);
  });

  it("buscar encuentra por palabras sueltas y una categoría sin centros los oculta", async () => {
    show(Health);
    await screen.findByText("3 centros");
    fireEvent.change(screen.getByLabelText("Buscar en salud"), {
      target: { value: "ficticio ambo" },
    });
    expect(await screen.findByText("2 centros")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Buscar en salud"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Dengue" }));
    expect(screen.queryByRole("heading", { name: "Centros de salud" })).not.toBeInTheDocument();
    expect(screen.getByText("Dengue: corta el criadero")).toBeInTheDocument();
  });
});

describe("Fotos", () => {
  it("cada campaña y guía tiene su archivo WebP, y se dice que son de referencia", async () => {
    for (const { src, author } of Object.values(healthPhotos)) {
      const bytes = readFileSync(`public${src}`);
      expect(bytes.subarray(0, 4).toString()).toBe("RIFF");
      expect(bytes.subarray(8, 12).toString()).toBe("WEBP");
      expect(author).not.toBe("");
    }
    show(Health);
    expect(await screen.findByText(/Fotos de referencia, no tomadas en Huánuco/)).toHaveTextContent(
      "Spencer Davis",
    );
  });

  it("una campaña usa su propia foto, y sin ella la de su tema", async () => {
    tables["events"] = [
      campaign("con-foto", 5, {
        image_url: "https://ejemplo.test/afiche.webp",
        image_alt: "Afiche ficticio",
        image_credit: "Institución ficticia",
      }),
      campaign("sin-foto", 5, { health_theme: "dengue" }),
    ];
    show(Health);
    const image = async (slug: string) =>
      (await screen.findByRole("link", { name: `Campaña ficticia ${slug}` }))
        .closest("article")!
        .querySelector("img");
    expect(await image("con-foto")).toHaveAttribute("src", "https://ejemplo.test/afiche.webp");
    expect(await image("sin-foto")).toHaveAttribute("src", "/salud/campana-dengue.webp");
  });
});

describe("Estados y avisos", () => {
  it("si la base falla siguen los teléfonos y la orientación", async () => {
    fails = true;
    show(Health);
    expect((await screen.findAllByRole("alert")).length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: /Llamar al 106/ })).toBeInTheDocument();
    expect(screen.getByText("Vacunas al día")).toBeInTheDocument();
  });

  it("vacío: lo dice sin inventar", async () => {
    tables = {};
    show(Health);
    expect(await screen.findByText(/no hay campañas con fecha confirmada/)).toBeInTheDocument();
    expect(await screen.findByText(/Estamos revisando el directorio/)).toBeInTheDocument();
  });

  it("el aviso de error abre una corrección y pide no enviar datos médicos", async () => {
    show(Health);
    const link = await screen.findByRole("link", { name: "Reportar un error" });
    expect(link.getAttribute("href")).toContain("tipo=correccion");
    expect(screen.getByText(/No escribas síntomas ni datos médicos/)).toBeInTheDocument();
  });
});

describe("Panel de Salud", () => {
  it("moderación y fuentes no entran; edición sí", () => {
    expect(canOpen(["moderator"], "health")).toBe(false);
    expect(canOpen(["source_operator"], "health")).toBe(false);
    expect(canOpen(["editor"], "health")).toBe(true);
    expect(allowedTransitions(["editor"], "published", true, false, true)).toEqual([]);
    expect(allowedTransitions(["verifier"], "published", false, false, true)).toContain(
      "needs_update",
    );
  });

  it("el formulario no pide datos médicos ni de personas", () => {
    const labels = [...contentTypes.campaigns.fields, ...contentTypes.facilities.fields].map(
      ({ label }) => label,
    );
    expect(labels.join(" ")).not.toMatch(/DNI|síntoma|diagnóstico|paciente|historia clínica/i);
  });

  it("completa lo técnico y no confirma una fecha sin comprobar", () => {
    const values = { title: "Campaña ficticia", image_url: null, verified_on: null };
    expect(withDetails("campaigns", values)).toMatchObject({
      event_type: "salud",
      confirmation: "pending_confirmation",
    });
    // Sin autor escrito, la imagen se atribuye a la institución, como avisa el formulario.
    expect(
      withDetails("campaigns", {
        ...values,
        organizer: "Institución ficticia",
        image_url: "https://ejemplo.test/a.webp",
        image_credit: null,
      }),
    ).toMatchObject({ image_credit: "Institución ficticia", image_alt: "Campaña ficticia" });
    const center = {
      phone: null,
      official_url: null,
      verified_on: "2026-12-22",
      latitude: -9.9,
      longitude: -76.2,
      opening_hours: "24 horas",
      source_url: "https://ejemplo.test",
    };
    expect(withDetails("facilities", center)).toMatchObject({
      place_type: "health",
      location_verified_on: "2026-12-22",
      practical_source_url: "https://ejemplo.test",
    });
    expect(() => withDetails("facilities", { ...center, phone: "(062) 000-000" })).toThrow(
      /página oficial/,
    );
  });
});
