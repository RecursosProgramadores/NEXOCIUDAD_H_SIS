// Portada del inicio por distrito y su búsqueda. Contenido ficticio.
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

import { sceneFor } from "@/components/nexociudad/hero-scenes";
import { HomeHero } from "@/components/nexociudad/home-hero";
import { SearchPage } from "@/components/nexociudad/pages";
import { CityProvider, DistrictPicker } from "@/components/nexociudad/shared";
import { fetchCityContent, searchItems, searchWords, type CityItem } from "@/lib/city-content";

import { expectEmptyNotice, headingJumps } from "./heading-order";

const row = (slug: string, title: string, district: string | null) => ({
  slug,
  title,
  summary: "Resumen ficticio",
  kind: "editorial",
  verification: "official",
  source_url: "https://www.gob.pe/ficticio",
  source: null,
  published_at: "2026-12-20T15:00:00Z",
  updated_at: "2026-12-20T15:00:00Z",
  expires_at: null,
  occurred_at: null,
  category: { slug: "noticias" },
  district: district && { name: district },
});
let items: CityItem[];
beforeEach(async () => {
  vi.stubEnv("VITE_SUPABASE_URL", "https://ejemplo.test");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "clave-de-prueba");
  window.localStorage.clear();
  const publications = [
    row("puente-a", "Puente ficticio de Amarilis", "Amarilis"),
    row("puente-h", "Puente ficticio de Huánuco", "Huánuco"),
    row("feria", "Feria ficticia de libros", "Huánuco"),
  ];
  vi.stubGlobal("fetch", async (input: string) =>
    Response.json(new URL(input).pathname.endsWith("/publications") ? publications : []),
  );
  items = await fetchCityContent();
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function show(page: ReactNode) {
  const router = createRouter({
    routeTree: createRootRoute({ component: () => <CityProvider>{page}</CityProvider> }),
    history: createMemoryHistory(),
  });
  const view = render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider router={router as never} />
    </QueryClientProvider>,
  );
  const photo = () => view.container.querySelector(".nc-hero-photo img:last-child")!;
  return { router, photo };
}
const place = (name: string) => screen.getByRole("button", { name });

describe("Portada por distrito", () => {
  it("cambia foto, titular, dato y pregunta, también al volver a uno ya visto", async () => {
    const { photo } = show(<HomeHero items={items} />);
    await screen.findByRole("heading", { level: 1, name: /Una Huánuco más informada/ });
    expect(photo()).toHaveAttribute("src", sceneFor("Todos").large);
    for (const [name, title, fact] of [
      ["Amarilis", "Amarilis más informado, más conectado.", /Paucarbamba/],
      ["Pillco Marca", "Pillco Marca más informado, más conectado.", /Cayhuayna/],
      ["Amarilis", "Amarilis más informado, más conectado.", /Paucarbamba/],
    ] as const) {
      fireEvent.click(place(name));
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(title);
      expect(screen.getByText(fact)).toBeInTheDocument();
      expect(photo()).toHaveAttribute("src", sceneFor(name).large);
      // Espera a que cargue y entonces se muestra: nunca queda oculta.
      expect(photo()).toHaveClass("is-waiting");
      fireEvent.load(photo());
      expect(photo()).toHaveClass("is-ready");
      expect(place(name)).toHaveAttribute("aria-pressed", "true");
      expect(
        screen.getByRole("searchbox", { name: `¿Qué está pasando en ${name}?` }),
      ).toBeInTheDocument();
    }
  });

  it("obedece al selector de la cabecera", async () => {
    const { photo } = show(
      <>
        <DistrictPicker />
        <HomeHero items={items} />
      </>,
    );
    fireEvent.change(await screen.findByLabelText("Distrito"), {
      target: { value: "Pillco Marca" },
    });
    expect(photo()).toHaveAttribute("src", sceneFor("Pillco Marca").large);
  });

  it("un distrito sin foto propia no usa la de otro", () => {
    expect(sceneFor("Distrito Ficticio").large).toBe(sceneFor("Todos").large);
    expect(sceneFor("Distrito Ficticio").title[0]).toContain("Distrito Ficticio");
  });
});

describe("Búsqueda", () => {
  it("entiende preguntas, plurales, tildes y palabras en otro orden", () => {
    expect(searchWords("¿Qué está pasando en Amarilis?")).toEqual(["amarili"]);
    const refs = (query: string) => searchItems(items, query, []).map(({ ref }) => ref);
    expect(refs("huanuco PUENTES")).toEqual(["puente-h"]);
    expect(refs("puente")).toHaveLength(2);
    expect(refs("ente")).toEqual([]);
    expect(refs("¿Qué está pasando?")).toEqual([]);
  });

  it("sugiere mientras se escribe, solo del distrito, y Escape las cierra", async () => {
    show(<HomeHero items={items} />);
    fireEvent.click(await screen.findByRole("button", { name: "Amarilis" }));
    const box = screen.getByRole("searchbox");
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: "puente" } });
    const list = await screen.findByRole("list", { name: "Sugerencias" });
    expect(within(list).getByRole("link", { name: /de Amarilis/ })).toHaveAttribute(
      "href",
      "/publicacion/puente-a",
    );
    expect(within(list).queryByText(/de Huánuco/)).toBeNull();
    fireEvent.keyDown(box, { key: "Escape" });
    expect(screen.queryByRole("list", { name: "Sugerencias" })).toBeNull();
    expect(box).toHaveValue("puente");
  });

  it("si no hay nada en el distrito lo dice y deja buscar en todos", async () => {
    show(<HomeHero items={items} />);
    fireEvent.click(await screen.findByRole("button", { name: "Amarilis" }));
    const box = screen.getByRole("searchbox");
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: "feria" } });
    fireEvent.click(await screen.findByRole("button", { name: "Ver 1 en otros distritos" }));
    expect(await screen.findByRole("link", { name: /Feria ficticia/ })).toBeInTheDocument();
    expect(place("Todos")).toHaveAttribute("aria-pressed", "true");
  });

  it("enviar lleva al buscador con lo escrito", async () => {
    const { router } = show(<HomeHero items={items} />);
    const box = await screen.findByRole("searchbox");
    fireEvent.change(box, { target: { value: " feria " } });
    fireEvent.submit(screen.getByRole("search"));
    await waitFor(() => expect(router.state.location.href).toBe("/buscar?q=feria"));
  });

  it("una pregunta sin tema muestra lo último del distrito", async () => {
    window.localStorage.setItem("nexociudad:distrito", "Amarilis");
    show(<SearchPage query="¿Qué está pasando?" />);
    expect(await screen.findByRole("heading", { name: "Lo último en Amarilis" })).toBeVisible();
    expect(screen.getByRole("link", { name: /Puente ficticio de Amarilis/ })).toBeInTheDocument();
    expect(screen.queryByText(/Feria ficticia/)).toBeNull();
  });

  it("el buscador cuenta también lo que hay en otros distritos", async () => {
    window.localStorage.setItem("nexociudad:distrito", "Amarilis");
    show(<SearchPage query="puente" />);
    fireEvent.click(await screen.findByRole("button", { name: "Ver 1 más en otros distritos" }));
    expect(screen.getByRole("status")).toHaveTextContent("2 resultados");
  });

  it("los títulos de los resultados van en h2, sin saltar desde el h1", async () => {
    show(<SearchPage query="puente" />);
    const results = await screen.findAllByRole("heading", { name: /Puente ficticio/ });
    expect(results.map(({ tagName }) => tagName)).toEqual(["H2", "H2"]);
    expect(document.querySelectorAll("h1")).toHaveLength(1);
    expect(headingJumps()).toEqual([]);
  });

  it("sin resultados, el aviso también va en h2", async () => {
    show(<SearchPage query="zzzz" />);
    expect(await screen.findByText("No encontramos coincidencias")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /ficticio/ })).toBeNull();
    expectEmptyNotice("No encontramos coincidencias", 2);
  });
});
