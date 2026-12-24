import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AccessProvider } from "@/components/panel/access";
import { ManualCapturePage } from "@/components/panel/manual-capture-page";
import { SourceReviewPage } from "@/components/panel/source-review-page";
import { canOpen, type Role } from "@/lib/panel/permissions";
import {
  cleanSourceUrl,
  diffLines,
  locationProblem,
  parseLinks,
  proposalContent,
  readProposalForm,
  titleSimilarity,
} from "@/lib/panel/source-review";

type Reply = { data: unknown; error: unknown };
const backend = {
  tables: {} as Record<string, unknown>,
  rpc: vi.fn<(name: string, args: Record<string, unknown>) => Reply>(),
};

vi.mock("@/lib/supabase", () => ({
  getSupabase: () => ({
    rpc: async (name: string, args: Record<string, unknown>) =>
      name === "get_team_names"
        ? { data: [{ id: "u1", display_name: "Persona Uno" }], error: null }
        : backend.rpc(name, args),
    from: (table: string) => {
      const query: Record<string, unknown> = {};
      for (const method of ["select", "eq", "neq", "in", "order", "limit", "single"]) {
        query[method] = () => query;
      }
      query["then"] = (resolve: (value: Reply) => unknown) =>
        Promise.resolve({ data: backend.tables[table] ?? [], error: null }).then(resolve);
      return query;
    },
  }),
}));
vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof import("@tanstack/react-router")>()),
  Link: ({ children }: { children: ReactNode }) => <a href="/panel">{children}</a>,
}));

const source = {
  id: "s1",
  name: "Fuente ficticia",
  url: "https://ficticia.example.test",
  allowed_domain: "ficticia.example.test",
  source_type: "institution",
  status: "enabled",
  channel: "manual",
  district: { slug: "huanuco", name: "Huánuco" },
  categories: [{ category: { id: "c1", slug: "agua", short_title: "Agua" } }],
};
const capture = {
  id: "k1",
  requested_url: "https://ficticia.example.test/aviso",
  extracted_title: "Título al capturar",
  extracted_excerpt: "Resumen al capturar",
  original_text: "Texto original ficticio",
  occurred_at: null,
  evidence: { notes: "Nota ficticia", links: ["https://ficticia.example.test/foto.jpg"] },
  revision: 1,
  previous_capture_id: null,
};
const proposal = {
  id: "p1",
  status: "pending",
  content: { title: "Título propuesto", summary: "Resumen propuesto", category: "agua" },
  confidence: null,
  verified_on: "2026-12-20",
  review_note: null,
  reviewed_by: null,
  reviewed_at: null,
  created_by: "u1",
  created_at: "2026-12-20T15:00:00Z",
  updated_at: "2026-12-20T15:00:00.123456+00:00",
  publication_id: null,
  source_id: "s1",
  source,
  capture,
};

beforeEach(() => {
  backend.rpc.mockReset();
  backend.tables = {
    sources: [source],
    categories: [{ id: "c1", slug: "agua", short_title: "Agua", accepts_reports: true }],
    districts: [{ id: "d1", slug: "huanuco", name: "Huánuco" }],
    ai_proposals: proposal,
    publications: [],
  };
});
afterEach(cleanup);

function show(node: ReactNode, roles: Role[], userId = "u2") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <AccessProvider
        value={{ userId, email: "", displayName: "Persona", suspended: false, roles }}
      >
        {node}
      </AccessProvider>
    </QueryClientProvider>,
  );
}

describe("Datos de una captura", () => {
  it("la misma publicación tiene una sola dirección", () => {
    expect(
      cleanSourceUrl(" https://web.facebook.com/pagina/posts/1?id=7&fbclid=x&utm_source=y#c "),
    ).toBe("https://web.facebook.com/pagina/posts/1?id=7");
  });

  it("la evidencia solo admite enlaces web", () => {
    expect(parseLinks("https://a.test/foto.jpg\n\njavascript:alert(1)\nuna nota")).toEqual({
      links: ["https://a.test/foto.jpg"],
      invalid: ["javascript:alert(1)", "una nota"],
    });
  });

  it("compara dos versiones línea por línea", () => {
    expect(diffLines("Corte a las 8\nZona centro", "Corte a las 10\nZona centro")).toEqual({
      removed: ["Corte a las 8"],
      added: ["Corte a las 10"],
    });
  });

  it("reconoce títulos parecidos sin mirar tildes ni mayúsculas", () => {
    expect(titleSimilarity("Corte de agua en Huánuco", "CORTE DE AGUA EN HUANUCO")).toBe(1);
    expect(titleSimilarity("Corte de agua en Huánuco", "Feria del libro")).toBe(0);
  });

  it("lo vacío pasa a null y la hora de Perú a UTC", () => {
    const form = new FormData();
    form.set("title", " Aviso ficticio ");
    form.set("occurred_at", "2026-12-20T08:00");
    form.set("latitude", "");
    expect(readProposalForm(form)).toMatchObject({
      title: "Aviso ficticio",
      district: null,
      occurred_at: "2026-12-20T13:00:00.000Z",
      latitude: null,
    });
  });

  it("no da por comprobada una ubicación sin punto o sin fuente", () => {
    const base = proposalContent.parse({ location_verified_on: "2026-12-20" });
    expect(locationProblem(proposalContent.parse({}))).toBeNull();
    expect(locationProblem(base)).toMatch(/coordenadas y su fuente/);
    expect(locationProblem({ ...base, latitude: -9.9 })).toMatch(/latitud y la longitud/);
    expect(
      locationProblem({ ...base, latitude: -9.9, longitude: -76.2, location_source: "Plano" }),
    ).toBeNull();
  });
});

describe("Registrar una captura", () => {
  const fill = async () => {
    fireEvent.change(await screen.findByLabelText(/^Enlace a la publicación/), {
      target: { value: "https://ficticia.example.test/aviso?fbclid=x" },
    });
    fireEvent.change(screen.getByLabelText(/^Texto original/), { target: { value: "Original" } });
    fireEvent.change(screen.getByLabelText(/^Título/), { target: { value: "Aviso ficticio" } });
    fireEvent.change(screen.getByLabelText(/^Resumen/), {
      target: { value: "Resumen ficticio suficiente" },
    });
  };

  it("propone la categoría y el distrito de la fuente, y envía el original aparte", async () => {
    backend.rpc.mockReturnValue({
      data: { capture_id: "k1", proposal_id: "p1", duplicate: false },
      error: null,
    });
    const onSaved = vi.fn();
    show(<ManualCapturePage sourceId="s1" onSaved={onSaved} />, ["source_operator"]);
    await fill();
    fireEvent.click(screen.getByRole("button", { name: "Enviar a revisión" }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith("p1"));
    expect(backend.rpc).toHaveBeenCalledWith(
      "register_manual_capture",
      expect.objectContaining({
        p_url: "https://ficticia.example.test/aviso",
        p_original_text: "Original",
        p_category_slug: "agua",
        p_district_slug: "huanuco",
      }),
    );
  });

  it("un duplicado lleva a la captura que ya existía", async () => {
    backend.rpc.mockReturnValue({
      data: { capture_id: "k0", proposal_id: "p0", duplicate: true },
      error: null,
    });
    const onSaved = vi.fn();
    show(<ManualCapturePage sourceId="s1" onSaved={onSaved} />, ["admin"]);
    await fill();
    fireEvent.click(screen.getByRole("button", { name: "Enviar a revisión" }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith("p0"));
  });

  it("si falla, muestra el motivo de la base y el reintento repite el mismo envío", async () => {
    backend.rpc.mockReturnValue({
      data: null,
      error: { code: "23514", message: "La fuente no está habilitada para captura" },
    });
    show(<ManualCapturePage sourceId="s1" onSaved={vi.fn()} />, ["admin"]);
    await fill();
    fireEvent.click(screen.getByRole("button", { name: "Enviar a revisión" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("no está habilitada");
    fireEvent.click(screen.getByRole("button", { name: "Enviar a revisión" }));
    await waitFor(() => expect(backend.rpc).toHaveBeenCalledTimes(2));
    const tokens = backend.rpc.mock.calls.map(([, args]) => args["p_token"]);
    expect(tokens[0]).toBe(tokens[1]);
  });

  it("sin fuentes habilitadas, o sin el rol, no hay formulario", async () => {
    backend.tables["sources"] = [{ ...source, status: "paused" }];
    show(<ManualCapturePage onSaved={vi.fn()} />, ["admin"]);
    expect(await screen.findByText("No hay fuentes habilitadas")).toBeInTheDocument();
    cleanup();
    show(<ManualCapturePage onSaved={vi.fn()} />, ["editor"]);
    expect(screen.getByText("Tu rol no puede registrar capturas")).toBeInTheDocument();
  });
});

describe("Revisar una captura", () => {
  const open = async () => {
    await screen.findByRole("heading", { name: "Original capturado" });
    await screen.findByLabelText(/^Título/);
  };

  it("muestra el original separado de la propuesta, y la imagen solo como enlace", async () => {
    show(<SourceReviewPage id="p1" />, ["verifier"]);
    await open();
    expect(screen.getByText("Texto original ficticio")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Título/)).toHaveValue("Título propuesto");
    expect(screen.getByRole("link", { name: /foto\.jpg/ })).toBeInTheDocument();
    expect(document.querySelector("img")).toBeNull();
    expect(screen.getByText("Sin calcular: captura manual")).toBeInTheDocument();
  });

  it("quien la registró no puede aprobarla", async () => {
    show(<SourceReviewPage id="p1" />, ["verifier"], "u1");
    await open();
    expect(screen.getByRole("button", { name: "Aprobar" })).toBeDisabled();
    expect(screen.getByText(/debe aprobarla otra persona/)).toBeInTheDocument();
  });

  it("un administrador que aprueba lo suyo tiene que explicarlo", async () => {
    show(<SourceReviewPage id="p1" />, ["admin"], "u1");
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Aprobar" }));
    expect(await screen.findByLabelText(/Por qué apruebas algo que registraste/)).toBeRequired();
    expect(screen.getByText(/marcará esta aprobación como propia/)).toBeInTheDocument();
  });

  it("sin fecha de verificación, o con cambios sin guardar, no se aprueba", async () => {
    backend.tables["ai_proposals"] = { ...proposal, verified_on: null };
    show(<SourceReviewPage id="p1" />, ["verifier"]);
    await open();
    expect(screen.getByRole("button", { name: "Aprobar" })).toBeDisabled();
    cleanup();
    backend.tables["ai_proposals"] = proposal;
    show(<SourceReviewPage id="p1" />, ["verifier"]);
    await open();
    expect(screen.getByRole("button", { name: "Aprobar" })).toBeEnabled();
    fireEvent.change(screen.getByLabelText(/^Título/), { target: { value: "Otro título" } });
    expect(screen.getByRole("button", { name: "Aprobar" })).toBeDisabled();
  });

  it("decide sobre la versión que se está viendo", async () => {
    backend.rpc.mockReturnValue({ data: null, error: null });
    show(<SourceReviewPage id="p1" />, ["verifier"]);
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Pedir cambios" }));
    fireEvent.change(await screen.findByLabelText(/^Motivo/), {
      target: { value: "Falta la hora" },
    });
    const buttons = screen.getAllByRole("button", { name: "Pedir cambios" });
    fireEvent.click(buttons[buttons.length - 1] as HTMLElement);
    await waitFor(() =>
      expect(backend.rpc).toHaveBeenCalledWith("review_source_proposal", {
        p_id: "p1",
        p_updated_at: proposal.updated_at,
        p_decision: "needs_changes",
        p_note: "Falta la hora",
      }),
    );
  });

  it("un analista solo lee, y un moderador no entra", async () => {
    show(<SourceReviewPage id="p1" />, ["analyst"]);
    await open();
    expect(screen.queryByRole("button", { name: "Aprobar" })).not.toBeInTheDocument();
    expect(screen.getByLabelText(/^Título/)).toBeDisabled();
    expect(canOpen(["analyst"], "source_review")).toBe(true);
    expect(canOpen(["moderator"], "source_review")).toBe(false);
  });

  it("una propuesta aprobada ya no se edita ni se decide otra vez", async () => {
    backend.tables["ai_proposals"] = { ...proposal, status: "accepted" };
    show(<SourceReviewPage id="p1" />, ["admin"]);
    await open();
    expect(screen.queryByRole("button", { name: "Archivar" })).not.toBeInTheDocument();
    expect(screen.getByLabelText(/^Título/)).toBeDisabled();
  });
});
