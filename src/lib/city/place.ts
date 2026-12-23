// Lugares: salud, instituciones, comercios, terminales, colegios y turismo.
import { z } from "zod";

import { formatDay, formatMoment } from "@/lib/calendar";
import type {
  BusinessInfo,
  CityItem,
  FacilityInfo,
  InstitutionInfo,
  Promotion,
  SchoolInfo,
  TerminalInfo,
  TourismInfo,
} from "@/lib/city-item";
import { businessTypes, promotionLabels, verifiedViaNames } from "@/lib/commerce";
import { EDUCATION, schoolKinds } from "@/lib/education";
import { toLimaDay } from "@/lib/lima-time";
import { terminalKinds, TRAFFIC } from "@/lib/traffic";
import {
  facilityNames,
  institutionNames,
  otherPlace,
  placeTypes,
  verificationLabels,
} from "./labels";
import {
  common,
  coordinates,
  facts,
  phoneHref,
  pointFacts,
  toPhotos,
  toPoint,
  toSource,
  toVideos,
} from "./rows";

const SUMMARY_LENGTH = 200;

const optionalText = z.string().nullish().default(null);
const media = z.object({
  kind: z.enum(["image", "video"]),
  url: z.string().url(),
  youtube_id: z.string().nullable(),
  title: z.string(),
  alt_text: z.string().nullable(),
  author: z.string().nullable(),
  license: z.string().nullable(),
  license_url: z.string().nullable(),
  source_url: z.string().nullable(),
  is_official: z.boolean(),
});
const tourismFields = {
  topics: z.array(z.string()).default([]),
  locality: optionalText,
  how_to_get_there: optionalText,
  safety_notes: optionalText,
  visit_duration: optionalText,
  difficulty: optionalText,
  best_season: optionalText,
  opening_hours: optionalText,
  fees: optionalText,
  practical_source_url: optionalText,
  practical_checked_on: optionalText,
  official_url: optionalText,
  location_verified_on: optionalText,
  verified_on: optionalText,
  featured_position: z.number().nullish().default(null),
  media: z.array(media).default([]),
  references: z
    .array(
      z.object({
        title: z.string(),
        url: z.string().url(),
        is_official: z.boolean(),
        checked_on: z.string(),
      }),
    )
    .default([]),
};
const placeDistrict = z
  .object({
    name: z.string(),
    slug: z.string().optional(),
    province: z.object({ slug: z.string(), name: z.string() }).nullish(),
  })
  .nullable();
type TourismRow = z.output<z.ZodObject<typeof tourismFields>>;

function toTourism(row: TourismRow, district: z.output<typeof placeDistrict>): TourismInfo {
  const photos = toPhotos(row.media);
  const videos = toVideos(row.media);
  return {
    province: district?.province ?? null,
    districtSlug: district?.slug ?? null,
    locality: row.locality,
    topics: row.topics,
    image: photos[0] ?? null,
    featured: row.featured_position,
    verifiedOn: row.verified_on,
    officialUrl: row.official_url,
    howToGetThere: row.how_to_get_there,
    safety: row.safety_notes,
    practical: {
      facts: [
        { label: "Horario", value: row.opening_hours },
        { label: "Tarifa", value: row.fees },
        { label: "Tiempo de visita", value: row.visit_duration },
        { label: "Dificultad", value: row.difficulty },
        { label: "Mejor temporada", value: row.best_season },
      ],
      sourceUrl: row.practical_source_url,
      checkedOn: row.practical_checked_on,
    },
    photos,
    videos,
    sources: row.references.map((item) => ({
      title: item.title,
      url: item.url,
      official: item.is_official,
      checkedOn: item.checked_on,
    })),
  };
}

const promotion = z
  .object({
    tier: z.enum(["featured", "campaign"]),
    label: z.string(),
    offer: z.string().nullable(),
    details: z.string().nullable(),
    starts_on: z.string(),
    ends_on: z.string(),
    on_home: z.boolean(),
    position: z.number().nullable(),
  })
  .transform((row): Promotion => ({
    tier: row.tier,
    label: promotionLabels[row.label] ?? "Anuncio patrocinado",
    offer: row.offer,
    details: row.details,
    startsOn: row.starts_on,
    endsOn: row.ends_on,
    onHome: row.on_home,
    position: row.position,
  }));

export const place = z
  .object({
    ...common,
    ...tourismFields,
    district: placeDistrict,
    summary: z.string().nullish(),
    name: z.string(),
    description: z.string(),
    place_type: z.string(),
    address: z.string().nullable(),
    ...coordinates,
    published_at: z.string(),
    facility_type: optionalText,
    facility_category: optionalText,
    operator: optionalText,
    phone: optionalText,
    services: z.array(z.string()).default([]),
    institution_type: optionalText,
    email: optionalText,
    business_type: optionalText,
    business_mode: optionalText,
    whatsapp: optionalText,
    social_url: optionalText,
    verified_via: optionalText,
    transport_kind: optionalText,
    education_kind: optionalText,
    promotions: z.array(promotion).default([]),
  })
  .transform((row): CityItem => {
    const isHealth = row.place_type === "health";
    const isInstitution = row.place_type === "institution";
    const isBusiness = row.place_type === "commerce";
    const type = isHealth
      ? { label: facilityNames[row.facility_type ?? ""] ?? "Salud", category: "salud" }
      : isInstitution
        ? {
            label: institutionNames[row.institution_type ?? ""] ?? "Institución",
            category: "tramites",
          }
        : isBusiness
          ? { label: businessTypes[row.business_type ?? ""] ?? "Comercio", category: "comercio" }
          : row.place_type === "transport"
            ? { label: terminalKinds[row.transport_kind ?? ""] ?? "Transporte", category: TRAFFIC }
            : row.education_kind
              ? { label: schoolKinds[row.education_kind] ?? "Educación", category: EDUCATION }
              : (placeTypes[row.place_type] ?? otherPlace);
    const school: SchoolInfo | undefined = row.education_kind
      ? {
          kind: row.education_kind,
          address: row.address,
          hours: row.opening_hours,
          phone: row.phone,
          phoneHref: phoneHref(row.phone),
          officialUrl: row.official_url,
          verifiedOn: row.verified_on,
          image: toPhotos(row.media)[0] ?? null,
        }
      : undefined;
    const terminal: TerminalInfo | undefined =
      row.place_type === "transport"
        ? {
            kind: row.transport_kind ?? "punto",
            operator: row.operator,
            address: row.address,
            hours: row.opening_hours,
            phone: row.phone,
            phoneHref: phoneHref(row.phone),
            verifiedOn: row.verified_on,
          }
        : undefined;
    const business: BusinessInfo | undefined = isBusiness
      ? {
          type: row.business_type ?? "",
          mode: row.business_mode ?? "local",
          districtSlug: row.district?.slug ?? null,
          address: row.address,
          hours: row.opening_hours,
          phone: row.phone,
          phoneHref: phoneHref(row.phone),
          whatsapp: row.whatsapp,
          socialUrl: row.social_url,
          website: row.official_url,
          verifiedOn: row.verified_on,
          image: toPhotos(row.media)[0] ?? null,
          promotions: row.promotions,
        }
      : undefined;
    const institution: InstitutionInfo | undefined = isInstitution
      ? {
          type: row.institution_type ?? "otro",
          responsible: row.operator,
          districtSlug: row.district?.slug ?? null,
          address: row.address,
          hours: row.opening_hours,
          phone: row.phone,
          phoneHref: phoneHref(row.phone),
          email: row.email,
          officialUrl: row.official_url,
          services: row.services,
          verifiedOn: row.verified_on,
          featured: row.featured_position,
          image: toPhotos(row.media)[0] ?? null,
        }
      : undefined;
    const facility: FacilityInfo | undefined = isHealth
      ? {
          type: row.facility_type ?? "",
          category: row.facility_category,
          operator: row.operator,
          province: row.district?.province?.name ?? null,
          districtSlug: row.district?.slug ?? null,
          address: row.address,
          phone: row.phone,
          phoneHref: phoneHref(row.phone),
          officialUrl: row.official_url,
          hours: row.opening_hours,
          services: row.services,
          verifiedOn: row.verified_on,
          image: toPhotos(row.media)[0] ?? null,
        }
      : undefined;
    const tourism = row.topics.length > 0 ? toTourism(row, row.district) : undefined;
    // Un punto turístico, de salud, de una institución o de un comercio sin comprobar no llega al mapa.
    const point =
      (tourism || facility || institution || business || terminal || school) &&
      !row.location_verified_on
        ? null
        : toPoint(row);
    const text = row.description.trim();
    const long = text.length > SUMMARY_LENGTH;
    const short = long
      ? `${text.slice(0, SUMMARY_LENGTH).replace(/\s+\S*$/, "")}…`
      : text || row.address || type.label;
    return {
      type: "place",
      ref: row.slug,
      category: type.category,
      title: row.name,
      summary: row.summary ?? short,
      district: row.district?.name ?? null,
      kind: type.label,
      // Una ficha turística solo se aprueba con fecha de verificación.
      tag: verificationLabels[
        (tourism?.verifiedOn || business?.verifiedOn) && row.verification === "unverified"
          ? "verified"
          : row.verification
      ],
      source: business
        ? { name: verifiedViaNames[row.verified_via ?? ""] ?? "NexoCiudad", url: row.source_url }
        : toSource(row),
      date: row.published_at,
      dateLabel: formatDay(toLimaDay(row.published_at)),
      updated: formatMoment(row.updated_at),
      until: null,
      status: row.address ?? type.label,
      days: null,
      facts: [
        ...facts(
          [
            "Provincia",
            tourism?.province?.name ??
              facility?.province ??
              (institution && row.district?.province?.name),
          ],
          ["Centro poblado", row.locality],
          // La ficha de una institución o un comercio ya trae su dirección y su mapa.
          ["Dirección", institution || business || terminal || school ? null : row.address],
        ),
        ...(institution || business || terminal || school ? [] : pointFacts(point)),
      ],
      point,
      body: long || row.summary ? text : "",
      ...(tourism && { tourism }),
      ...(facility && { facility }),
      ...(institution && { institution }),
      ...(business && { business }),
      ...(terminal && { terminal }),
      ...(school && { school }),
    };
  });
