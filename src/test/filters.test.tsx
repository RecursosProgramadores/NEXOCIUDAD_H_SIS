// Filtros de Alertas, Obras, Electricidad y Educación con la ruta real: lo que se elige va en la
// dirección y se puede compartir. Todos los datos son ficticios.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRouteWithContext,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CityProvider } from "@/components/nexociudad/shared";
import {
  coversDay,
  districtSlug,
  hasWords,
  knownValue,
  latestMoment,
  namesBySlug,
  zonesOf,
} from "@/lib/filters";
import { Route as categoryRoute } from "@/routes/categoria.$slug";

const from = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
const base = (slug: string, category: string) => ({
  slug,
  summary: "Resumen ficticio",
  verification: "official",
  source_url: "https://www.gob.pe/ficticio",
  source: null,
  updated_at: from(-1),
  published_at: from(-2),
  district: { name: "Amarilis" },
  category: { slug: category },
});
const notice = (slug: string, category: string, more: object) => ({
  ...base(slug, category),
  title: `Ficticia ${slug}`,
  kind: "editorial",
  expires_at: from(5),
  occurred_at: from(-1),
  checked_at: from(-1),
  institution: "Entidad Ficticia Uno",
  ...more,
});
const course = (slug: string, more: object) => ({
  ...base(slug, "educacion"),
  name: `Ficticia ${slug}`,
  requirements: [],
  schedule: null,
  cost: null,
  phone: null,
  email: null,
  website_url: "https://www.gob.pe/ficticio",
  place: null,
  operator: "Entidad Ficticia Uno",
  opens_at: from(-5),
  closes_at: from(20),
  ...more,
});
const away = { district: { name: "Ambo" }, institution: "Entidad Ficticia Dos" };
const rows: Record<string, object[]> = {
  categories: ["alertas", "obras", "electricidad", "educacion"].map((slug) => ({
    slug,
    title: slug,
    short_title: slug,
    description: "Categoría de prueba",
    group_name: "Ciudad",
    icon: "map",
    accepts_reports: false,
  })),
  districts: [
    { slug: "amarilis", name: "Amarilis" },
    { slug: "ambo", name: "Ambo" },
  ],
  publications: [
    notice("lluvia", "alertas", { alert_type: "lluvia", alert_level: "alta" }),
    notice("incendio", "alertas", { alert_type: "incendio", alert_level: "preventiva", ...away }),
    notice("puente", "obras", { work_type: "puentes", work_state: "ejecucion" }),
    notice("parque", "obras", { work_type: "parques", work_state: "culminada", ...away }),
    notice("corte", "electricidad", { power_type: "corte-inesperado", power_state: "active" }),
    notice("poste", "electricidad", { power_type: "poste-danado", power_state: "active", ...away }),
  ],
  services: [
    course("beca", { education_type: "beca", education_level: "superior" }),
    course("curso", {
      education_type: "curso",
      education_level: "tecnico",
      ...away,
      operator: "Entidad Ficticia Dos",
    }),
  ],
};

let asked = 0;
beforeEach(() => {
  asked = 0;
  vi.stubEnv("VITE_SUPABASE_URL", "https://ejemplo.test");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "clave-de-prueba");
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal("fetch", async (input: string) => {
    asked += 1;
    return Response.json(rows[new URL(input).pathname.split("/").at(-1)!] ?? []);
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function open(...addresses: string[]) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const root = createRootRouteWithContext<{ queryClient: QueryClient }>()({
    component: () => (
      <CityProvider>
        <Outlet />
      </CityProvider>
    ),
  });
  const home = createRoute({ getParentRoute: () => root, path: "/", component: () => "Portada" });
  categoryRoute.update({
    id: "/categoria/$slug",
    path: "/categoria/$slug",
    getParentRoute: () => root,
  } as never);
  const history = createMemoryHistory({ initialEntries: addresses });
  const router = createRouter({
    routeTree: root.addChildren([home, categoryRoute as never]),
    history,
    context: { queryClient },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router as never} />
    </QueryClientProvider>,
  );
  return { history, search: () => router.state.location.search as Record<string, unknown> };
}
/** Las tarjetas de la sección. Alertas enseña aparte otros avisos, que no se filtran igual. */
const titles = () =>
  [
    ...new Set(
      [...document.querySelectorAll("section:not(#otros-avisos) h3")]
        .map(({ textContent }) => textContent ?? "")
        .filter((title) => title.startsWith("Ficticia "))
        .map((title) => title.replace("Ficticia ", "")),
    ),
  ].sort();
const select = (name: string) => screen.getByRole<HTMLSelectElement>("combobox", { name });

const sections = [
  {
    slug: "alertas",
    all: ["incendio", "lluvia"],
    type: ["Tipo de alerta", "lluvia", "incendio"],
    entity: "Institución",
    empty: "Ninguna alerta con estos filtros",
  },
  {
    slug: "obras",
    all: ["parque", "puente"],
    type: ["Tipo de obra", "puentes", "parques"],
    entity: "Entidad responsable",
    empty: "Ninguna obra con estos filtros",
  },
  {
    slug: "electricidad",
    all: ["corte", "poste"],
    type: ["Tipo de aviso", "corte-inesperado", "poste-danado"],
    entity: "Institución",
    empty: "Nada con estos filtros",
  },
  {
    slug: "educacion",
    all: ["beca", "curso"],
    type: undefined,
    entity: "Institución",
    empty: "No encontramos nada con estos filtros",
  },
] as const;

describe.each(sections)("filtros de $slug", ({ slug, all, type, entity, empty }) => {
  const path = `/categoria/${slug}`;
  const near = all.find((name) => ["lluvia", "puente", "corte", "beca"].includes(name))!;

  it("una dirección compartida abre con sus filtros puestos", async () => {
    const { search } = open(`${path}?distrito=amarilis`);
    await waitFor(() => expect(titles()).toEqual([near]));
    expect(select("Distrito").value).toBe("amarilis");
    expect(search()).toEqual({ distrito: "amarilis" });
  });

  it("al elegir, la dirección cambia sin sumar pasos al botón Atrás ni volver a pedir datos", async () => {
    const { history, search } = open("/", path);
    await waitFor(() => expect(titles()).toEqual(all));
    const before = asked;
    fireEvent.change(select("Distrito"), { target: { value: "ambo" } });
    await waitFor(() => expect(search()).toEqual({ distrito: "ambo" }));
    expect(titles()).toEqual(all.filter((name) => name !== near));
    if (type) {
      const [label, , other] = type;
      fireEvent.change(select(label), { target: { value: other } });
      await waitFor(() => expect(search()).toEqual({ distrito: "ambo", tema: other }));
    }
    expect(asked).toBe(before);
    expect(history.length).toBe(2);
    history.back();
    expect(await screen.findByText("Portada")).toBeInTheDocument();
  });

  it("sin resultados lo dice, y «Quitar filtros» limpia la dirección y el texto", async () => {
    const { search } = open(`${path}?distrito=amarilis`);
    await waitFor(() => expect(titles()).toEqual([near]));
    const box = screen.getByRole<HTMLInputElement>("searchbox");
    fireEvent.change(box, { target: { value: "palabra que nadie escribió" } });
    expect(await screen.findByText(empty)).toBeInTheDocument();
    expect(titles()).toEqual([]);
    // Lo que se escribe no va en la dirección.
    expect(search()).toEqual({ distrito: "amarilis" });
    const clear = screen.getByRole("button", { name: "Quitar filtros" });
    clear.focus();
    expect(clear).toHaveFocus();
    fireEvent.click(clear);
    await waitFor(() => expect(titles()).toEqual(all));
    expect(search()).toEqual({});
    expect(box.value).toBe("");
    expect(screen.queryByRole("button", { name: "Quitar filtros" })).toBeNull();
  });

  it("ignora valores inventados y los retira al elegir otro", async () => {
    const { search } = open(`${path}?tema=inventado&distrito=atlantida&entidad=nadie`);
    await waitFor(() => expect(titles()).toEqual(all));
    expect(select("Distrito").value).toBe("");
    expect(screen.queryByRole("button", { name: "Quitar filtros" })).toBeNull();
    fireEvent.change(select("Distrito"), { target: { value: "ambo" } });
    await waitFor(() => expect(search()).toEqual({ distrito: "ambo" }));
  });

  it("cada control tiene nombre y se alcanza con el teclado", async () => {
    open(path);
    await waitFor(() => expect(titles()).toEqual(all));
    const controls = [screen.getByRole("searchbox"), ...screen.getAllByRole("combobox")];
    expect(controls.length).toBeGreaterThan(2);
    for (const control of controls) {
      expect(control).toHaveAccessibleName();
      control.focus();
      expect(control).toHaveFocus();
    }
  });

  it("filtra por entidad", async () => {
    const { search } = open(`${path}?entidad=entidad-ficticia-dos`);
    await waitFor(() => expect(titles()).toEqual(all.filter((name) => name !== near)));
    expect(select(entity).value).toBe("entidad-ficticia-dos");
    fireEvent.change(select(entity), { target: { value: "" } });
    await waitFor(() => expect(titles()).toEqual(all));
    expect(search()).toEqual({});
  });
});

describe("filtros menos usados", () => {
  it.each([
    ["alertas", "aviso=activas"],
    ["obras", "etapa=ejecucion&punto=no"],
    ["educacion", "vigencia=vigente"],
  ])("en %s se despliegan solos si alguno está puesto", async (slug, query) => {
    open(`/categoria/${slug}`);
    const summary = await screen.findByText("Más filtros");
    expect(summary.closest("details")).not.toHaveAttribute("open");
    cleanup();
    open(`/categoria/${slug}?${query}`);
    await waitFor(() =>
      expect(screen.getByText(/^Más filtros/).closest("details")).toHaveAttribute("open"),
    );
  });

  it("el día va en la dirección y se puede borrar", async () => {
    const { search } = open("/categoria/electricidad?fecha=2020-01-01");
    const day = await screen.findByLabelText<HTMLInputElement>("Día");
    expect(day.value).toBe("2020-01-01");
    expect(titles()).toEqual([]);
    fireEvent.change(day, { target: { value: "" } });
    await waitFor(() => expect(titles()).toEqual(["corte", "poste"]));
    expect(search()).toEqual({});
  });
});

describe("reglas comunes", () => {
  it("busca todas las palabras, en cualquier orden y sin tildes", () => {
    expect(hasWords(["Jirón Dámaso Beraún", null, "Huánuco"], "huanuco JIRON")).toBe(true);
    expect(hasWords(["Jirón Dámaso Beraún"], "jirón ambo")).toBe(false);
    expect(hasWords([], "")).toBe(true);
  });

  it("solo acepta valores que existen", () => {
    expect(knownValue("b", ["a", "b"])).toBe("b");
    expect(knownValue("c", ["a", "b"])).toBeUndefined();
    expect(knownValue(undefined, ["a"])).toBeUndefined();
    expect(knownValue(2026, new Map([[2026, ""]]).keys())).toBe(2026);
  });

  it("reúne distritos y entidades por su nombre en la dirección", () => {
    expect(districtSlug("Santa María del Valle")).toBe("santa-maria-del-valle");
    const zones = zonesOf(
      [{ slug: "ambo", name: "Ambo" }],
      [{ district: "Umarí" }, { district: null }],
    );
    expect([...zones]).toEqual([
      ["ambo", "Ambo"],
      ["umari", "Umarí"],
    ]);
    expect([...namesBySlug(["Entidad Uno", null, "Entidad Uno"])]).toEqual([
      ["entidad-uno", "Entidad Uno"],
    ]);
  });

  it("un día cuenta desde el inicio hasta el fin, en hora de Perú", () => {
    // 23:59 del 22 en Perú, que en UTC ya es el 23.
    const first = "2026-12-23T04:59:00Z";
    expect(coversDay("2026-12-22", first, null)).toBe(true);
    expect(coversDay("2026-12-21", first, null)).toBe(false);
    expect(coversDay("2026-12-23", first, "2026-12-24T04:59:00Z")).toBe(true);
    expect(coversDay("2026-12-24", first, "2026-12-24T04:59:00Z")).toBe(false);
  });

  it("da el momento más reciente, o ninguno", () => {
    expect(latestMoment(["2026-12-01T00:00:00Z", null, "2026-12-02T00:00:00Z"])).toBe(
      "2026-12-02T00:00:00Z",
    );
    expect(latestMoment([null, undefined])).toBeUndefined();
  });
});
