import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError, fetchCatalogs, getApiConfig, submitCitizenReport } from "@/lib/nexociudad-api";

const config = { url: "https://proyecto.example.test", publishableKey: "clave-publica" };
const report = {
  clientToken: "11111111-1111-4111-8111-111111111111",
  categorySlug: "transito",
  districtSlug: "huanuco",
  streetReference: "Jr. Prueba 123",
  description: "Calle cerrada por una obra",
  privacyAccepted: true,
};

function mockResponse(body: unknown, status = 200) {
  const fetchMock = vi.fn<typeof fetch>(async () => Response.json(body, { status }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe("Conexión con la base de datos", () => {
  it("no hay configuración si falta alguna variable", () => {
    expect(getApiConfig({ VITE_SUPABASE_URL: config.url })).toBeUndefined();
    expect(
      getApiConfig({
        VITE_SUPABASE_URL: `${config.url}/`,
        VITE_SUPABASE_PUBLISHABLE_KEY: config.publishableKey,
      }),
    ).toEqual(config);
  });

  it("sin configuración usa los catálogos de ejemplo y lo declara", async () => {
    const catalogs = await fetchCatalogs(undefined);
    expect(catalogs.origin).toBe("demo");
    expect(catalogs.districts.map((district) => district.slug)).toEqual([
      "huanuco",
      "amarilis",
      "pillco-marca",
    ]);
    expect(catalogs.categories).toHaveLength(16);
  });

  it("con configuración, un fallo no se tapa con datos de ejemplo", async () => {
    mockResponse({ message: "detalle interno", code: "XX000" }, 500);
    const error = await fetchCatalogs(config).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).message).not.toContain("detalle interno");
  });

  it("sin configuración no finge que un reporte se envió", () => {
    expect(() => submitCitizenReport(report, undefined)).toThrow(ApiError);
  });

  it("envía el reporte y devuelve su identificador", async () => {
    const id = "93fec0a0-6898-4c61-9069-fd3c0a55a6fb";
    const fetchMock = mockResponse(id);
    await expect(submitCitizenReport(report, config)).resolves.toBe(id);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe(`${config.url}/rest/v1/rpc/submit_citizen_report`);
    expect(JSON.parse(String(init?.body))).toMatchObject({
      p_client_token: report.clientToken,
      p_latitude: null,
    });
  });

  it("muestra el aviso de límite que envía la base", async () => {
    mockResponse({ message: "Has enviado varios reportes seguidos.", code: "PT429" }, 429);
    await expect(submitCitizenReport(report, config)).rejects.toMatchObject({
      status: 429,
      message: "Has enviado varios reportes seguidos.",
    });
  });
});
