// Directorio de comercios: categorías, filtros y espacios patrocinados.
//
// Lo pagado va siempre aparte y con su etiqueta. La lista general es alfabética: pagar no la altera.
import { z } from "zod";

import type { BusinessInfo, CityItem } from "@/lib/city-content";
import { getApiConfig, request, requireConfig } from "@/lib/nexociudad-api";
import { normalizeText } from "@/lib/nexociudad-data";

export const businessTypes: Record<string, string> = {
  restaurantes: "Restaurantes",
  gastronomia: "Gastronomía",
  mercados: "Mercados",
  tiendas: "Tiendas",
  "productos-locales": "Productos locales",
  hospedajes: "Hospedajes",
  turismo: "Turismo",
  entretenimiento: "Entretenimiento",
  "salud-privada": "Salud privada",
  "servicios-profesionales": "Servicios profesionales",
  talleres: "Talleres",
  transporte: "Transporte",
};

export const businessModes: Record<string, string> = {
  local: "Con local",
  domicilio: "A domicilio",
  online: "En línea",
};

/** Cómo se comprobó que el negocio existe. Es la fuente que ve el público. */
export const verifiedViaNames: Record<string, string> = {
  visita: "Visita del equipo de NexoCiudad",
  llamada: "Llamada del equipo de NexoCiudad",
  web: "Página web del negocio",
  redes: "Red social del negocio",
  documento: "Documento del negocio",
};

export const promotionLabels: Record<string, string> = {
  anuncio: "Anuncio patrocinado",
  promocionado: "Contenido promocionado",
  aliado: "Aliado de NexoCiudad",
};

export type Promotion = {
  tier: "featured" | "campaign";
  /** Texto visible: nunca falta. */
  label: string;
  offer: string | null;
  details: string | null;
  startsOn: string;
  endsOn: string;
  onHome: boolean;
  position: number | null;
};

export type Business = CityItem & { business: BusinessInfo };
export type Sponsored = { item: Business; promotion: Promotion };
const isBusiness = (item: CityItem): item is Business => item.business !== undefined;

/** Hoy en Perú, como «2026-12-22». */
export const limaToday = (now = Date.now()) =>
  new Date(now - 5 * 3_600_000).toISOString().slice(0, 10);

/** La promoción vigente. La base ya oculta las vencidas; esto cubre una página que sigue abierta. */
export function activePromotion(business: BusinessInfo, today = limaToday()): Promotion | null {
  return (
    business.promotions
      .filter(({ startsOn, endsOn }) => startsOn <= today && today <= endsOn)
      .sort(
        (a, b) =>
          Number(b.tier === "campaign") - Number(a.tier === "campaign") ||
          a.endsOn.localeCompare(b.endsOn),
      )[0] ?? null
  );
}

/** Orden alfabético, sin excepciones. */
export const businesses = (items: CityItem[]) =>
  items.filter(isBusiness).sort((a, b) => a.title.localeCompare(b.title, "es"));

export function sponsored(items: Business[], today = limaToday()): Sponsored[] {
  return items
    .flatMap((item) => {
      const promotion = activePromotion(item.business, today);
      return promotion ? [{ item, promotion }] : [];
    })
    .sort((a, b) => (a.promotion.position ?? 100) - (b.promotion.position ?? 100));
}

export const MAX_ALLIES = 4;

/** Aliados del inicio. Si hay más de los que caben, cada día empieza por el siguiente. */
export function homeAllies(items: CityItem[], today = limaToday()): Sponsored[] {
  const all = sponsored(businesses(items), today).filter(({ promotion }) => promotion.onHome);
  if (all.length <= MAX_ALLIES) return all;
  const start = Math.floor(Date.parse(today) / 86_400_000) % all.length;
  return [...all.slice(start), ...all.slice(0, start)].slice(0, MAX_ALLIES);
}

const slug = z
  .string()
  .regex(/^[a-z0-9-]{1,80}$/)
  .optional()
  .catch(undefined);
/** «tema» y «distrito» ya existen en la dirección; el tipo de negocio es propio de Comercio. */
export const businessSearchSchema = z.object({ negocio: slug });
export type BusinessFilters = {
  tema?: string | undefined;
  distrito?: string | undefined;
  negocio?: string | undefined;
};

export function filterBusinesses(
  items: Business[],
  { tema, distrito, negocio }: BusinessFilters,
  query: string,
) {
  const words = normalizeText(query).split(/\s+/);
  return items.filter(({ title, summary, district, kind, business }) => {
    const text = normalizeText([title, summary, district, kind, business.address ?? ""].join(" "));
    return (
      (!tema || business.type === tema) &&
      (!distrito || business.districtSlug === distrito) &&
      (!negocio || business.mode === negocio) &&
      words.every((word) => text.includes(word))
    );
  });
}

/** Un celular peruano escrito sin prefijo también abre el chat. */
export function whatsappUrl(number: string) {
  const digits = number.replace(/\D/g, "");
  return `https://wa.me/${digits.length === 9 ? `51${digits}` : digits}`;
}

const networks: Record<string, string> = {
  "facebook.com": "Facebook",
  "instagram.com": "Instagram",
  "tiktok.com": "TikTok",
};
export function socialName(url: string) {
  const host = new URL(url).hostname.replace(/^(www|m)\./, "");
  return networks[host] ?? host;
}

/** «facebook.com/negocio» → «https://facebook.com/negocio». */
export const toLink = (text: string) =>
  text && !/^https?:\/\//i.test(text) ? `https://${text}` : text.replace(/^http:/i, "https:");

export type BusinessRequest = {
  clientToken: string;
  name: string;
  type: string;
  districtSlug: string;
  address: string;
  phone: string;
  whatsapp: string;
  hours: string;
  social: string;
  description: string;
  contact: { name: string; phone: string };
  publishConsent: boolean;
  privacyAccepted: boolean;
};

/** Pide el registro de un negocio. Queda en revisión: nunca se publica solo. */
export function submitBusiness(input: BusinessRequest, config = getApiConfig()): Promise<string> {
  return request(requireConfig(config), "rpc/submit_business", z.string().uuid(), {
    p_client_token: input.clientToken,
    p_name: input.name,
    p_business_type: input.type,
    p_district_slug: input.districtSlug,
    p_address: input.address,
    p_phone: input.phone,
    p_whatsapp: input.whatsapp || null,
    p_opening_hours: input.hours,
    p_social_url: input.social || null,
    p_description: input.description,
    p_contact_name: input.contact.name,
    p_contact_phone: input.contact.phone,
    p_publish_consent: input.publishConsent,
    p_privacy_accepted: input.privacyAccepted,
  });
}
