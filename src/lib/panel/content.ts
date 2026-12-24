// Contenido del panel: formularios, consultas y guardado.
//
// El código vive en `lib/panel/editorial/`, con un archivo por módulo; este archivo es la entrada
// que usa el resto del panel.
export { contentFiltersSchema, type ContentFilters } from "./filters";
export { checkProgress, readRoute } from "./editorial/checks";
export { confirmationNames, eventTypeNames } from "./editorial/fields";
export { fieldValue, readContentForm } from "./editorial/form";
export {
  type ContentDetail,
  contentDetailQuery,
  contentListQuery,
  type ContentRow,
  eventOptionsQuery,
  groupDatesQuery,
  groupOptionsQuery,
  placeOptionsQuery,
  recordHistoryQuery,
  revisionsQuery,
  sourceOptionsQuery,
} from "./editorial/queries";
export { contentTypes, withDetails } from "./editorial/registry";
export { changeStatus, copyEvent, createContent, makeSlug, saveContent } from "./editorial/save";
export type { ContentField, ContentType } from "./editorial/types";
