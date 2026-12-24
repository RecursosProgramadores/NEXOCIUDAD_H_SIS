// Contenido público de la ciudad: publicaciones, eventos, servicios, lugares, cierres y
// participaciones ciudadanas aprobadas. Solo llega lo aprobado en el panel.
//
// El código vive en `lib/city/`; este archivo es la entrada que usa el resto de la aplicación.
export type {
  AgendaInfo,
  BusinessInfo,
  CampaignInfo,
  CityItem,
  CityItemType,
  Confirmation,
  FacilityInfo,
  Fact,
  InstitutionInfo,
  Modality,
  NewsInfo,
  ProcedureInfo,
  TourismInfo,
  TourismPhoto,
  TourismVideo,
} from "@/lib/city-item";
export { facilityNames, institutionNames, itemKey, sourceLabel } from "./city/labels";
export { newsOrigins } from "./city/publication";
export {
  cityContentQuery,
  fetchCityContent,
  fetchCityItem,
  fetchFacilities,
  fetchNews,
  loadCityContent,
  type LoadedContent,
} from "./city/queries";
export { filterByCategory, filterByDistrict, searchItems, searchWords } from "./city/search";
export { steadyOrder } from "./city/steady-order";
