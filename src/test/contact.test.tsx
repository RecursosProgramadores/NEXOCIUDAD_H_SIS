import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AppShell } from "@/components/nexociudad/app-shell";
import { ContactPage } from "@/components/nexociudad/contact-page";
import { CityProvider } from "@/components/nexociudad/shared";
import { contactChannels, contactFormReady } from "@/lib/contact";

const CHAT = "https://wa.me/51900000000?text=Hola%2C%20NexoCiudad.%20Necesito%20informaci%C3%B3n.";
const SUCCESS =
  "Recibimos tu mensaje. El equipo de NexoCiudad lo revisará y responderá por el canal indicado.";

function renderAt(path = "/contacto") {
  const root = createRootRoute({
    component: () => (
      <CityProvider>
        <AppShell>
          <Outlet />
        </AppShell>
      </CityProvider>
    ),
  });
  const router = createRouter({
    routeTree: root.addChildren([
      createRoute({ getParentRoute: () => root, path: "/contacto", component: ContactPage }),
      createRoute({ getParentRoute: () => root, path: "/mapa", component: () => <h1>Mapa</h1> }),
      createRoute({ getParentRoute: () => root, path: "/", component: () => <h1>Inicio</h1> }),
    ]),
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider router={router as never} />
    </QueryClientProvider>,
  );
}

/** Activa el formulario y responde a los envíos; el resto de la red sigue cerrado. */
function activate(reply: () => Response) {
  vi.stubEnv("VITE_SUPABASE_URL", "https://prueba.test");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "publica");
  const sent: Record<string, unknown>[] = [];
  vi.stubGlobal("fetch", (url: string, init?: RequestInit) => {
    if (!url.endsWith("/rpc/submit_contact_message")) return Promise.reject(new Error("Sin red"));
    sent.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
    return Promise.resolve(reply());
  });
  return sent;
}
const saved = () => Response.json("00000000-0000-4000-8000-000000000001");

async function fill() {
  fireEvent.change(await screen.findByLabelText("Nombre"), { target: { value: "Persona" } });
  fireEvent.change(screen.getByLabelText("Correo"), { target: { value: "persona@correo.test" } });
  fireEvent.change(screen.getByLabelText("Asunto"), { target: { value: "alianzas" } });
  fireEvent.change(screen.getByLabelText("Mensaje"), {
    target: { value: "Mensaje de prueba para el equipo." },
  });
  fireEvent.click(screen.getByRole("checkbox", { name: /política de privacidad/ }));
}
const send = () => fireEvent.click(screen.getByRole("button", { name: "Enviar mensaje" }));

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Canales configurados", () => {
  it("sin variables no hay ningún canal", () => {
    expect(contactChannels({})).toEqual({});
    expect(contactFormReady({})).toBe(false);
  });

  it("arma el enlace de WhatsApp con el mensaje inicial", () => {
    for (const VITE_WHATSAPP_NUMBER of ["51900000000", "+51 900 000 000", "900000000"])
      expect(contactChannels({ VITE_WHATSAPP_NUMBER }).whatsapp).toBe(CHAT);
  });

  it("un valor mal escrito cuenta como pendiente", () => {
    expect(contactChannels({ VITE_WHATSAPP_NUMBER: "pendiente" }).whatsapp).toBeUndefined();
    expect(contactChannels({ VITE_WHATSAPP_NUMBER: "123" }).whatsapp).toBeUndefined();
    expect(contactChannels({ VITE_CONTACT_EMAIL: "sin-arroba" }).email).toBeUndefined();
  });
});

describe("Página de contacto", () => {
  it("sin configurar lo dice, no inventa datos y no deja enviar", async () => {
    renderAt();
    expect(await screen.findByRole("heading", { level: 1, name: "Contáctanos" })).toBeVisible();
    expect(screen.getAllByText("Canal pendiente de configuración")).toHaveLength(2);
    expect(screen.queryByText("Horario de atención")).toBeNull();
    expect(screen.getByText("Este formulario todavía no recibe mensajes.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Enviar mensaje" })).toBeDisabled();
    expect(screen.getByLabelText("Nombre")).toBeDisabled();
    expect(document.querySelector('a[href^="mailto:"], a[href*="wa.me"]')).toBeNull();
  });

  it("con los canales configurados los muestra en la página y en el pie", async () => {
    vi.stubEnv("VITE_CONTACT_EMAIL", "equipo@correo.test");
    vi.stubEnv("VITE_WHATSAPP_NUMBER", "51900000000");
    vi.stubEnv("VITE_CONTACT_HOURS", "Horario de prueba");
    renderAt();
    const channels = within(await screen.findByRole("region", { name: "Canales oficiales" }));
    expect(channels.getByText("Horario de prueba")).toBeInTheDocument();
    expect(channels.queryByText(/pendiente/)).toBeNull();
    const footer = within(screen.getByRole("contentinfo"));
    expect(footer.getByRole("link", { name: "Contacto" })).toHaveAttribute("href", "/contacto");
    expect(footer.getByRole("link", { name: /^WhatsApp/ })).toHaveAttribute("href", CHAT);
    expect(footer.getByRole("link", { name: "equipo@correo.test" })).toBeInTheDocument();
  });

  it("señala cada error junto a su campo y lleva el foco al primero", async () => {
    const sent = activate(saved);
    renderAt();
    await screen.findByLabelText("Nombre");
    send();
    const name = screen.getByLabelText("Nombre");
    expect(name).toHaveFocus();
    expect(name).toBeInvalid();
    expect(name).toHaveAccessibleDescription("Escribe tu nombre.");
    expect(screen.getByLabelText("Correo")).toHaveAccessibleDescription("Escribe tu correo.");
    expect(screen.getByLabelText("Asunto")).toHaveAccessibleDescription("Elige un asunto.");
    expect(screen.getByLabelText("Mensaje")).toHaveAccessibleDescription(/al menos 15/);
    expect(screen.getByRole("checkbox")).toHaveAccessibleDescription(/Acepta la política/);
    fireEvent.change(name, { target: { value: "Persona" } });
    expect(name).not.toHaveAttribute("aria-invalid");
    expect(sent).toHaveLength(0);
  });

  it("no envía sin aceptar la privacidad ni con un correo mal escrito", async () => {
    const sent = activate(saved);
    renderAt();
    await fill();
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.change(screen.getByLabelText("Correo"), { target: { value: "persona@" } });
    send();
    expect(screen.getByLabelText("Correo")).toHaveFocus();
    expect(screen.getByRole("checkbox")).toBeInvalid();
    expect(sent).toHaveLength(0);
  });

  it("confirma solo cuando la base respondió que lo guardó", async () => {
    const sent = activate(saved);
    renderAt();
    await fill();
    send();
    expect(screen.getByRole("button", { name: "Enviando…" })).toBeDisabled();
    expect(screen.queryByText(SUCCESS)).toBeNull();
    const done = (await screen.findByText(SUCCESS)).closest('[role="status"]');
    expect(done).toHaveFocus();
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      p_name: "Persona",
      p_email: "persona@correo.test",
      p_topic: "alianzas",
      p_privacy_accepted: true,
      p_trap: "",
    });
  });

  it("si falla conserva lo escrito y reintenta con el mismo identificador", async () => {
    let fails = true;
    const sent = activate(() => (fails ? Response.json({}, { status: 500 }) : saved()));
    renderAt();
    await fill();
    send();
    expect(await screen.findByRole("alert")).toHaveTextContent("Tu mensaje no se envió.");
    expect(screen.queryByText(SUCCESS)).toBeNull();
    expect(screen.getByLabelText("Mensaje")).toHaveValue("Mensaje de prueba para el equipo.");
    fails = false;
    send();
    await screen.findByText(SUCCESS);
    expect(sent[1]?.["p_client_token"]).toBe(sent[0]?.["p_client_token"]);
  });

  it("explica el límite de envíos", async () => {
    activate(() => Response.json({ code: "PT429", message: "reportes" }, { status: 429 }));
    renderAt();
    await fill();
    send();
    expect(await screen.findByRole("alert")).toHaveTextContent("Enviaste varios mensajes seguidos");
  });

  it("una tarjeta elige el asunto y lleva al formulario", async () => {
    activate(saved);
    Element.prototype.scrollIntoView = () => {};
    renderAt();
    const card = await screen.findByRole("button", { name: /Soporte técnico/ });
    fireEvent.click(card);
    expect(card).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText("Asunto")).toHaveValue("soporte");
    expect(screen.getByLabelText("Nombre")).toHaveFocus();
  });
});

describe("Botón flotante de WhatsApp", () => {
  const name = "Contactar a NexoCiudad por WhatsApp";

  it("no existe sin número, ni en el mapa", async () => {
    renderAt("/");
    await screen.findByRole("heading", { name: "Inicio" });
    expect(screen.queryByRole("link", { name })).toBeNull();
    cleanup();
    vi.stubEnv("VITE_WHATSAPP_NUMBER", "51900000000");
    renderAt("/mapa");
    await screen.findByRole("heading", { name: "Mapa" });
    expect(screen.queryByRole("link", { name })).toBeNull();
  });

  it("abre el chat en otra pestaña y su ayuda se cierra con Escape", async () => {
    vi.stubEnv("VITE_WHATSAPP_NUMBER", "51900000000");
    renderAt("/");
    const link = await screen.findByRole("link", { name });
    expect(link).toHaveAttribute("href", CHAT);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(link).toHaveTextContent("WhatsApp");
    fireEvent.focus(link);
    expect(screen.getByRole("tooltip")).toHaveTextContent("Se abre en otra pestaña");
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("tooltip")).toBeNull());
  });
});
