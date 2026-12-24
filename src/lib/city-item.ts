// Qué es un contenido de la ciudad: solo tipos, sin nada que se ejecute. Lo comparten la consulta
// (`city-content.ts`) y cada módulo, que así no tienen que importarse entre sí.
//
// Los nombres visibles de cada clave están en la constante de su módulo. TypeScript avisa si esa
// constante usa una clave que aquí no está.
import type { Coordinates } from "@/lib/map-config";

export type CityItemType = "publication" | "event" | "service" | "place" | "closure" | "community";
export type Fact = { label: string; value: string; href?: string };

type Named = { slug: string; name: string };
export type TourismPhoto = {
  url: string;
  alt: string;
  /** Lugar de la foto, si no es el mismo de la ficha. */
  place?: string;
  author: string;
  license: string;
  licenseUrl: string | null;
  sourceUrl: string | null;
};
export type TourismVideo = { id: string; title: string; channel: string; official: boolean };
/** Lo que una ficha turística añade a un lugar. */
export type TourismInfo = {
  province: Named | null;
  districtSlug: string | null;
  locality: string | null;
  topics: string[];
  /** Primera foto aprobada. */
  image: TourismPhoto | null;
  featured: number | null;
  verifiedOn: string | null;
  officialUrl: string | null;
  howToGetThere: string | null;
  safety: string | null;
  practical: {
    facts: { label: string; value: string | null }[];
    sourceUrl: string | null;
    checkedOn: string | null;
  };
  /** Vacíos en los listados: solo se descargan en la página de detalle. */
  photos: TourismPhoto[];
  videos: TourismVideo[];
  sources: { title: string; url: string; official: boolean; checkedOn: string }[];
};

/** Lo que el directorio de salud añade a un lugar. */
export type FacilityInfo = {
  type: string;
  category: string | null;
  operator: string | null;
  province: string | null;
  districtSlug: string | null;
  address: string | null;
  phone: string | null;
  phoneHref: string | undefined;
  officialUrl: string | null;
  hours: string | null;
  services: string[];
  verifiedOn: string | null;
  image: TourismPhoto | null;
};

/** Lo que el directorio de instituciones añade a un lugar. */
export type InstitutionInfo = {
  type: string;
  responsible: string | null;
  districtSlug: string | null;
  address: string | null;
  hours: string | null;
  phone: string | null;
  phoneHref: string | undefined;
  email: string | null;
  officialUrl: string | null;
  services: string[];
  verifiedOn: string | null;
  featured: number | null;
  image: TourismPhoto | null;
};

/** Espacio pagado de un comercio. */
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

/** Lo que el directorio de comercios añade a un lugar. */
export type BusinessInfo = {
  type: string;
  mode: string;
  districtSlug: string | null;
  address: string | null;
  hours: string | null;
  phone: string | null;
  phoneHref: string | undefined;
  whatsapp: string | null;
  socialUrl: string | null;
  website: string | null;
  verifiedOn: string | null;
  image: TourismPhoto | null;
  /** Espacios pagados. Puede traer alguno que aún no empieza o ya venció: usar `activePromotion`. */
  promotions: Promotion[];
};

export type Modality = "online" | "presencial" | "mixta";
/** Lo que un trámite añade a un servicio. `null` o vacío: la fuente oficial no lo dice. */
export type ProcedureInfo = {
  topic: string;
  /** `null` si la institución todavía no está publicada. */
  institution: {
    slug: string;
    name: string;
    address: string | null;
    district: string | null;
    districtSlug: string | null;
  } | null;
  audience: string | null;
  requirements: string[];
  steps: string[];
  cost: string | null;
  duration: string | null;
  modality: Modality | null;
  officialUrl: string | null;
  verifiedOn: string | null;
};

/** Lo que una campaña de salud añade a un evento. */
export type CampaignInfo = {
  theme: string | null;
  audience: string | null;
  requirements: string | null;
  schedule: string | null;
};

export type Confirmation = "confirmed" | "pending_confirmation" | "changed" | "cancelled";

/** Lo que la agenda añade a un evento. Cada fecha de una cuadrilla es un evento aparte. */
export type AgendaInfo = {
  eventType: string;
  confirmation: Confirmation;
  /** Qué cambió o por qué se canceló. Lo escribe el equipo para el público. */
  changeNote: string | null;
  cancelled: boolean;
  startsAt: string;
  endsAt: string | null;
  allDay: boolean;
  venue: string | null;
  organizer: string | null;
  /** Contacto institucional o autorizado. Nunca el de quien envió el registro. */
  publicContact: string | null;
  group: { slug: string; name: string; summary: string; organizer: string | null } | null;
  startPoint: string | null;
  endPoint: string | null;
  stops: string[];
  /** Solo con ubicación comprobada. */
  start: Coordinates | null;
  end: Coordinates | null;
  route: Coordinates[] | null;
  image: { url: string; alt: string; credit: string } | null;
  video: string | null;
  verifiedOn: string | null;
};

/** Lo que una publicación añade como noticia. */
export type NewsInfo = {
  /** Editorial o Comunidad. Las guías y la agenda no son noticias. */
  isNews: boolean;
  /** Ya no se muestra como actualidad: se está corrigiendo o ampliando. */
  updating: boolean;
  updateNote: string | null;
  correction: { note: string; date: string } | null;
  /** Qué clase de fuente es. `null` si el equipo no la clasificó. */
  originLabel: string | null;
  fromCitizens: boolean;
  byline: string | null;
  featured: number | null;
  image: TourismPhoto | null;
  publishedAt: string;
  /** Último cambio de fondo después de publicarla. */
  editedAt: string | null;
  seo: { title: string | null; description: string | null };
  place: { slug: string; name: string } | null;
  event: { slug: string; title: string; day: string } | null;
  /** Vacíos en los listados. */
  gallery: TourismPhoto[];
  videos: TourismVideo[];
};

export type AlertLevel = "informativa" | "preventiva" | "importante" | "alta" | "critica";
export type StoredAlertState = "active" | "resolved" | "cancelled";
/** Lo que una alerta oficial añade a una publicación. */
export type AlertInfo = {
  type: string;
  level: AlertLevel;
  /** Lo que dice la fuente y sustenta el nivel. */
  basis: string | null;
  state: StoredAlertState;
  institution: string | null;
  area: string | null;
  advice: string | null;
  issuedAt: string | null;
  startsAt: string | null;
  /** Cuándo termina, si la fuente no da una fecha. */
  closeCondition: string | null;
  closedAt: string | null;
  editedAt: string | null;
  checkedAt: string | null;
  documents: { title: string; url: string }[];
};

/** Situación de un aviso eléctrico. */
export type StoredState = "scheduled" | "active" | "resolved" | "unconfirmed";
/** Lo que un aviso eléctrico añade a una publicación. */
export type PowerInfo = {
  type: string;
  /** `null` en consejos, trámites y comunicados. */
  state: StoredState | null;
  institution: string | null;
  area: string | null;
  startsAt: string | null;
  restoresAt: string | null;
  advice: string | null;
  /** Última vez que alguien del equipo abrió la fuente. */
  checkedAt: string | null;
};

export type WorkState =
  | "anunciada"
  | "expediente"
  | "contratacion"
  | "contratada"
  | "ejecucion"
  | "suspendida"
  | "paralizada"
  | "culminada"
  | "recepcion"
  | "mantenimiento"
  | "cancelada"
  | "sin-informacion";
/** Lo que una obra pública añade a una publicación. */
export type WorkInfo = {
  type: string;
  /** `null`: la fuente no permite confirmarlo. */
  state: WorkState | null;
  code: string | null;
  institution: string | null;
  unit: string | null;
  /** Centro poblado, calle o referencia. */
  site: string | null;
  /** Calles o zonas afectadas. */
  area: string | null;
  startsAt: string | null;
  dueOn: string | null;
  amount: { value: number; label: string } | null;
  contractor: string | null;
  progress: { value: number; on: string } | null;
  beneficiaries: string | null;
  documents: { title: string; url: string }[];
  /** Última vez que alguien del equipo abrió la fuente. */
  checkedAt: string | null;
};

export type RoadState = "normal" | "restringida" | "interrumpida";
export type RoadScope = "urbana" | "departamental" | "nacional";
/** Lo que una incidencia vial añade a una publicación. */
export type TrafficInfo = {
  type: string;
  /** `null` solo en una recomendación general. */
  state: RoadState | null;
  scope: RoadScope | null;
  road: string | null;
  cause: string | null;
  detour: string | null;
  startsAt: string | null;
  verifiedOn: string | null;
  /** Trazado comprobado del tramo o del desvío. */
  route: [number, number][] | null;
};
/** Lo que una ruta de transporte añade a un servicio. */
export type TransitInfo = {
  type: string;
  operator: string | null;
  origin: string | null;
  destination: string | null;
  stops: string[];
  schedule: string | null;
  fare: string | null;
  authorization: string | null;
  verifiedOn: string | null;
};
/** Lo que un terminal o paradero añade a un lugar. */
export type TerminalInfo = {
  kind: string;
  operator: string | null;
  address: string | null;
  hours: string | null;
  phone: string | null;
  phoneHref: string | undefined;
  verifiedOn: string | null;
};

export type EducationModality = "presencial" | "online" | "mixta";
/** Lo que una oportunidad educativa añade a un servicio. */
export type EducationInfo = {
  type: string;
  level: string;
  institution: string;
  /** Ficha de la institución, si está publicada. */
  place: { slug: string; name: string; address: string | null } | null;
  audience: string | null;
  requirements: string[];
  modality: EducationModality | null;
  opensAt: string | null;
  closesAt: string | null;
  /** Exámenes, resultados u otras fechas que da la fuente. */
  dates: string | null;
  venue: string | null;
  coverage: string | null;
  cost: string | null;
  /** Dónde inscribirse o informarse. Siempre fuera de NexoCiudad. */
  officialUrl: string;
  verifiedOn: string | null;
};
/** Lo que una institución educativa añade a un lugar. */
export type SchoolInfo = {
  kind: string;
  address: string | null;
  hours: string | null;
  phone: string | null;
  phoneHref: string | undefined;
  officialUrl: string | null;
  verifiedOn: string | null;
  image: TourismPhoto | null;
};

export type PublicKind = "report" | "idea" | "notice";
export type PublicStatus = "published" | "in_progress" | "resolved";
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

export type CityItem = {
  type: CityItemType;
  /** Slug o, en los cierres, identificador. Es lo que va en la dirección de la página. */
  ref: string;
  category: string;
  title: string;
  summary: string;
  /** `null` significa toda la ciudad. */
  district: string | null;
  kind: string;
  /** Nivel de verificación, o la vigencia en los cierres. */
  tag: string;
  source: { name: string; url: string | null };
  /** Momento de publicación, o de inicio en eventos y cierres. */
  date: string;
  dateLabel: string;
  /** Última modificación, en hora de Perú. */
  updated: string;
  /** Momento en que deja de estar vigente, o `null` si no caduca. */
  until: string | null;
  status: string;
  /** Primer y último día en la agenda. Solo eventos. */
  days: { first: string; last: string } | null;
  facts: Fact[];
  /** Punto exacto, si se conoce. El mapa nunca lo deduce de una dirección. */
  point: Coordinates | null;
  /** Vacío en los listados: solo se descarga en la página de detalle. */
  body: string;
  /** Solo en los lugares del catálogo turístico. */
  tourism?: TourismInfo;
  /** Solo en las participaciones ciudadanas. */
  community?: CommunityInfo;
  /** Solo en los eventos. */
  agenda?: AgendaInfo;
  /** Solo en los establecimientos de salud. */
  facility?: FacilityInfo;
  /** Solo en las instituciones. */
  institution?: InstitutionInfo;
  /** Solo en los comercios. */
  business?: BusinessInfo;
  /** Solo en los trámites. */
  procedure?: ProcedureInfo;
  /** Solo en las campañas de salud. */
  campaign?: CampaignInfo;
  /** Solo en las incidencias viales y los cierres. */
  traffic?: TrafficInfo;
  /** Solo en los avisos de electricidad. */
  power?: PowerInfo;
  /** Solo en las obras públicas. */
  work?: WorkInfo;
  /** Solo en las alertas oficiales. */
  alert?: AlertInfo;
  /** Solo en las rutas de transporte. */
  transit?: TransitInfo;
  /** Solo en los terminales y paraderos. */
  terminal?: TerminalInfo;
  /** Solo en las oportunidades educativas. */
  education?: EducationInfo;
  /** Solo en las instituciones educativas. */
  school?: SchoolInfo;
  /** Último cambio de fondo, sin formato. Solo en lo que puede cambiar en horas. */
  changedAt?: string;
  /** Solo en las publicaciones. */
  news?: NewsInfo;
  /** Etiquetas internas de una publicación. */
  tags?: string[];
  /** Contacto de un servicio, con la fecha en que se comprobó. */
  service?: {
    phone: string | null;
    phoneHref: string | undefined;
    schedule: string | null;
    coverage: string | null;
    verifiedOn: string | null;
  };
};
