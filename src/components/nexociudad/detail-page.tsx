import { useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { ArrowRight, FileText, MapPin, Share2, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { CityItem } from "@/lib/city-content";
import { activePromotion } from "@/lib/commerce";
import { isCommunity } from "@/lib/community";
import type { Opportunity } from "@/lib/education";
import { newsTopic } from "@/lib/news";
import { isPower, powerZone } from "@/lib/power";
import { powerPhoto } from "@/lib/power-photos";
import { alertDistrict, isAlert } from "@/lib/alerts";
import { itemCrumbs } from "@/lib/seo";
import { isWork, workZone } from "@/lib/works";
import { zoneLabel } from "@/lib/traffic";
import { Breadcrumbs } from "./breadcrumbs";
import { AgendaDetails } from "./agenda-detail";
import { BusinessDetails } from "./commerce-detail";
import { SponsorTag } from "./commerce-page";
import { CommunityStatus } from "./community-page";
import { OpportunityDetails, SchoolDetails } from "./education-detail";
import { HealthDetails } from "./health-detail";
import { NewsDetails, NewsNotices } from "./news-detail";
import { InstitutionDetails, ProcedureDetails } from "./procedures-detail";
import { PowerDetails } from "./power-detail";
import { AlertDetails } from "./alerts-detail";
import { WorkDetails } from "./works-detail";
import { MobilityDetails } from "./traffic-detail";
import { TourismDetails, TourismPhotoFigure } from "./tourism-detail";
import {
  CategoryIcon,
  NexoMark,
  PostCard,
  SectionHeading,
  StatusTag,
  useCatalogs,
  useCityContent,
} from "./shared";

const headings = {
  publication: "Sobre esta publicación",
  event: "Sobre esta actividad",
  service: "Sobre este servicio",
  place: "Sobre este lugar",
  closure: "Sobre este cierre",
  community: "Cómo va este caso",
};

export function DetailPage({ item }: { item: CityItem }) {
  const [shareMessage, setShareMessage] = useState("");
  const { data: items = [] } = useCityContent();
  const pathname = useLocation({ select: (location) => location.pathname });
  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: item.title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setShareMessage("Enlace copiado.");
    } catch (error) {
      // Cerrar el diálogo de compartir no es un fallo.
      if (error instanceof DOMException && error.name === "AbortError") return;
      setShareMessage("No se pudo compartir. Copia el enlace desde la barra del navegador.");
    }
  }
  const category = useCatalogs().getCategory(
    item.type === "community" ? "comunidad" : item.category,
  );
  const isNews = item.news?.isNews ?? false;
  const mainPhoto =
    item.tourism?.image ??
    item.news?.image ??
    item.facility?.image ??
    item.institution?.image ??
    item.business?.image ??
    item.school?.image ??
    powerPhoto(item);
  const promotion = item.business && activePromotion(item.business);
  const province = item.tourism?.province?.slug;
  const isNear = (other: CityItem) =>
    Number(
      province !== undefined
        ? other.tourism?.province?.slug === province
        : isNews && item.district !== null && other.district === item.district,
    );
  const related = items
    .filter(
      (other) =>
        (item.type === "community"
          ? other.type === "community"
          : other.category === item.category || (isNews && other.news?.isNews)) &&
        !(other.type === item.type && other.ref === item.ref),
    )
    // Primero los del mismo tema; luego, los de la misma provincia o distrito.
    .sort(
      (a, b) =>
        Number(b.category === item.category) - Number(a.category === item.category) ||
        isNear(b) - isNear(a),
    )
    .slice(0, 2);
  return (
    <article className="nc-page nc-content-page nc-detail-page">
      <Breadcrumbs crumbs={itemCrumbs(item)} />
      <div className="nc-detail-layout">
        <div className="nc-detail-main">
          <div className="nc-detail-kicker">
            <span>{isNews ? newsTopic(item.category) : (category?.shortTitle ?? "Ciudad")}</span>
            <StatusTag tag={item.tag} />
            {promotion && <SponsorTag label={promotion.label} />}
          </div>
          <h1>{item.title}</h1>
          <p className="nc-detail-summary">{item.summary}</p>
          {item.news && <NewsNotices news={item.news} />}
          {mainPhoto && <TourismPhotoFigure photo={mainPhoto} main />}
          <div className="nc-detail-byline">
            <span className="nc-byline-mark">
              <NexoMark />
            </span>
            <span>
              <strong>{item.news?.byline ?? "NexoCiudad"}</strong>
              <small>
                {item.dateLabel} · {item.kind}
              </small>
            </span>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Compartir"
              title="Compartir"
              onClick={() => void share()}
            >
              <Share2 />
            </Button>
          </div>
          <p role="status" className="nc-share-status">
            {shareMessage}
          </p>
          <div className="nc-detail-body">
            <h2>
              {item.institution || item.school
                ? "Sobre esta institución"
                : item.procedure
                  ? "Sobre este trámite"
                  : item.business
                    ? "Sobre este negocio"
                    : item.traffic
                      ? "Sobre esta vía"
                      : item.power
                        ? "Sobre este aviso"
                        : item.work
                          ? "Sobre esta obra"
                          : item.alert
                            ? "Sobre esta alerta"
                            : item.transit
                              ? "Sobre esta ruta"
                              : item.education
                                ? "Sobre esta oportunidad"
                                : headings[item.type]}
            </h2>
            {isCommunity(item) && <CommunityStatus item={item} />}
            {item.body
              .split(/\n\s*\n/)
              .filter((paragraph) => paragraph.trim())
              .map((paragraph, index) => (
                <p key={index}>{paragraph.trim()}</p>
              ))}
            <div className="nc-detail-facts">
              <div>
                <span>Zona</span>
                <strong>
                  <MapPin />
                  {item.traffic
                    ? zoneLabel(item)
                    : isPower(item)
                      ? powerZone(item)
                      : isWork(item)
                        ? workZone(item)
                        : isAlert(item)
                          ? alertDistrict(item)
                          : (item.district ??
                            item.service?.coverage ??
                            (item.education ? "Región Huánuco" : "Toda la ciudad"))}
                </strong>
              </div>
              {item.facts.map((fact) => (
                <div key={fact.label}>
                  <span>{fact.label}</span>
                  <strong>
                    {fact.href ? (
                      <a href={fact.href} rel="noopener noreferrer">
                        {fact.value}
                      </a>
                    ) : (
                      fact.value
                    )}
                  </strong>
                </div>
              ))}
            </div>
            {(item.facility || item.campaign) && <HealthDetails item={item} />}
            {(item.traffic || item.transit || item.terminal) && <MobilityDetails item={item} />}
            {isPower(item) && <PowerDetails item={item} />}
            {isWork(item) && <WorkDetails item={item} />}
            {isAlert(item) && <AlertDetails item={item} />}
            {item.education && <OpportunityDetails item={item as Opportunity} />}
            {item.school && <SchoolDetails item={item} items={items} />}
            {item.institution && <InstitutionDetails item={item} institution={item.institution} />}
            {item.business && (
              <BusinessDetails item={item} business={item.business} promotion={promotion ?? null} />
            )}
            {item.procedure && <ProcedureDetails item={item} procedure={item.procedure} />}
            {item.news && <NewsDetails news={item.news} />}
            {item.agenda && <AgendaDetails item={item} agenda={item.agenda} />}
            {item.tourism && <TourismDetails item={item} tourism={item.tourism} />}
            {/* Instituciones, trámites y comercios ya traen su propio botón. */}
            {!(item.institution || item.procedure || item.business) && (
              <div className="nc-report-info">
                <TriangleAlert />
                <div>
                  <strong>¿Ves información incorrecta?</strong>
                  <p>Cuéntanos para que podamos revisarla.</p>
                </div>
                <Link
                  to="/reportar"
                  search={{
                    tipo: "correccion",
                    contenido: pathname,
                    distrito: item.facility?.districtSlug ?? undefined,
                  }}
                  aria-label="Enviar una corrección de este contenido"
                >
                  <ArrowRight />
                </Link>
              </div>
            )}
          </div>
        </div>
        <aside className="nc-detail-side">
          <div className="nc-side-card">
            <span className="nc-side-icon">
              <CategoryIcon name={category?.icon ?? "newspaper"} />
            </span>
            <span className="nc-eyebrow">EN NEXOCIUDAD</span>
            <h3>{category?.title ?? "Ciudad"}</h3>
            <p>{category?.description}</p>
            {category && (
              <Button asChild variant="outline">
                <Link to="/categoria/$slug" params={{ slug: category.slug }}>
                  Ver la categoría
                  <ArrowRight />
                </Link>
              </Button>
            )}
          </div>
          <div className="nc-side-card nc-source-card">
            <span className="nc-side-icon">
              <FileText />
            </span>
            <span className="nc-eyebrow">FUENTE</span>
            <h3>{item.source.name}</h3>
            {isNews &&
              item.news?.originLabel &&
              !item.source.name.startsWith(item.news.originLabel) && <p>{item.news.originLabel}</p>}
            {item.source.url ? (
              <Button asChild variant="outline">
                <a href={item.source.url} rel="noopener noreferrer">
                  Abrir la fuente
                  <ArrowRight />
                </a>
              </Button>
            ) : (
              item.type === "closure" && (
                <p>Puede cambiar en cualquier momento. Sigue siempre la señalización de la vía.</p>
              )
            )}
          </div>
        </aside>
      </div>
      {related.length > 0 && (
        <section className="nc-related-section">
          <SectionHeading title="También te puede interesar" />
          <div className="nc-post-list">
            {related.map((other) => (
              <PostCard key={`${other.type}-${other.ref}`} item={other} compact />
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
