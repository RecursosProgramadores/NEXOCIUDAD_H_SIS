// Todos los contenidos del panel. El circuito editorial es el mismo para cada uno.
import { alerts, completeAlerts } from "./alerts";
import { businesses, completeBusinesses, completePromotions, promotions } from "./commerce";
import { completeGroups, groups } from "./culture";
import { completeOpportunities, completeSchools, opportunities, schools } from "./education";
import { completeEvents, events } from "./events";
import { campaigns, completeCampaigns, completeFacilities, facilities } from "./health";
import { completeInstitutions, institutions, places, tourism } from "./places";
import { completePower, power } from "./power";
import { publications } from "./publications";
import { completeProcedures, procedures, services } from "./services";
import {
  completeIncidents,
  completeTerminals,
  completeTransport,
  incidents,
  terminals,
  transport,
} from "./traffic";
import type { ContentDefinition, ContentType, Values } from "./types";
import { completeWorks, works } from "./works";

/** Qué cambia entre publicaciones, eventos, servicios y lugares. */
export const contentTypes = {
  publications,
  events,
  groups,
  services,
  places,
  campaigns,
  facilities,
  procedures,
  institutions,
  businesses,
  promotions,
  incidents,
  power,
  works,
  alerts,
  transport,
  terminals,
  opportunities,
  schools,
  tourism,
} as const satisfies Record<ContentType, ContentDefinition>;

const completions: Partial<Record<ContentType, (values: Values, current?: Values) => Values>> = {
  events: completeEvents,
  groups: completeGroups,
  campaigns: completeCampaigns,
  facilities: completeFacilities,
  procedures: completeProcedures,
  institutions: completeInstitutions,
  businesses: completeBusinesses,
  promotions: completePromotions,
  incidents: completeIncidents,
  power: completePower,
  works: completeWorks,
  alerts: completeAlerts,
  transport: completeTransport,
  terminals: completeTerminals,
  opportunities: completeOpportunities,
  schools: completeSchools,
};

/**
 * Completa lo que el formulario no pide: en los eventos, la descripción de la imagen; en las
 * fichas culturales, el día en que se consultó la fuente.
 */
export function withDetails(type: ContentType, values: Values, current?: Values): Values {
  return completions[type]?.(values, current) ?? values;
}
