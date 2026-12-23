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

import { CommunityPage } from "@/components/nexociudad/community-page";
import { FollowUpPage } from "@/components/nexociudad/follow-up-page";
import { CityProvider } from "@/components/nexociudad/shared";
import { fetchCityContent } from "@/lib/city-content";
import {
  communitySearchSchema,
  PENDING_LOCATION,
  readToken,
  reportSearchSchema,
  type CommunityFilters,
} from "@/lib/community";
import { mapItems } from "@/lib/map-items";
import { availableActions, type ReportCase } from "@/lib/panel/community";

import { expectEmptyNotice } from "./heading-order";

const TOKEN = "00000000-0000-4000-8000-0000000000aa";
const row = (slug: string, more: object = {}) => ({
  public_slug: slug,
  public_title: `Título ficticio ${slug}`,
  public_summary: "Resumen ficticio escrito por el equipo",
  public_place: "Parque ficticio",
  public_response: null,
  public_event_at: null,
  public_latitude: -9.93,
  public_longitude: -76.24,
  kind: "report",
  status: "published",
  published_at: "2026-12-20T15:00:00Z",
  resolved_at: null,
  public_updated_at: "2026-12-20T15:00:00Z",
  district: { name: "Huánuco" },
  category: { slug: "comunidad" },
  topic: { label: "Basura" },
  ...more,
});
const participations = [
  row("bache"),
  row("idea", {
    kind: "idea",
    status: "in_progress",
    public_latitude: null,
    public_longitude: null,
    public_response: "Respuesta ficticia del equipo",
    district: { name: "Amarilis" },
    topic: { label: "Ciclovías" },
  }),
  row("resuelto", { status: "resolved", resolved_at: "2026-12-20T18:00:00Z" }),
];

let answer: (path: string, body: unknown) => Response;
const requests: string[] = [];

beforeEach(() => {
  vi.stubEnv("VITE_SUPABASE_URL", "https://ejemplo.test");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "clave-de-prueba");
  vi.stubGlobal("scrollTo", vi.fn());
  requests.length = 0;
  answer = (path) => Response.json(path === "citizen_reports" ? participations : []);
  vi.stubGlobal("fetch", async (input: string, init?: RequestInit) => {
    requests.push(input);
    const path = new URL(input).pathname.split("/").at(-1) ?? "";
    return answer(path, init?.body ? JSON.parse(String(init.body)) : undefined);
  });
});
afterEach(() => {
  cleanup();
  window.location.hash = "";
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

function Community() {
  const [filters, setFilters] = useState<CommunityFilters>({});
  return <CommunityPage filters={filters} onChange={setFilters} />;
}

describe("Página de Comunidad", () => {
  it("muestra lo aprobado con su estado, su respuesta y la ubicación pendiente", async () => {
    show(Community);
    expect(await screen.findByText("3 participaciones")).toBeInTheDocument();
    const idea = screen.getByRole("link", { name: "Título ficticio idea" }).closest("article");
    const card = within(idea as HTMLElement);
    expect(card.getByText("En atención")).toBeInTheDocument();
    expect(card.getByText("Respuesta ficticia del equipo")).toBeInTheDocument();
    expect(card.getByText(PENDING_LOCATION)).toBeInTheDocument();
    expect(screen.getAllByText(PENDING_LOCATION)).toHaveLength(1);
    expect(screen.getByRole("link", { name: "105" })).toHaveAttribute("href", "tel:105");
  });

  it("solo pide columnas públicas y estados aprobados", async () => {
    await fetchCityContent();
    const url = new URL(requests.find((item) => item.includes("citizen_reports")) ?? "");
    expect(url.searchParams.get("select")).not.toMatch(
      /description|contact|client_token|street_reference|(^|,)(latitude|longitude)/,
    );
    expect(url.searchParams.get("status")).toBe("in.(published,in_progress,resolved)");
  });

  it("filtra por tipo y estado, avisa si no queda nada y quita los filtros", async () => {
    show(Community);
    await screen.findByText("3 participaciones");
    fireEvent.click(screen.getByRole("button", { name: "Ideas" }));
    expect(screen.getByText("1 participación")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Estado"), { target: { value: "resuelto" } });
    expect(screen.getByText("No hay participaciones con estos filtros")).toBeInTheDocument();
    expectEmptyNotice("No hay participaciones con estos filtros", 3);
    fireEvent.click(screen.getByRole("button", { name: "Quitar filtros" }));
    expect(screen.getByText("3 participaciones")).toBeInTheDocument();
  });

  it("vacía invita a participar; con error lo dice y no finge que está vacía", async () => {
    answer = () => Response.json([]);
    show(Community);
    expect(
      await screen.findByText("Todavía no hay participaciones publicadas"),
    ).toBeInTheDocument();
    cleanup();
    answer = () => Response.json({ message: "x" }, { status: 500 });
    show(Community);
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.queryByText("Todavía no hay participaciones publicadas")).toBeNull();
  });

  it("el mapa solo recibe lo que tiene punto comprobado y sigue abierto", async () => {
    const items = mapItems(await fetchCityContent(), Date.now());
    const community = items.filter((item) => item.type === "community");
    expect(community.filter((item) => item.point).map((item) => item.ref)).toEqual(["bache"]);
    expect(community.map((item) => item.ref)).not.toContain("resuelto");
  });
});

describe("Direcciones", () => {
  it("un filtro o un enlace manipulado se ignora", () => {
    expect(
      communitySearchSchema.parse({ participacion: "x", estado: "pending", distrito: "<b>" }),
    ).toEqual({});
    expect(reportSearchSchema.parse({ tipo: "x", contenido: "javascript:alert(1)" })).toEqual({});
    expect(reportSearchSchema.parse({ contenido: "//otro.example" }).contenido).toBeUndefined();
  });

  it("reconoce el código dentro del enlace", () => {
    expect(readToken(`https://ejemplo.test/seguimiento#${TOKEN.toUpperCase()}`)).toBe(TOKEN);
    expect(readToken("0000-incompleto")).toBeUndefined();
  });
});

describe("Seguimiento", () => {
  const participation = {
    kind: "report",
    topic: "Basura",
    status: "in_review",
    created_at: "2026-12-20T15:00:00Z",
    awaiting_info: true,
    messages: [{ from_team: true, body: "¿En qué cuadra es?", at: "2026-12-20T16:00:00Z" }],
    response: null,
    public_slug: null,
  };

  it("muestra la pregunta y envía la respuesta con el código, nunca en la dirección", async () => {
    window.location.hash = TOKEN;
    const answers: unknown[] = [];
    answer = (path, body) => {
      if (path === "answer_participation") {
        answers.push(body);
        return Response.json(true);
      }
      return Response.json(
        answers.length ? { ...participation, awaiting_info: false } : participation,
      );
    };
    show(FollowUpPage);
    expect(await screen.findByText("¿En qué cuadra es?")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Tu respuesta/), { target: { value: "Cuadra cinco" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar respuesta" }));
    await vi.waitFor(() => expect(screen.queryByLabelText(/Tu respuesta/)).toBeNull());
    expect(answers).toEqual([{ p_token: TOKEN, p_body: "Cuadra cinco" }]);
    expect(requests.join()).not.toContain(TOKEN);
  });

  it("avisa de un código incompleto o desconocido", async () => {
    answer = () => Response.json(null);
    show(FollowUpPage);
    const field = await screen.findByLabelText(/Tu enlace o código/);
    fireEvent.change(field, { target: { value: "1234" } });
    fireEvent.click(screen.getByRole("button", { name: "Consultar" }));
    expect(screen.getByRole("alert")).toHaveTextContent("no está completo");
    fireEvent.change(field, { target: { value: TOKEN } });
    fireEvent.click(screen.getByRole("button", { name: "Consultar" }));
    expect(await screen.findByText(/No encontramos ningún envío/)).toBeInTheDocument();
  });
});

describe("Decisiones que ofrece el panel", () => {
  const report: ReportCase = {
    kind: "report",
    status: "pending",
    road_closure_id: null,
    published_at: null,
  };

  it("nunca ofrece publicar sin aprobar antes", () => {
    expect(availableActions(["admin"], report)).not.toContain("publish");
    expect(availableActions(["admin"], { ...report, status: "verified" })).toContain("publish");
  });

  it("verificación comprueba, pero no publica, rechaza ni archiva", () => {
    expect(availableActions(["verifier"], report)).toEqual([
      "approve",
      "request_review",
      "request_info",
    ]);
    expect(availableActions(["verifier"], { ...report, status: "verified" })).toEqual([]);
  });

  it("edición solo decide sobre ideas y avisos; análisis, sobre nada", () => {
    expect(availableActions(["editor"], report)).toEqual([]);
    expect(availableActions(["editor"], { ...report, kind: "idea" })).toContain("approve");
    expect(availableActions(["editor"], { ...report, kind: "idea" })).not.toContain("closure");
    expect(availableActions(["analyst"], { ...report, kind: "idea" })).toEqual([]);
  });

  it("una corrección no se publica y lo cerrado solo se archiva", () => {
    const verified = { ...report, status: "verified" } as const;
    expect(availableActions(["admin"], { ...verified, kind: "correction" })).not.toContain(
      "publish",
    );
    expect(availableActions(["admin"], { ...report, status: "rejected" })).toEqual(["expire"]);
    expect(availableActions(["admin"], { ...report, status: "archived" })).toEqual([]);
  });

  it("con un cierre publicado, el caso se resuelve desde el cierre", () => {
    expect(
      availableActions(["moderator"], { ...report, status: "published", road_closure_id: TOKEN }),
    ).toEqual(["assign", "set_priority"]);
  });
});
