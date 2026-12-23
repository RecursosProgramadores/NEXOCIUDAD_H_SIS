// Acceso a la base de datos de NexoCiudad. Los componentes no deben llamar a la API directamente.
//
// Usa la API REST de Supabase con la clave pública: los permisos los decide la base de datos.
// Nunca pongas aquí una clave service_role. Las dos variables las define la integración de
// Supabase en Lovable.
import { z } from "zod";

import {
  categories as demoCategories,
  districts as demoDistricts,
  type CityCategory,
} from "@/lib/nexociudad-data";

export type ApiConfig = { url: string; publishableKey: string };

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function getApiConfig(
  env: Record<string, unknown> = import.meta.env,
): ApiConfig | undefined {
  const url = env["VITE_SUPABASE_URL"];
  const publishableKey = env["VITE_SUPABASE_PUBLISHABLE_KEY"];
  if (typeof url !== "string" || typeof publishableKey !== "string") return undefined;
  if (!url || !publishableKey) return undefined;
  return { url: url.replace(/\/+$/, ""), publishableKey };
}

const errorBody = z.object({ message: z.string(), code: z.string().optional() });
// Estos códigos traen un mensaje escrito para la persona; el resto son detalles internos.
const readableCodes = new Set(["22023", "PT429"]);

export async function request<T>(
  config: ApiConfig,
  path: string,
  schema: z.ZodType<T, z.ZodTypeDef, unknown>,
  body?: object,
): Promise<T> {
  const response = await fetch(`${config.url}/rest/v1/${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      apikey: config.publishableKey,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(10_000),
  });
  const payload: unknown = await response.json().catch(() => undefined);
  if (!response.ok) {
    const parsed = errorBody.safeParse(payload);
    const readable = parsed.success && readableCodes.has(parsed.data.code ?? "");
    throw new ApiError(
      readable ? parsed.data.message : "No pudimos conectar con NexoCiudad. Inténtalo de nuevo.",
      response.status,
    );
  }
  return schema.parse(payload);
}

const districtRow = z.object({ slug: z.string(), name: z.string() });
const categoryRow = z
  .object({
    slug: z.string(),
    title: z.string(),
    short_title: z.string(),
    description: z.string(),
    group_name: z.string(),
    icon: z.string(),
    accepts_reports: z.boolean(),
  })
  .transform((row) => ({
    slug: row.slug,
    title: row.title,
    shortTitle: row.short_title,
    description: row.description,
    group: row.group_name,
    icon: row.icon,
    acceptsReports: row.accepts_reports,
  }));

export type Catalogs = {
  /** "demo" significa que no hay base configurada y se usan los datos locales de ejemplo. */
  origin: "supabase" | "demo";
  districts: { slug: string; name: string }[];
  categories: (CityCategory & { acceptsReports: boolean })[];
};

const demoReportCategories = new Set([
  "transito",
  "obras",
  "agua",
  "electricidad",
  "comunidad",
  "seguridad",
]);
const demoDistrictSlugs = {
  Huánuco: "huanuco",
  Amarilis: "amarilis",
  "Pillco Marca": "pillco-marca",
};

/** La lista incluida en la app. Coincide con la semilla de la base. */
export function localCatalogs(): Catalogs {
  return {
    origin: "demo",
    districts: demoDistricts.map((name) => ({ slug: demoDistrictSlugs[name], name })),
    categories: demoCategories.map((category) => ({
      ...category,
      acceptsReports: demoReportCategories.has(category.slug),
    })),
  };
}

/**
 * Distritos y categorías. Sin configuración devuelve los de ejemplo, marcados como "demo".
 * Con configuración, un fallo se propaga: nunca se sustituye en silencio por datos de ejemplo.
 */
export async function fetchCatalogs(config = getApiConfig()): Promise<Catalogs> {
  if (!config) return localCatalogs();
  const [districts, categories] = await Promise.all([
    request(
      config,
      "districts?select=slug,name&is_active=eq.true&order=position",
      z.array(districtRow),
    ),
    request(
      config,
      "categories?select=slug,title,short_title,description,group_name,icon,accepts_reports&order=position",
      z.array(categoryRow),
    ),
  ]);
  return { origin: "supabase", districts, categories };
}

export function requireConfig(config: ApiConfig | undefined): ApiConfig {
  if (!config) throw new ApiError("La base de datos no está configurada.", 0);
  return config;
}

export type CitizenReportInput = {
  /** Créalo una vez por formulario y reutilízalo al reintentar: evita reportes duplicados. */
  clientToken: string;
  categorySlug: string;
  districtSlug: string;
  streetReference: string;
  description: string;
  privacyAccepted: boolean;
  location?: { latitude: number; longitude: number };
  occurredAt?: Date;
  contact?: { name?: string; email?: string; phone?: string };
};

/**
 * Fecha y hora del formulario, en hora de Perú. Sin fecha, la hora es de hoy; sin hora, se toma
 * el mediodía. Nunca devuelve un momento futuro del mismo día, que la base rechazaría.
 */
export function toOccurredAt(date: string, time: string, now = new Date()): Date | undefined {
  if (!date && !time) return undefined;
  const today = new Date(now.getTime() - 5 * 3_600_000).toISOString().slice(0, 10);
  const day = date || today;
  const moment = new Date(`${day}T${time || "12:00"}:00-05:00`);
  return day === today && moment > now ? now : moment;
}

/**
 * Envía un reporte sin cuenta y devuelve su identificador. Llámala desde el navegador, no desde
 * el servidor: el límite contra spam cuenta los envíos por conexión.
 */
export function submitCitizenReport(
  input: CitizenReportInput,
  config = getApiConfig(),
): Promise<string> {
  return request(requireConfig(config), "rpc/submit_citizen_report", z.string().uuid(), {
    p_client_token: input.clientToken,
    p_category_slug: input.categorySlug,
    p_district_slug: input.districtSlug,
    p_street_reference: input.streetReference,
    p_description: input.description,
    p_privacy_accepted: input.privacyAccepted,
    p_latitude: input.location?.latitude ?? null,
    p_longitude: input.location?.longitude ?? null,
    p_occurred_at: input.occurredAt?.toISOString() ?? null,
    p_contact_name: input.contact?.name ?? null,
    p_contact_email: input.contact?.email ?? null,
    p_contact_phone: input.contact?.phone ?? null,
  });
}
