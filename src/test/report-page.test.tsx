import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ReportPage } from "@/components/nexociudad/report-page";
import { toMoment, type ReportSearch } from "@/lib/community";
import { toOccurredAt } from "@/lib/nexociudad-api";
import { fakeImageTools, photo } from "./fake-images";

const REPORT_ID = "00000000-0000-4000-8000-000000000001";
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const sent: Record<string, unknown>[] = [];
let answers: (() => Response | Promise<Response>)[] = [];
const uploads: Headers[] = [];
let uploadAnswers: typeof answers = [];

const category = (slug: string, accepts_reports: boolean) => ({
  slug,
  title: slug,
  short_title: slug,
  description: "",
  group_name: "",
  icon: "",
  accepts_reports,
});

let regionFails = false;
async function fakeFetch(url: string, init?: RequestInit) {
  if (url.includes("/districts?") && url.includes("provinces"))
    return regionFails
      ? json({}, 500)
      : json([
          { slug: "huanuco", name: "Huánuco", province: { name: "Huánuco" } },
          { slug: "llata", name: "Llata", province: { name: "Huamalíes" } },
        ]);
  if (url.includes("/districts?")) return json([{ slug: "huanuco", name: "Huánuco" }]);
  if (url.includes("/categories?"))
    return json([category("transito", true), category("noticias", false)]);
  if (url.includes("/report_topics?"))
    return json([
      { slug: "transito", kind: "report", label: "transito" },
      { slug: "ciclovias", kind: "idea", label: "ciclovias" },
      { slug: "talleres", kind: "notice", label: "talleres" },
      { slug: "dato-incorrecto", kind: "correction", label: "dato incorrecto" },
    ]);
  if (url.endsWith("/functions/v1/report-image")) {
    uploads.push(new Headers(init?.headers));
    return (uploadAnswers.shift() ?? (() => json({ ok: true }, 201)))();
  }
  sent.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
  return (answers.shift() ?? (() => json(REPORT_ID)))();
}

function renderForm(search: ReportSearch = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createRouter({
    routeTree: createRootRoute({ component: () => <ReportPage {...search} /> }),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router as never} />
    </QueryClientProvider>,
  );
}

const fill = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

async function fillRequired() {
  await screen.findByRole("option", { name: "transito" });
  fill(/^Categoría/, "transito");
  fill(/^Distrito/, "huanuco");
  fill(/^Calle/, "Jr. Ficticio 123");
  fill(/^Descripción/, "Descripción ficticia de prueba");
  fireEvent.click(screen.getByRole("checkbox"));
}

beforeEach(() => {
  vi.stubEnv("VITE_SUPABASE_URL", "https://ejemplo.test");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "clave-de-prueba");
  vi.stubGlobal("fetch", vi.fn(fakeFetch));
  vi.stubGlobal("scrollTo", vi.fn());
  sent.length = 0;
  regionFails = false;
  answers = [];
  uploads.length = 0;
  uploadAnswers = [];
  fakeImageTools();
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Distritos de una corrección", () => {
  it("ofrece toda la región y llega con el distrito de la ficha", async () => {
    renderForm({ tipo: "correccion", contenido: "/lugar/hospital", distrito: "llata" });
    await screen.findByRole("option", { name: "Llata" });
    expect(screen.getByLabelText(/^Distrito/)).toHaveValue("llata");
    fill(/^Categoría/, "dato-incorrecto");
    fill(/^Contenido/, "Hospital ficticio");
    fill(/^Descripción/, "Descripción ficticia de prueba");
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: /Enviar corrección/ }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ p_kind: "correction", p_district_slug: "llata" });
  });

  it("al pasar a reporte vuelve a los activos y no elige uno por su cuenta", async () => {
    renderForm({ tipo: "correccion", distrito: "llata" });
    await screen.findByRole("option", { name: "Llata" });
    fireEvent.click(screen.getByRole("radio", { name: /Reporte ciudadano/ }));
    await waitFor(() =>
      expect(screen.queryByRole("option", { name: "Llata" })).not.toBeInTheDocument(),
    );
    expect(screen.getByLabelText(/^Distrito/)).toHaveValue("");
  });

  it("si la lista de la región falla, quedan los distritos activos", async () => {
    regionFails = true;
    renderForm({ tipo: "correccion" });
    expect(await screen.findByRole("option", { name: "Huánuco" })).toBeInTheDocument();
  });
});

describe("Formulario de reporte", () => {
  it("envía los datos y confirma la recepción", async () => {
    renderForm();
    await fillRequired();
    expect(screen.queryByRole("option", { name: "ciclovias" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Enviar reporte/ }));
    expect(await screen.findByText("REPORTE CIUDADANO · RECIBIDO")).toBeInTheDocument();
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      p_kind: "report",
      p_topic: "transito",
      p_district_slug: "huanuco",
      p_reference: "Jr. Ficticio 123",
      p_privacy_accepted: true,
      p_latitude: null,
      p_occurred_at: null,
    });
  });

  it.each([
    ["idea", "idea", "ciclovias", "Enviar idea"],
    ["aviso", "notice", "talleres", "Enviar aviso"],
    ["correccion", "correction", "dato-incorrecto", "Enviar corrección"],
  ] as const)("abre y envía el tipo «%s»", async (tipo, kind, topic, button) => {
    renderForm({ tipo, contenido: "/evento/feria" });
    await waitFor(() => expect(screen.getAllByRole("option").length).toBeGreaterThan(3));
    fill(/^Categoría/, topic);
    fill(/^Distrito/, "huanuco");
    fill(/^(Calle|Contenido)/, "Lugar ficticio");
    fill(/^Descripción/, "Descripción ficticia de prueba");
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: button }));
    expect(await screen.findByText(/· RECIBIDO$/)).toBeInTheDocument();
    expect(sent[0]).toMatchObject({
      p_kind: kind,
      p_topic: topic,
      p_content_url: kind === "correction" ? "/evento/feria" : null,
    });
  });

  it("al terminar entrega el enlace de seguimiento con el código detrás de «#»", async () => {
    renderForm();
    await fillRequired();
    fireEvent.click(screen.getByRole("button", { name: /Enviar reporte/ }));
    const link = await screen.findByRole("link", { name: /Ver el seguimiento/ });
    expect(link).toHaveAttribute("href", `/seguimiento#${sent[0]?.["p_client_token"]}`);
  });

  it("cambiar de tipo quita la categoría que ya no corresponde", async () => {
    renderForm();
    await fillRequired();
    fireEvent.click(screen.getByRole("radio", { name: /Idea o propuesta/ }));
    expect(screen.getByLabelText(/^Categoría/)).toHaveValue("");
    expect(screen.queryByRole("option", { name: "transito" })).not.toBeInTheDocument();
  });

  it("si falla la red conserva el texto y reintenta con el mismo identificador", async () => {
    answers = [() => Promise.reject(new TypeError("sin red"))];
    renderForm();
    await fillRequired();
    fireEvent.click(screen.getByRole("button", { name: /Enviar reporte/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("no se duplicará");
    expect(screen.getByLabelText(/^Calle/)).toHaveValue("Jr. Ficticio 123");
    fireEvent.click(screen.getByRole("button", { name: /Enviar reporte/ }));
    await screen.findByText("REPORTE CIUDADANO · RECIBIDO");
    expect(sent[1]?.["p_client_token"]).toBe(sent[0]?.["p_client_token"]);
  });

  it("muestra el motivo cuando la base rechaza el envío", async () => {
    answers = [() => json({ code: "PT429", message: "Has enviado varios reportes." }, 429)];
    renderForm();
    await fillRequired();
    fireEvent.click(screen.getByRole("button", { name: /Enviar reporte/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Has enviado varios reportes.");
  });

  it("pide solo nombre y teléfono, y no envía un nombre suelto", async () => {
    renderForm();
    await fillRequired();
    expect(screen.queryByLabelText(/^Correo/)).toBeNull();
    fill(/^Nombre/, "Persona Ficticia");
    fireEvent.click(screen.getByRole("button", { name: /Enviar reporte/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("agrega también un teléfono");
    expect(sent).toHaveLength(0);
  });

  it("sin conexión configurada avisa y no deja enviar", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "");
    renderForm();
    expect(await screen.findByText(/todavía no está disponible/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox"));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Enviar reporte/ })).toBeDisabled(),
    );
  });
});

describe("Privacidad del envío", () => {
  const place = { latitude: -9.93, longitude: -76.24 };
  const addPlace = async () => {
    const getCurrentPosition = vi.fn((done: (position: unknown) => void) =>
      done({ coords: place }),
    );
    vi.stubGlobal("navigator", { ...navigator, geolocation: { getCurrentPosition } });
    expect(getCurrentPosition).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /Agregar mi ubicación/ }));
    await screen.findByRole("button", { name: /Ubicación agregada/ });
  };

  it("la ubicación solo viaja si se agrega, y se puede quitar", async () => {
    renderForm();
    await fillRequired();
    await addPlace();
    fireEvent.click(screen.getByRole("button", { name: /Ubicación agregada/ }));
    fireEvent.click(screen.getByRole("button", { name: /Enviar reporte/ }));
    await screen.findByText("REPORTE CIUDADANO · RECIBIDO");
    expect(sent[0]).toMatchObject({ p_latitude: null, p_longitude: null });

    cleanup();
    renderForm();
    await fillRequired();
    await addPlace();
    fireEvent.click(screen.getByRole("button", { name: /Enviar reporte/ }));
    await screen.findByText("REPORTE CIUDADANO · RECIBIDO");
    expect(sent[1]).toMatchObject({ p_latitude: -9.93, p_longitude: -76.24 });
  });

  it("una corrección no arrastra la ubicación que se agregó antes", async () => {
    renderForm();
    await fillRequired();
    await addPlace();
    fireEvent.click(screen.getByRole("radio", { name: /corrección/i }));
    await screen.findByRole("option", { name: "dato incorrecto" });
    fill(/^Categoría/, "dato-incorrecto");
    fill(/^Distrito/, "llata");
    fill(/^Contenido que hay/, "Título ficticio");
    fireEvent.click(screen.getByRole("button", { name: /Enviar corrección/ }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ p_kind: "correction", p_latitude: null, p_longitude: null });
  });

  it("sin aceptar la privacidad no se puede enviar", async () => {
    renderForm();
    await fillRequired();
    fireEvent.click(screen.getByRole("checkbox"));
    expect(screen.getByRole("button", { name: /Enviar reporte/ })).toBeDisabled();
  });

  it("los datos personales no quedan en pantalla, en la dirección ni en el navegador", async () => {
    renderForm();
    await fillRequired();
    fill(/^Nombre/, "Persona Ficticia");
    fill(/^Teléfono/, "900 000 000");
    fireEvent.click(screen.getByRole("button", { name: /Enviar reporte/ }));
    await screen.findByText("REPORTE CIUDADANO · RECIBIDO");
    expect(sent[0]).toMatchObject({ p_contact_phone: "900 000 000" });
    const left = [
      document.body.textContent,
      window.location.href,
      ...Object.values({ ...localStorage }),
      ...Object.values({ ...sessionStorage }),
    ].join(" ");
    expect(left).not.toMatch(/Persona Ficticia|900 000 000/);
  });
});

describe("Fotos del reporte", () => {
  const photoList = () => within(screen.getByRole("list", { name: "Fotos agregadas" }));
  const choose = (...files: File[]) =>
    fireEvent.change(screen.getByLabelText(/Agregar/), { target: { files } });
  const send = () => fireEvent.click(screen.getByRole("button", { name: /Enviar reporte/ }));

  it("avisa de lo que no se debe subir y sube cada foto con el identificador del reporte", async () => {
    renderForm();
    await fillRequired();
    expect(screen.getByLabelText(/Agregar fotos/)).toHaveAccessibleDescription(
      /rostros, placas, documentos/,
    );
    choose(photo("uno.jpg"), photo("dos.png", "png"));
    expect(await screen.findByText(/2 de 5 fotos/)).toBeInTheDocument();
    expect(uploads).toHaveLength(0);
    send();
    expect(await screen.findByText(/Recibimos 2 fotos/)).toBeInTheDocument();
    expect(uploads.map((headers) => headers.get("x-client-token"))).toEqual(
      Array(2).fill(sent[0]?.["p_client_token"]),
    );
    expect(uploads[0]?.get("content-type")).toBe("image/webp");
    expect(new Set(uploads.map((headers) => headers.get("x-file-id"))).size).toBe(2);
  });

  it("quita una foto antes de enviar y devuelve el foco al selector", async () => {
    renderForm();
    await fillRequired();
    choose(photo("uno.jpg"), photo("dos.jpg"));
    fireEvent.click(await screen.findByRole("button", { name: "Quitar la foto 2" }));
    expect(photoList().getAllByRole("listitem")).toHaveLength(1);
    await waitFor(() => expect(screen.getByLabelText(/Agregar otra foto/)).toHaveFocus());
    send();
    await screen.findByText("REPORTE CIUDADANO · RECIBIDO");
    expect(uploads).toHaveLength(1);
  });

  it("explica por qué no agrega un archivo y conserva las fotos válidas", async () => {
    renderForm();
    await fillRequired();
    choose(photo("buena.jpg"), new File(["<svg/>"], "dibujo.svg", { type: "image/svg+xml" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "«dibujo.svg» no es una foto JPG, PNG o WebP.",
    );
    expect(photoList().getAllByRole("listitem")).toHaveLength(1);
  });

  it("si una foto falla, el reporte sigue guardado y se reintenta solo esa foto", async () => {
    uploadAnswers = [
      () => json({ ok: true }, 201),
      () => json({ message: "No pudimos guardar la imagen." }, 500),
    ];
    renderForm();
    await fillRequired();
    choose(photo("uno.jpg"), photo("dos.jpg"));
    await screen.findByText(/2 de 5 fotos/);
    send();
    expect(await screen.findByText(/Tu envío está guardado/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Reintentar las fotos" }));
    expect(await screen.findByText(/Recibimos 2 fotos/)).toBeInTheDocument();
    expect(screen.queryByText(/Tu envío está guardado/)).not.toBeInTheDocument();
    expect(sent).toHaveLength(1);
    expect(uploads).toHaveLength(3);
    expect(uploads[2]?.get("x-file-id")).toBe(uploads[1]?.get("x-file-id"));
  });

  it("no ofrece reintentar una foto que el servidor rechazó", async () => {
    uploadAnswers = [() => json({ message: "La imagen está dañada." }, 422)];
    renderForm();
    await fillRequired();
    choose(photo("uno.jpg"));
    await screen.findByText(/1 de 5 fotos/);
    send();
    expect(await screen.findByText(/La imagen está dañada/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Reintentar/ })).not.toBeInTheDocument();
  });
});

describe("Fecha del hecho", () => {
  const now = new Date("2026-12-21T02:00:00Z"); // 20/12, 21:00 en Perú

  it.each([
    ["", "", undefined],
    ["2026-12-19", "08:30", "2026-12-19T13:30:00.000Z"],
    ["2026-12-19", "", "2026-12-19T17:00:00.000Z"],
    ["", "20:00", "2026-12-21T01:00:00.000Z"],
    ["2026-12-20", "23:59", now.toISOString()],
  ])("%s %s", (date, time, expected) => {
    expect(toOccurredAt(date, time, now)?.toISOString()).toBe(expected);
  });

  it("un aviso admite una hora por venir; un reporte, no", () => {
    expect(toMoment("notice", "2027-01-10", "09:00", now)?.toISOString()).toBe(
      "2027-01-10T14:00:00.000Z",
    );
    expect(toMoment("report", "2026-12-20", "23:59", now)).toEqual(now);
  });
});
