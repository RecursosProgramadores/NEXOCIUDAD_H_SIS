import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ReportImagesCard } from "@/components/panel/report-images-card";

const row = (id: string, status: string, extra = {}) => ({
  id,
  status,
  mime_type: "image/webp",
  byte_size: 300_000,
  width: 2048,
  height: 1536,
  sha256: "a".repeat(64),
  created_at: "2026-12-21T12:00:00Z",
  reviewed_by: null,
  reviewed_at: null,
  review_reason: null,
  ...extra,
});

let rows: ReturnType<typeof row>[] = [];
const invoke = vi.fn();
const rpc = vi.fn();

vi.mock("@/lib/supabase", () => ({
  getSupabase: () => {
    const query = {
      select: () => query,
      eq: () => query,
      not: () => query,
      order: () => Promise.resolve({ data: rows, error: null }),
    };
    return { from: () => query, rpc, functions: { invoke } };
  },
}));

function renderCard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ReportImagesCard reportId="reporte" />
    </QueryClientProvider>,
  );
}

const links = () => invoke.mock.calls.map(([, options]) => options.body);

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => "blob:prueba");
  URL.revokeObjectURL = vi.fn();
  vi.stubGlobal("fetch", () => Promise.resolve(new Response("foto")));
  invoke.mockResolvedValue({ data: { url: "https://ejemplo.test/firmada" }, error: null });
  rpc.mockImplementation((name: string) =>
    Promise.resolve({
      data: name === "get_team_names" ? [{ id: "ana", display_name: "Persona Ficticia" }] : null,
      error: null,
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("Fotos en el panel", () => {
  it("sin fotos lo dice", async () => {
    rows = [];
    renderCard();
    expect(await screen.findByText("Este reporte no tiene fotos.")).toBeInTheDocument();
  });

  it("muestra la foto pendiente y la amplía sin pedir otro enlace", async () => {
    rows = [row("1", "pending")];
    renderCard();
    expect(await screen.findByText("1 sin revisar")).toBeInTheDocument();
    expect(screen.getByText("Pendiente de revisión")).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: "Ampliar la foto 1" }));
    const dialog = await screen.findByRole("dialog", { name: "Foto 1 del reporte" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Ampliar" }));
    expect(within(dialog).getByRole("status")).toHaveTextContent("150 %");
    expect(links()).toEqual([{ imageId: "1", download: false }]);
  });

  it("no pide una foto sensible hasta que alguien decide verla", async () => {
    rows = [
      row("1", "sensitive", {
        reviewed_by: "ana",
        reviewed_at: "2026-12-21T13:00:00Z",
        review_reason: "Se ve una placa",
      }),
    ];
    renderCard();
    expect(await screen.findByText(/La revisó Persona Ficticia el/)).toHaveTextContent(
      "Se ve una placa",
    );
    expect(links()).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: /Ver foto 1 de todos modos/ }));
    await screen.findByRole("button", { name: "Ampliar la foto 1" });
    expect(links()).toHaveLength(1);
  });

  it.each([
    ["Marcar como sensible", "sensitive"],
    ["Marcar como no válida", "invalid"],
    ["Sirve como evidencia", "valid"],
  ])("«%s» pide un motivo y lo guarda", async (button, status) => {
    rows = [row("1", "pending")];
    renderCard();
    fireEvent.click(await screen.findByRole("button", { name: button }));
    const dialog = await screen.findByRole("alertdialog");
    fireEvent.change(within(dialog).getByLabelText(/Motivo/), {
      target: { value: " Motivo ficticio " },
    });
    fireEvent.click(within(dialog).getAllByRole("button").at(-1)!);
    await waitFor(() =>
      expect(rpc).toHaveBeenCalledWith("review_report_image", {
        p_image_id: "1",
        p_status: status,
        p_reason: "Motivo ficticio",
      }),
    );
  });

  it("explica que el rol no permite ver la foto", async () => {
    rows = [row("1", "pending")];
    invoke.mockResolvedValue({
      data: null,
      error: new FunctionsHttpError(new Response("{}", { status: 403 })),
    });
    renderCard();
    expect(await screen.findByText("Tu rol no permite ver las fotos.")).toBeInTheDocument();
  });
});
