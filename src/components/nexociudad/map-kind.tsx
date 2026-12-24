import {
  BedDouble,
  BriefcaseBusiness,
  Building2,
  Bus,
  Cable,
  CalendarDays,
  CarFront,
  Clapperboard,
  CloudLightning,
  Construction,
  CookingPot,
  CornerUpRight,
  DoorOpen,
  Droplets,
  Flame,
  Goal,
  GraduationCap,
  HandCoins,
  HeartPulse,
  Hospital,
  IdCard,
  Info,
  Landmark,
  Lightbulb,
  MapPinHouse,
  Megaphone,
  MessagesSquare,
  Mountain,
  OctagonAlert,
  PiggyBank,
  Plane,
  Route,
  Scale,
  ShieldCheck,
  ShoppingBag,
  ShoppingBasket,
  Signpost,
  Siren,
  Spline,
  Sprout,
  Stethoscope,
  Store,
  TrafficCone,
  Trees,
  TriangleAlert,
  UserSearch,
  Users,
  UtensilsCrossed,
  UtilityPole,
  Waves,
  Wrench,
  Zap,
  ZapOff,
  type LucideIcon,
} from "lucide-react";

import { institutionNames } from "@/lib/city-content";
import { alertTypes, type AlertTone } from "@/lib/alerts";
import { businessTypes } from "@/lib/commerce";
import { kindNames, type MapKind } from "@/lib/map-items";
import { powerTone, powerTypes } from "@/lib/power";
import { workTone, workTypes, type WorkState } from "@/lib/works";
import {
  incidentTypes,
  roadTone,
  terminalKinds,
  type RoadTone,
  type TrafficInfo,
} from "@/lib/traffic";

const icons: Record<MapKind, LucideIcon> = {
  closure: TrafficCone,
  traffic: TriangleAlert,
  power: Zap,
  work: Construction,
  alert: Siren,
  notice: Megaphone,
  service: Info,
  event: CalendarDays,
  place: Landmark,
  institution: Building2,
  business: Store,
  health: Hospital,
  community: MessagesSquare,
};

/** Icono y familia de color de cada tipo de institución. */
const institutionMarks: Record<string, { icon: LucideIcon; tone: string }> = {
  municipalidad: { icon: Building2, tone: "gobierno" },
  "gobierno-regional": { icon: MapPinHouse, tone: "gobierno" },
  registros: { icon: IdCard, tone: "gestion" },
  tributos: { icon: HandCoins, tone: "gestion" },
  atencion: { icon: Users, tone: "gestion" },
  salud: { icon: HeartPulse, tone: "social" },
  educacion: { icon: GraduationCap, tone: "social" },
  trabajo: { icon: BriefcaseBusiness, tone: "social" },
  seguridad: { icon: ShieldCheck, tone: "gobierno" },
  justicia: { icon: Scale, tone: "gobierno" },
  "servicios-basicos": { icon: Droplets, tone: "servicios" },
  banco: { icon: PiggyBank, tone: "servicios" },
};

export function InstitutionMark({ type }: { type: string }) {
  const { icon: Icon, tone } = institutionMarks[type] ?? { icon: Building2, tone: "gobierno" };
  return (
    <span className={`nc-map-mark nc-map-mark--${tone}`} aria-hidden="true">
      <Icon />
    </span>
  );
}

const businessMarks: Record<string, { icon: LucideIcon; tone: string }> = {
  restaurantes: { icon: UtensilsCrossed, tone: "gestion" },
  gastronomia: { icon: CookingPot, tone: "gestion" },
  mercados: { icon: ShoppingBasket, tone: "servicios" },
  tiendas: { icon: ShoppingBag, tone: "servicios" },
  "productos-locales": { icon: Sprout, tone: "servicios" },
  hospedajes: { icon: BedDouble, tone: "gobierno" },
  turismo: { icon: Mountain, tone: "gobierno" },
  entretenimiento: { icon: Clapperboard, tone: "gobierno" },
  "salud-privada": { icon: Stethoscope, tone: "social" },
  "servicios-profesionales": { icon: BriefcaseBusiness, tone: "social" },
  talleres: { icon: Wrench, tone: "social" },
  transporte: { icon: Bus, tone: "social" },
};

export function BusinessMark({ type }: { type: string }) {
  const { icon: Icon, tone } = businessMarks[type] ?? { icon: Store, tone: "servicios" };
  return (
    <span className={`nc-map-mark nc-map-mark--${tone}`} aria-hidden="true">
      <Icon />
    </span>
  );
}

export function BusinessLabel({ type }: { type: string }) {
  return (
    <span className="nc-map-kind">
      <BusinessMark type={type} />
      {businessTypes[type] ?? "Comercio"}
    </span>
  );
}

const roadIcons: Record<string, LucideIcon> = {
  cierre: TrafficCone,
  restriccion: TriangleAlert,
  desvio: CornerUpRight,
  obra: Construction,
  mantenimiento: Wrench,
  accidente: OctagonAlert,
  congestion: CarFront,
  "ruta-alterna": Signpost,
  "estado-via": Route,
  recomendacion: Lightbulb,
};

/** El color dice si se puede pasar; el icono, qué ocurre. */
export function RoadMark({ type, tone }: { type: string; tone: RoadTone }) {
  const Icon = roadIcons[type] ?? TriangleAlert;
  return (
    <span className={`nc-map-mark nc-map-mark--road-${tone}`} aria-hidden="true">
      <Icon />
    </span>
  );
}

export function RoadLabel({ traffic }: { traffic: TrafficInfo }) {
  return (
    <span className="nc-map-kind">
      <RoadMark type={traffic.type} tone={roadTone(traffic)} />
      {incidentTypes[traffic.type]}
    </span>
  );
}

const powerIcons: Record<string, LucideIcon> = {
  "corte-programado": Zap,
  "corte-inesperado": ZapOff,
  mantenimiento: Wrench,
  alumbrado: Lightbulb,
  "cable-caido": Cable,
  "poste-danado": UtilityPole,
  riesgo: TriangleAlert,
  seguridad: ShieldCheck,
  electrificacion: UtilityPole,
  comunicado: Megaphone,
};

/** Ámbar, corte programado; coral, riesgo; turquesa, alumbrado; azul noche, información. */
export function PowerMark({ type }: { type: string }) {
  const Icon = powerIcons[type] ?? Info;
  return (
    <span className={`nc-map-mark nc-map-mark--power-${powerTone(type)}`} aria-hidden="true">
      <Icon />
    </span>
  );
}

export function PowerLabel({ type }: { type: string }) {
  return (
    <span className="nc-map-kind">
      <PowerMark type={type} />
      {powerTypes[type] ?? "Electricidad"}
    </span>
  );
}

const workIcons: Record<string, LucideIcon> = {
  "pistas-veredas": Route,
  "mantenimiento-vial": Wrench,
  puentes: Spline,
  drenaje: Waves,
  "agua-saneamiento": Droplets,
  colegios: GraduationCap,
  salud: Hospital,
  parques: Trees,
  alumbrado: Lightbulb,
  mercados: Store,
  seguridad: ShieldCheck,
  deporte: Goal,
  prevencion: Mountain,
};
export function WorkIcon({ type }: { type?: string | undefined }) {
  const Icon = workIcons[type ?? ""] ?? Construction;
  return <Icon aria-hidden="true" />;
}

/** El icono dice el tipo; el color, el estado. Junto a él va siempre el estado escrito. */
export function WorkMark({ type, state }: { type?: string; state: WorkState | null }) {
  return (
    <span className={`nc-map-mark nc-map-mark--work-${workTone(state)}`} aria-hidden="true">
      <WorkIcon type={type} />
    </span>
  );
}

export function WorkLabel({ type, state }: { type: string; state: WorkState | null }) {
  return (
    <span className="nc-map-kind">
      <WorkMark type={type} state={state} />
      {workTypes[type] ?? "Obra pública"}
    </span>
  );
}

const alertIcons: Record<string, LucideIcon> = {
  meteorologica: CloudLightning,
  geologica: Mountain,
  hidrologica: Waves,
  vial: TrafficCone,
  incendio: Flame,
  seguridad: ShieldCheck,
  salud: HeartPulse,
  servicio: Droplets,
  electrico: Zap,
  evacuacion: DoorOpen,
  desaparecidos: UserSearch,
  comunicado: Megaphone,
  prevencion: Lightbulb,
};
export function AlertIcon({ type }: { type?: string | undefined }) {
  const Icon = alertIcons[type ?? ""] ?? Siren;
  return <Icon aria-hidden="true" />;
}

/** El icono dice el tipo; el color, la gravedad o la familia. Junto a él va siempre el nivel escrito. */
export function AlertMark({ type, tone }: { type?: string; tone: AlertTone }) {
  return (
    <span className={`nc-map-mark nc-map-mark--alert-${tone}`} aria-hidden="true">
      <AlertIcon type={type} />
    </span>
  );
}

export function AlertLabel({ type, tone }: { type: string; tone: AlertTone }) {
  return (
    <span className="nc-map-kind">
      <AlertMark type={type} tone={tone} />
      {alertTypes[type] ?? "Alerta"}
    </span>
  );
}

/** Terminal o institución en azul noche; paradero y punto de transporte en turquesa. */
export function TerminalMark({ kind }: { kind: string }) {
  const Icon = kind === "aeropuerto" ? Plane : Bus;
  const tone = kind === "terminal" || kind === "aeropuerto" ? "gobierno" : "servicios";
  return (
    <span className={`nc-map-mark nc-map-mark--${tone}`} aria-hidden="true">
      <Icon />
    </span>
  );
}

export function TerminalLabel({ kind }: { kind: string }) {
  return (
    <span className="nc-map-kind">
      <TerminalMark kind={kind} />
      {terminalKinds[kind] ?? "Transporte"}
    </span>
  );
}

/** Institución educativa, en azul noche. */
export function SchoolMark() {
  return (
    <span className="nc-map-mark nc-map-mark--gobierno" aria-hidden="true">
      <GraduationCap />
    </span>
  );
}

export function InstitutionLabel({ type }: { type: string }) {
  return (
    <span className="nc-map-kind">
      <InstitutionMark type={type} />
      {institutionNames[type] ?? "Institución"}
    </span>
  );
}

/** Icono con el color de su tipo. Cada tipo tiene un icono propio: el color nunca va solo. */
export function KindMark({ kind }: { kind: MapKind }) {
  const Icon = icons[kind];
  return (
    <span className={`nc-map-mark nc-map-mark--${kind}`} aria-hidden="true">
      <Icon />
    </span>
  );
}

export function KindLabel({ kind }: { kind: MapKind }) {
  return (
    <span className="nc-map-kind">
      <KindMark kind={kind} />
      {kindNames[kind].one}
    </span>
  );
}
