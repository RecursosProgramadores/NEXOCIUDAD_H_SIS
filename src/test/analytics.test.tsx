import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Sent = { event?: string; [key: string]: unknown };
const layer = () => ((window as unknown as { dataLayer?: Sent[] }).dataLayer ?? []).map((e) => e);
const events = (name: string) => layer().filter((entry) => entry.event === name);
const scripts = () => [...document.head.querySelectorAll("script")].map((one) => one.src);

async function open(path: string, env: Record<string, string> = { VITE_GTM_ID: "GTM-PRUEBA1" }) {
  vi.resetModules();
  for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
  window.history.replaceState(null, "", path);
  const { Measurement, MeasurementChoice } = await import("@/components/nexociudad/consent");
  const page = () => (
    <>
      <a href="https://www.senamhi.gob.pe/?nombre=Ana" onClick={(event) => event.preventDefault()}>
        Ver fuente oficial
      </a>
      <Measurement />
      <MeasurementChoice />
    </>
  );
  const root = createRootRoute({ component: page, notFoundComponent: () => null });
  const router = createRouter({
    routeTree: root,
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  render(<RouterProvider router={router} />);
  await waitFor(() => expect(router.state.resolvedLocation).toBeDefined());
}

beforeEach(() => window.localStorage.clear());
afterEach(() => {
  vi.unstubAllEnvs();
  document.head.querySelectorAll("script").forEach((one) => one.remove());
  delete (window as unknown as { dataLayer?: unknown }).dataLayer;
});

describe("Medición de visitas", () => {
  it("sin identificadores, o con uno mal escrito, no pregunta ni carga nada", async () => {
    await open("/", { VITE_GTM_ID: "'); alert(1)" });
    expect(await screen.findByText(/no usa ningún servicio de medición/)).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Medición de visitas" })).toBeNull();
    expect(scripts()).toEqual([]);
  });

  it("antes de decidir y al rechazar no carga nada, y lo recuerda", async () => {
    await open("/");
    const notice = await screen.findByRole("region", { name: "Medición de visitas" });
    expect(scripts()).toEqual([]);
    fireEvent.click(screen.getAllByRole("button", { name: "Rechazar" })[0]!);
    expect(notice).not.toBeInTheDocument();
    expect(window.localStorage.getItem("nexociudad:medicion")).toBe("no");
    expect(scripts()).toEqual([]);
    expect(layer()).toEqual([]);
  });

  it("al aceptar carga y mide sin enviar lo que la persona escribió", async () => {
    await open("/buscar?q=Ana%20Quispe%20962000000");
    fireEvent.click(await screen.findByRole("button", { name: "Aceptar" }));
    expect(scripts()).toEqual(["https://www.googletagmanager.com/gtm.js?id=GTM-PRUEBA1"]);
    await waitFor(() => expect(events("page_view")).toHaveLength(1));
    fireEvent.click(screen.getByRole("link", { name: "Ver fuente oficial" }));
    expect(events("source_click")[0]).toMatchObject({ source: "www.senamhi.gob.pe" });
    expect(JSON.stringify(layer())).not.toMatch(/Ana|Quispe|962/);
  });

  it("con Analytics directo no envía la visita automática ni activa publicidad", async () => {
    window.localStorage.setItem("nexociudad:medicion", "si");
    await open("/", { VITE_GA_MEASUREMENT_ID: "G-PRUEBA1" });
    await waitFor(() => expect(scripts()).toHaveLength(1));
    const calls = layer().map((entry) => Array.from(entry as unknown as ArrayLike<unknown>));
    expect(calls).toContainEqual([
      "config",
      "G-PRUEBA1",
      expect.objectContaining({ send_page_view: false, allow_google_signals: false }),
    ]);
    expect(calls).toContainEqual([
      "consent",
      "default",
      expect.objectContaining({ ad_storage: "denied", ad_user_data: "denied" }),
    ]);
  });

  it("en el seguimiento y el panel nunca carga ni pregunta", async () => {
    window.localStorage.setItem("nexociudad:medicion", "si");
    await open("/seguimiento");
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(scripts()).toEqual([]);
    expect(screen.queryByRole("region", { name: "Medición de visitas" })).toBeNull();
  });
});
