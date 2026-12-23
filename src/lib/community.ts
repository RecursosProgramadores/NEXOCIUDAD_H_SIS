// Participación ciudadana: tipos, estados, envío y seguimiento.
//
// Lo publicado llega con el resto del contenido (`city-content.ts`). Aquí nunca se lee la
// descripción original, el contacto ni el punto que envió la persona.
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import type { CityItem } from "@/lib/city-content";
import { getApiConfig, request, requireConfig, toOccurredAt } from "@/lib/nexociudad-api";

export const PENDING_LOCATION = "Ubicación pendiente de verificación";

/** Un reporte de seguridad nunca lleva punto exacto: no es algo que falte. */
export const locationNote = (item: CityItem) =>
  item.category === "seguridad" ? "Zona general, sin punto exacto" : PENDING_LOCATION;

export const participationKinds = ["report", "idea", "notice", "correction"] as const;
export type ParticipationKind = (typeof participationKinds)[number];

/** Nombre de cada tipo y valor que lleva en la dirección de la página. */
export const kindInfo: Record<ParticipationKind, { name: string; plural: string; param: string }> =
  {
    report: { name: "Reporte ciudadano", plural: "Reportes", param: "reporte" },
    idea: { name: "Idea o propuesta", plural: "Ideas", param: "idea" },
    notice: { name: "Aviso comunitario", plural: "Avisos", param: "aviso" },
    correction: { name: "Corrección de contenido", plural: "Correcciones", param: "correccion" },
  };

/** Las correcciones se atienden, pero no se publican. */
export const publicKinds = ["report", "idea", "notice"] as const;
export type PublicKind = (typeof publicKinds)[number];

/** Estados que ve cualquier persona. */
export const publicStatuses = {
  published: { name: "Publicado", param: "publicado" },
  in_progress: { name: "En atención", param: "en-atencion" },
  resolved: { name: "Resuelto", param: "resuelto" },
} as const;
export type PublicStatus = keyof typeof publicStatuses;

export const publicStatusParam = (value: string) =>
  Object.values(publicStatuses).find(({ param }) => param === value)?.param;

/** Lo que una participación añade a un elemento público. */
export type CommunityInfo = {
  kind: PublicKind;
  topic: string;
  topicSlug?: string | null;
  status: PublicStatus;
  place: string | null;
  response: string | null;
  /** Fecha de la actividad, ya escrita. Solo avisos. */
  eventLabel: string | null;
};
export type CommunityItem = CityItem & { community: CommunityInfo };

export const isCommunity = (item: CityItem): item is CommunityItem => item.community !== undefined;

const params = <T extends string>(values: T[]) =>
  z
    .enum(values as [T, ...T[]])
    .optional()
    .catch(undefined);

/** Filtros de la página, con nombres que no chocan con los de Turismo y Empleos. */
export const communitySearchSchema = z.object({
  participacion: params(publicKinds.map((kind) => kindInfo[kind].param)),
  estado: params(Object.values(publicStatuses).map(({ param }) => param)),
  distrito: z
    .string()
    .regex(/^[a-z0-9-]{1,80}$/)
    .optional()
    .catch(undefined),
});
export type CommunityFilters = z.output<typeof communitySearchSchema>;

export function filterCommunity(
  items: CityItem[],
  filters: CommunityFilters,
  districts: { slug: string; name: string }[] = [],
  now = Date.now(),
): CommunityItem[] {
  const district = districts.find(({ slug }) => slug === filters.distrito)?.name;
  return items
    .filter(isCommunity)
    .filter(
      (item) =>
        (item.until === null || Date.parse(item.until) > now) &&
        (!filters.participacion || kindInfo[item.community.kind].param === filters.participacion) &&
        (!filters.estado || publicStatuses[item.community.status].param === filters.estado) &&
        (!filters.distrito || item.district === district),
    );
}

/** Dirección de `/reportar` con el tipo elegido y, en las correcciones, la página a corregir. */
export const reportSearchSchema = z.object({
  tipo: params(participationKinds.map((kind) => kindInfo[kind].param)),
  /** Categoría ya elegida. */
  tema: z
    .string()
    .regex(/^[a-z0-9-]{2,60}$/)
    .optional()
    .catch(undefined),
  contenido: z
    .string()
    .regex(/^\/[a-z0-9/-]{1,200}$/)
    .optional()
    .catch(undefined),
  /** Qué contenido se corrige, para no volver a escribirlo. */
  referencia: z.string().trim().min(3).max(160).optional().catch(undefined),
  /** Solo ofrece los motivos de ese directorio. */
  ambito: z.enum(["tramites", "comercio"]).optional().catch(undefined),
  /** Distrito ya elegido: el de la ficha que se corrige. */
  distrito: z
    .string()
    .regex(/^[a-z0-9-]{2,60}$/)
    .optional()
    .catch(undefined),
});
export type ReportSearch = z.output<typeof reportSearchSchema>;

export const kindFromParam = (param: string | undefined): ParticipationKind =>
  participationKinds.find((kind) => kindInfo[kind].param === param) ?? "report";

const shared = [
  "correccion-direccion",
  "correccion-telefono",
  "correccion-horario",
  "correccion-enlace",
  "correccion-ubicacion",
  "correccion-dato",
];
/** Motivos de corrección que tienen sentido en cada directorio. */
export const directoryTopics: Record<"tramites" | "comercio", ReadonlySet<string>> = {
  tramites: new Set([...shared, "correccion-institucion"]),
  comercio: new Set([...shared, "correccion-negocio"]),
};

const regionRow = z.object({
  slug: z.string(),
  name: z.string(),
  province: z.object({ name: z.string() }).nullish(),
});

/**
 * Todos los distritos de la región, por provincia. Solo para las correcciones: el contenido llega
 * a toda la región, pero los reportes, ideas y avisos se atienden en los distritos activos.
 */
export const regionDistrictsQuery = queryOptions({
  queryKey: ["region-districts"],
  queryFn: async () => {
    const rows = await request(
      requireConfig(getApiConfig()),
      "districts?select=slug,name,province:provinces(name)&order=name",
      z.array(regionRow),
    );
    const provinces = new Map<string, { slug: string; name: string }[]>();
    for (const { slug, name, province } of rows) {
      const key = province?.name ?? "Huánuco";
      provinces.set(key, [...(provinces.get(key) ?? []), { slug, name }]);
    }
    return [...provinces]
      .map(([name, districts]) => ({ name, districts }))
      .sort((a, b) => a.name.localeCompare(b.name, "es"));
  },
  staleTime: 10 * 60_000,
});

const topicRow = z.object({
  slug: z.string(),
  kind: z.enum(participationKinds),
  label: z.string(),
});

export const topicsQuery = queryOptions({
  queryKey: ["report-topics"],
  queryFn: () =>
    request(
      requireConfig(getApiConfig()),
      "report_topics?select=slug,kind,label&is_active=eq.true&order=position",
      z.array(topicRow),
    ),
  staleTime: 10 * 60_000,
});

export type ParticipationInput = {
  /** Créalo una vez por formulario y reutilízalo al reintentar. También da acceso al seguimiento. */
  clientToken: string;
  kind: ParticipationKind;
  topic: string;
  districtSlug: string;
  reference: string;
  description: string;
  privacyAccepted: boolean;
  location?: { latitude: number; longitude: number };
  occurredAt?: Date;
  contact?: { name?: string; email?: string; phone?: string };
  contentUrl?: string;
};

/** Un aviso anuncia algo por ocurrir; el resto cuenta algo que ya pasó. */
export function toMoment(kind: ParticipationKind, date: string, time: string, now = new Date()) {
  if (kind !== "notice") return toOccurredAt(date, time, now);
  return date ? new Date(`${date}T${time || "12:00"}:00-05:00`) : undefined;
}

/**
 * Envía una participación sin cuenta. Llámala desde el navegador, no desde el servidor: el
 * límite contra spam cuenta los envíos por conexión.
 */
export function submitParticipation(
  input: ParticipationInput,
  config = getApiConfig(),
): Promise<string> {
  return request(requireConfig(config), "rpc/submit_participation", z.string().uuid(), {
    p_client_token: input.clientToken,
    p_kind: input.kind,
    p_topic: input.topic,
    p_district_slug: input.districtSlug,
    p_reference: input.reference,
    p_description: input.description,
    p_privacy_accepted: input.privacyAccepted,
    p_latitude: input.location?.latitude ?? null,
    p_longitude: input.location?.longitude ?? null,
    p_occurred_at: input.occurredAt?.toISOString() ?? null,
    p_contact_name: input.contact?.name ?? null,
    p_contact_email: input.contact?.email ?? null,
    p_contact_phone: input.contact?.phone ?? null,
    p_content_url: input.contentUrl || null,
  });
}

/** Cada estado, dicho para quien envió, y si cierra el caso. */
export const followUpStatuses = {
  pending: { name: "Recibido", text: "Está en la bandeja del equipo. Todavía no lo hemos leído." },
  in_review: { name: "En revisión", text: "Una persona del equipo lo está comprobando." },
  verified: { name: "Aprobado", text: "Lo comprobamos. Aún no es público." },
  referred: {
    name: "Derivado",
    text: "Lo derivamos a la autoridad que corresponde. NexoCiudad no controla su respuesta.",
  },
  published: { name: "Publicado", text: "Hay un resumen público, sin tus datos." },
  in_progress: { name: "En atención", text: "Se está haciendo seguimiento." },
  resolved: { name: "Resuelto", text: "El caso se cerró como resuelto." },
  rejected: { name: "No aprobado", text: "No pudimos aprobarlo. No se publicó nada." },
  duplicate: { name: "Ya estaba registrado", text: "Seguimos el caso con un envío anterior." },
  archived: { name: "Archivado", text: "El caso se cerró y ya no está en seguimiento." },
} as const;
export type FollowUpStatus = keyof typeof followUpStatuses;

/** El camino normal. Lo que se rechaza, se une a otro o se archiva sale de él. */
export const followUpPath = [
  "pending",
  "in_review",
  "verified",
  "published",
  "in_progress",
  "resolved",
] as const satisfies readonly FollowUpStatus[];

const followUp = z.object({
  kind: z.enum(participationKinds),
  topic: z.string(),
  status: z.enum(Object.keys(followUpStatuses) as [FollowUpStatus, ...FollowUpStatus[]]),
  created_at: z.string(),
  awaiting_info: z.boolean(),
  messages: z.array(z.object({ from_team: z.boolean(), body: z.string(), at: z.string() })),
  response: z.string().nullable(),
  public_slug: z.string().nullable(),
});
export type FollowUp = z.output<typeof followUp>;

/** Código del enlace o pegado a mano, con o sin la dirección delante. */
export function readToken(text: string): string | undefined {
  return /[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/i.exec(text)?.[0].toLowerCase();
}

export const followUpQuery = (token: string | undefined) =>
  queryOptions({
    queryKey: ["follow-up", token],
    queryFn: () =>
      request(requireConfig(getApiConfig()), "rpc/get_participation", followUp.nullable(), {
        p_token: token,
      }),
    enabled: token !== undefined,
    retry: false,
    gcTime: 0,
  });

export function answerParticipation(token: string, body: string): Promise<boolean> {
  return request(requireConfig(getApiConfig()), "rpc/answer_participation", z.boolean(), {
    p_token: token,
    p_body: body,
  });
}

export type CulturalActivityInput = {
  clientToken: string;
  districtSlug: string;
  groupName: string;
  organizer: string;
  startsAt: Date;
  startPoint: string;
  description: string;
  publishConsent: boolean;
  privacyAccepted: boolean;
  route?: string;
  endPoint?: string;
  sourceUrl?: string;
  videoUrl?: string;
  contact: { name?: string; email?: string; phone?: string };
};

/** Registra una cuadrilla o actividad cultural. Queda en revisión: nunca se publica sola. */
export function submitCulturalActivity(
  input: CulturalActivityInput,
  config = getApiConfig(),
): Promise<string> {
  return request(requireConfig(config), "rpc/submit_cultural_activity", z.string().uuid(), {
    p_client_token: input.clientToken,
    p_district_slug: input.districtSlug,
    p_group_name: input.groupName,
    p_organizer: input.organizer,
    p_starts_at: input.startsAt.toISOString(),
    p_start_point: input.startPoint,
    p_description: input.description,
    p_publish_consent: input.publishConsent,
    p_privacy_accepted: input.privacyAccepted,
    p_route: input.route || null,
    p_end_point: input.endPoint || null,
    p_source_url: input.sourceUrl || null,
    p_video_url: input.videoUrl || null,
    p_contact_name: input.contact.name || null,
    p_contact_email: input.contact.email || null,
    p_contact_phone: input.contact.phone || null,
  });
}
