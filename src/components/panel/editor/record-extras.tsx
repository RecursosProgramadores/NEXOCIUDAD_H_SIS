// Secciones propias de cada tipo de contenido.
import type { ContentDetail, ContentType } from "@/lib/panel/content";
import { BusinessExtras } from "../business-extras";
import { CultureRecord, RecordHistory } from "../culture-record";
import { CultureExtras, FacilityPhotos, NewsMedia, PlaceExtras } from "../tourism-extras";
import { isPublication } from "./transitions";

/** Lo que acompaña a la ficha: fotos, contactos, promociones e historial. */
export function RecordExtras({ type, row }: { type: ContentType; row: ContentDetail }) {
  return (
    <>
      {isPublication(type) && <NewsMedia id={row.id} status={row.status} />}
      {type === "tourism" && <PlaceExtras placeId={row.id} status={row.status} />}
      {["facilities", "institutions", "businesses", "terminals", "schools"].includes(type) && (
        <FacilityPhotos placeId={row.id} status={row.status} />
      )}
      {type === "businesses" && <BusinessExtras placeId={row.id} status={row.status} />}
      {["institutions", "businesses", "terminals", "schools"].includes(type) && (
        <RecordHistory entity="places" id={row.id} />
      )}
      {["power", "works", "alerts"].includes(type) && (
        <RecordHistory entity="publications" id={row.id} />
      )}
      {type === "promotions" && <RecordHistory entity="business_promotions" id={row.id} />}
      {["procedures", "transport", "opportunities"].includes(type) && (
        <RecordHistory entity="services" id={row.id} />
      )}
      {type === "groups" && <CultureRecord id={row.id} />}
      {type === "groups" && <CultureExtras groupId={row.id} status={row.status} />}
    </>
  );
}
