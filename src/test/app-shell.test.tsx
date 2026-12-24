import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AppShell } from "@/components/nexociudad/app-shell";
import { ExplorePage } from "@/components/nexociudad/explore-page";
import { CityProvider } from "@/components/nexociudad/shared";

function renderPage(page: ReactNode) {
  const rootRoute = createRootRoute();
  const indexRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
    component: () => (
      <CityProvider>
        <AppShell>{page}</AppShell>
      </CityProvider>
    ),
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([indexRoute]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider router={router as never} />
    </QueryClientProvider>,
  );
}

afterEach(cleanup);

describe("Menú móvil", () => {
  it("lleva el foco adentro, bloquea el fondo y Escape lo devuelve al botón", async () => {
    const { container } = renderPage(<p>Contenido</p>);
    const openButton = await screen.findByRole("button", { name: "Abrir navegación" });
    const main = container.querySelector("main");

    fireEvent.click(openButton);
    expect(openButton).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: "Cerrar navegación" })).toHaveFocus();
    expect(main).toHaveAttribute("inert");

    fireEvent.keyDown(document, { key: "Escape" });
    expect(openButton).toHaveAttribute("aria-expanded", "false");
    expect(openButton).toHaveFocus();
    expect(main).not.toHaveAttribute("inert");
  });

  it("lleva el logo junto al botón de cerrar, y también cierra el menú", async () => {
    const { container } = renderPage(<p>Contenido</p>);
    const openButton = await screen.findByRole("button", { name: "Abrir navegación" });
    fireEvent.click(openButton);
    const top = container.querySelector<HTMLElement>(".nc-side-top")!;
    expect(within(top).getByRole("button", { name: "Cerrar navegación" })).toBeInTheDocument();
    fireEvent.click(within(top).getByRole("link", { name: "NexoCiudad, inicio" }));
    expect(openButton).toHaveAttribute("aria-expanded", "false");
  });
});

describe("Pie de página", () => {
  it("ofrece los teléfonos oficiales, el índice del sitio y cómo se verifica", async () => {
    renderPage(<p>Contenido</p>);
    const footer = within(await screen.findByRole("contentinfo"));
    const urgent = within(footer.getByRole("region", { name: "En una emergencia, llama" }));
    for (const [number, name] of [
      ["105", "Policía Nacional"],
      ["116", "Bomberos"],
      ["106", "SAMU"],
      ["100", "Línea 100"],
    ] as const)
      expect(urgent.getByRole("link", { name: new RegExp(`${number}.*${name}`) })).toHaveAttribute(
        "href",
        `tel:${number}`,
      );
    for (const [name, href] of [
      ["Obras públicas", "/categoria/obras"],
      ["Directorio de servicios", "/servicios"],
      ["Ruta de los Negritos", "/ruta-negritos"],
      ["Corregir un dato", "/reportar?tipo=correccion"],
      ["Registrar un negocio", "/comercio/registrar"],
      ["Cómo verificamos", "/privacidad#fuentes"],
      ["Privacidad", "/privacidad"],
      ["Contacto", "/contacto"],
      ["Fuentes", "/privacidad#fuentes"],
    ] as const)
      expect(footer.getByRole("link", { name })).toHaveAttribute("href", href);
  });

  it("volver arriba también lleva el foco al contenido", async () => {
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    renderPage(<p>Contenido</p>);
    fireEvent.click(await screen.findByRole("button", { name: "Volver arriba" }));
    expect(scrollTo).toHaveBeenCalledWith({ top: 0 });
    expect(document.getElementById("contenido")).toHaveFocus();
    scrollTo.mockRestore();
  });
});

describe("Explorar", () => {
  it("enlaza cada tema una vez, sin textos de relleno, y acredita sus fotos", async () => {
    const { container } = renderPage(<ExplorePage />);
    await screen.findByRole("heading", { level: 1, name: /Tu ciudad, en 16 temas/ });
    const tiles = [...container.querySelectorAll<HTMLAnchorElement>(".nc-tile")];
    expect(tiles).toHaveLength(16);
    expect(new Set(tiles.map(({ href }) => href)).size).toBe(16);
    expect(tiles.map(({ textContent }) => textContent)).toContain("Tránsito");
    expect(container.querySelectorAll(".nc-explore-section li:first-child img")).toHaveLength(4);
    expect(container.querySelectorAll(".nc-photo-credits li")).toHaveLength(5);
  });
});
