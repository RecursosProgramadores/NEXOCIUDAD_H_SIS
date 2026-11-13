import { useMemo, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  Clock3,
  FileText,
  MapPin,
  Map as MapIcon,
  Search,
  Share2,
  ShieldAlert,
  Sparkles,
  TriangleAlert,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { categories, filterPostsByDistrict, getCategory, getPost, posts, type CityPost } from "@/lib/nexociudad-data";
import { CategoryGrid, CategoryIcon, DemoNotice, DistrictPicker, EmptyState, PageTitle, PostCard, SectionHeading, SectionLink, useCityDistrict } from "./shared";
import cityView from "@/assets/huanuco-city.jpg";

const quickAccess = [
  { slug: "alertas", icon: "siren" },
  { slug: "transito", icon: "route" },
  { slug: "agua", icon: "droplets" },
  { slug: "eventos", icon: "calendar-days" },
  { slug: "noticias", icon: "newspaper" },
];

export function HomePage() {
  const { district } = useCityDistrict();
  const currentPosts = filterPostsByDistrict(posts, district);
  const recentPosts = currentPosts.filter((post) => post.category !== "eventos").slice(0, 3);
  const featuredEvent = currentPosts.find((post) => post.category === "eventos") ?? posts.find((post) => post.category === "eventos");
  return (
    <div className="nc-page nc-home-page">
      <section className="nc-city-hero">
        <img src={cityView} alt="Vista panorámica de Huánuco y sus montañas" width={1600} height={912} fetchPriority="high" />
        <div className="nc-city-hero-scrim" />
        <div className="nc-city-hero-content">
          <div className="nc-hero-kicker"><span className="nc-kicker-line" /> HUÁNUCO, PERÚ <span className="nc-hero-demo">VISTA DEMO</span></div>
          <h1>Tu ciudad,<br />conectada contigo<span>.</span></h1>
          <p>Lo que necesitas saber para vivir Huánuco, en un solo lugar.</p>
          <form action="/buscar" method="get" className="nc-hero-search">
            <Search aria-hidden="true" />
            <input name="q" aria-label="¿Qué está pasando en tu ciudad?" placeholder="¿Qué está pasando en tu ciudad?" />
            <Button type="submit" aria-label="Buscar"><ArrowRight /></Button>
          </form>
        </div>
        <div className="nc-hero-caption"><span>09°55′ S · 76°14′ O</span><span>Vista de Huánuco</span></div>
      </section>

      <section className="nc-quick-section">
        <div className="nc-quick-heading"><span>EN UN VISTAZO</span><span className="nc-quick-rule" /></div>
        <div className="nc-quick-links">
          {quickAccess.map(({ slug, icon }) => {
            const category = getCategory(slug);
            if (!category) return null;
            return <Link key={slug} to="/categoria/$slug" params={{ slug }} className="nc-quick-link"><span><CategoryIcon name={icon} /></span><strong>{category.shortTitle}</strong><ArrowUpRight className="nc-quick-arrow" /></Link>;
          })}
          <Link to="/reportar" className="nc-quick-link nc-quick-link--report"><span><TriangleAlert /></span><strong>Reportar</strong><ArrowUpRight className="nc-quick-arrow" /></Link>
        </div>
      </section>

      <div className="nc-home-content">
        <section className="nc-important-section">
          <SectionHeading title="Para tener en cuenta" action={<Link to="/categoria/$slug" params={{ slug: "alertas" }} className="nc-text-link">Ver avisos<ArrowRight /></Link>} />
          <div className="nc-notice-row"><span className="nc-notice-icon"><ShieldAlert /></span><div><span className="nc-notice-label">ORIENTACIÓN · DEMOSTRACIÓN</span><h3>Información útil, con contexto y fuente clara.</h3><p>Esta vista no muestra alertas ni emergencias activas.</p></div><Link to="/categoria/$slug" params={{ slug: "alertas" }} aria-label="Explorar alertas" className="nc-round-link"><ArrowRight /></Link></div>
        </section>

        <div className="nc-home-columns">
          <section className="nc-recent-section">
            <SectionHeading title="Lo último de tu ciudad" action={<SectionLink to="/explorar">Explorar todo</SectionLink>} />
            <div className="nc-post-list">{recentPosts.length ? recentPosts.map((post) => <PostCard key={post.id} post={post} />) : <EmptyState title="Aún no hay publicaciones en esta zona" description="Prueba con todos los distritos para ver el contenido de demostración." />}</div>
          </section>
          <aside className="nc-home-aside">
            <section className="nc-agenda-teaser">
              <div className="nc-aside-topline"><span>AGENDA</span><CalendarDays /></div>
              {featuredEvent ? <><div className="nc-event-date"><strong>12</strong><span>NOV<br />2026</span></div><span className="nc-event-demo">EVENTO DE DEMOSTRACIÓN</span><h3>{featuredEvent.title}</h3><p>{featuredEvent.district} <span>·</span> Actividad de ejemplo</p><Link to="/agenda" className="nc-text-link">Ver agenda completa<ArrowRight /></Link></> : <p>Próximamente encontrarás actividades de la ciudad.</p>}
            </section>
            <Link to="/mapa" className="nc-map-teaser"><div className="nc-map-teaser-art"><span className="nc-map-street nc-map-street--one" /><span className="nc-map-street nc-map-street--two" /><span className="nc-map-street nc-map-street--three" /><span className="nc-map-pin"><MapPin /></span><span className="nc-map-label">HUÁNUCO</span></div><div className="nc-map-teaser-bottom"><span><MapPin />Explora el mapa</span><ArrowUpRight /></div><small>Vista ilustrativa · sin datos en vivo</small></Link>
          </aside>
        </div>

        <section className="nc-services-section">
          <SectionHeading title="Servicios para el día a día" action={<SectionLink to="/explorar">Ver todas las categorías</SectionLink>} />
          <div className="nc-service-strip">{categories.filter((category) => ["agua", "electricidad", "tramites", "salud"].includes(category.slug)).map((category) => <Link key={category.slug} to="/categoria/$slug" params={{ slug: category.slug }} className="nc-service-link"><span><CategoryIcon name={category.icon} /></span><div><strong>{category.shortTitle}</strong><small>Información y orientación</small></div><ArrowUpRight /></Link>)}</div>
        </section>

        <section className="nc-explore-section"><div><span className="nc-eyebrow">TODO LO QUE MUEVE HUÁNUCO</span><h2>Hay mucho por descubrir.</h2><p>Historias, servicios y espacios para sentirte más cerca de tu ciudad.</p><Link to="/explorar" className="nc-dark-link">Explora las 16 categorías <ArrowRight /></Link></div><div className="nc-explore-stamp"><span>16</span><small>FORMAS DE<br />CONECTAR</small><NexoMark /></div></section>
        <DemoNotice />
      </div>
    </div>
  );
}

export function ExplorePage() {
  return <div className="nc-page nc-content-page"><PageTitle eyebrow="HUÁNUCO · EXPLORAR" title="Tu ciudad, en 16 temas." description="Encuentra información, servicios y actividades para sentirte más cerca de Huánuco." /><DemoNotice /><div className="nc-explore-group-list">{["Ciudad", "Servicios", "Comunidad", "Guías"].map((group) => <section key={group} className="nc-explore-group"><div className="nc-group-heading"><h2>{group}</h2><span>{categories.filter((item) => item.group === group).length.toString().padStart(2, "0")} TEMAS</span></div><CategoryGrid items={categories.filter((category) => category.group === group)} /></section>)}</div></div>;
}

export function CategoryPage({ slug }: { slug: string }) {
  const category = getCategory(slug);
  const { district } = useCityDistrict();
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("Todo");
  if (!category) return <div className="nc-page nc-content-page"><PageTitle eyebrow="CATEGORÍA" title="No encontramos este tema." description="Explora las categorías para encontrar otra sección de Huánuco." /><CategoryGrid /></div>;
  const categoryPosts = filterPostsByDistrict(posts.filter((post) => post.category === slug), district).filter((post) => `${post.title} ${post.summary} ${post.district}`.toLowerCase().includes(query.toLowerCase())).filter((post) => kind === "Todo" || post.kind === kind);
  const kinds = ["Todo", ...new Set(posts.filter((post) => post.category === slug).map((post) => post.kind))];
  return <div className="nc-page nc-content-page"><PageTitle eyebrow={`${category.group.toUpperCase()} · HUÁNUCO`} title={category.title} description={category.description} action={<DistrictPicker />} /><DemoNotice /><div className="nc-list-tools"><label className="nc-list-search"><Search /><Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Buscar en ${category.shortTitle.toLowerCase()}...`} aria-label={`Buscar en ${category.shortTitle}`} /></label><div className="nc-filter-chips" role="group" aria-label="Filtrar por tipo">{kinds.map((item) => <Button key={item} type="button" size="sm" variant={kind === item ? "default" : "outline"} onClick={() => setKind(item)}>{item}</Button>)}</div></div><div className="nc-results-count">{categoryPosts.length} {categoryPosts.length === 1 ? "publicación" : "publicaciones"}<span>Ordenadas por fecha</span></div><div className="nc-post-list nc-post-list--wide">{categoryPosts.length ? categoryPosts.map((post) => <PostCard key={post.id} post={post} />) : <EmptyState title="No hay resultados con estos filtros" description="Prueba otro término o elige todos los distritos." />}</div></div>;
}

export function SearchPage({ query: initialQuery }: { query: string }) {
  const [query, setQuery] = useState(initialQuery);
  const results = useMemo(() => query.trim() ? posts.filter((post) => `${post.title} ${post.summary} ${post.district} ${getCategory(post.category)?.title ?? ""}`.toLowerCase().includes(query.trim().toLowerCase())) : [], [query]);
  return <div className="nc-page nc-content-page"><PageTitle eyebrow="BÚSQUEDA · HUÁNUCO" title="Encuentra lo que buscas." description="Explora publicaciones y temas de la ciudad." /><form action="/buscar" method="get" className="nc-results-search"><Search /><Input name="q" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Busca noticias, servicios, eventos..." aria-label="Buscar contenido" /><Button type="submit" variant="default">Buscar</Button></form>{query.trim() ? <div className="nc-results-count">{results.length} {results.length === 1 ? "resultado" : "resultados"}<span>para «{query}»</span></div> : <DemoNotice>Escribe un término para buscar en el contenido de demostración.</DemoNotice>}<div className="nc-post-list nc-post-list--wide">{results.length ? results.map((post) => <PostCard key={post.id} post={post} />) : query.trim() ? <EmptyState title="No encontramos coincidencias" description="Prueba con otras palabras o explora las categorías disponibles." /> : <CategoryGrid />}</div></div>;
}

export function DetailPage({ postId }: { postId: string }) {
  const post = getPost(postId);
  if (!post) return <div className="nc-page nc-content-page"><PageTitle eyebrow="PUBLICACIÓN" title="No encontramos esta publicación." description="Puede que el enlace haya cambiado." /><Button asChild variant="outline"><Link to="/">Volver al inicio</Link></Button></div>;
  const category = getCategory(post.category);
  const related = posts.filter((item) => item.category === post.category && item.id !== post.id).slice(0, 2);
  return <article className="nc-page nc-content-page nc-detail-page"><Link to={category ? "/categoria/$slug" : "/explorar"} {...(category ? { params: { slug: category.slug } } : {})} className="nc-back-link"><ArrowLeft />Volver a {category?.shortTitle ?? "Explorar"}</Link><div className="nc-detail-layout"><div className="nc-detail-main"><div className="nc-detail-kicker"><span>{category?.shortTitle ?? "Ciudad"}</span><span className="nc-demo-tag">Demostración</span></div><h1>{post.title}</h1><p className="nc-detail-summary">{post.summary}</p><div className="nc-detail-byline"><span className="nc-byline-mark"><NexoMark /></span><span><strong>NexoCiudad</strong><small>{post.published} · Publicación de ejemplo</small></span><Button type="button" variant="outline" size="icon" aria-label="Compartir publicación" title="Compartir publicación" onClick={() => { if (navigator.share) void navigator.share({ title: post.title, url: window.location.href }); else void navigator.clipboard?.writeText(window.location.href); }}><Share2 /></Button></div><DemoNotice /><div className="nc-detail-body"><h2>Sobre esta publicación</h2><p>{post.summary}</p><p>Este contenido es una pieza ilustrativa creada para mostrar cómo NexoCiudad presenta información de su comunidad. No representa un suceso confirmado ni un comunicado oficial.</p><div className="nc-detail-facts"><div><span>Zona</span><strong><MapPin />{post.district}, Huánuco</strong></div><div><span>Estado</span><strong>{post.status}</strong></div><div><span>Fuente</span><strong>{post.source}</strong></div><div><span>Actualización</span><strong><Clock3 />Contenido de demostración</strong></div></div><div className="nc-report-info"><TriangleAlert /><div><strong>¿Ves información incorrecta?</strong><p>Cuéntanos para que podamos revisar esta publicación.</p></div><a href={`mailto:hola@nexociudad.pe?subject=${encodeURIComponent(`Revisión: ${post.title}`)}`} aria-label="Reportar información incorrecta por correo"><ArrowRight /></a></div></div></div><aside className="nc-detail-side"><div className="nc-side-card"><span className="nc-side-icon"><CategoryIcon name={category?.icon ?? "newspaper"} /></span><span className="nc-eyebrow">EN NEXOCIUDAD</span><h3>{category?.title ?? "Ciudad"}</h3><p>{category?.description}</p>{category && <Button asChild variant="outline"><Link to="/categoria/$slug" params={{ slug: category.slug }}>Ver la categoría<ArrowRight /></Link></Button>}</div><div className="nc-side-card nc-source-card"><span className="nc-side-icon"><FileText /></span><span className="nc-eyebrow">FUENTE</span><h3>{post.source}</h3><p>No se atribuye este contenido a una entidad o medio real.</p></div></aside></div>{related.length > 0 && <section className="nc-related-section"><SectionHeading title="También te puede interesar" /><div className="nc-post-list">{related.map((item) => <PostCard key={item.id} post={item} compact />)}</div></section>}</article>;
}

function NexoMark() {
  return <span aria-hidden="true" className="nc-mini-mark">N</span>;
}

export function EventsPage() {
  const [view, setView] = useState("Semana");
  const { district } = useCityDistrict();
  const events = filterPostsByDistrict(posts.filter((post) => post.category === "eventos"), district);
  const weekDays = ["Lun 09", "Mar 10", "Mié 11", "Jue 12", "Vie 13", "Sáb 14", "Dom 15"];
  const monthDays = [...Array.from({ length: 6 }, (_, index) => `blank-${index}`), ...Array.from({ length: 30 }, (_, index) => `Nov ${index + 1}`)];
  const calendarDays = view === "Día" ? ["Jue 12"] : view === "Mes" ? monthDays : weekDays;
  return <div className="nc-page nc-content-page"><PageTitle eyebrow="AGENDA · HUÁNUCO" title="La ciudad también se encuentra." description="Actividades y momentos para compartir en Huánuco." action={<DistrictPicker />} /><DemoNotice /><div className="nc-calendar-toolbar"><div className="nc-calendar-date"><CalendarDays /><strong>Noviembre 2026</strong></div><div className="nc-view-switch" role="tablist" aria-label="Vista de agenda">{["Día", "Semana", "Mes"].map((item) => <Button key={item} type="button" size="sm" variant={view === item ? "secondary" : "ghost"} role="tab" aria-selected={view === item} onClick={() => setView(item)}>{item}</Button>)}</div></div><div className={`nc-calendar-grid nc-calendar-grid--${view.toLowerCase()}`}>{calendarDays.map((day, index) => <div key={`${day}-${index}`} className={`nc-calendar-day${day.startsWith("blank-") ? " is-blank" : ""}`}><span>{day.startsWith("blank-") ? "" : day}</span>{day === "Jue 12" && events.map((event) => <Link key={event.id} to="/publicacion/$postId" params={{ postId: event.id }} className="nc-calendar-event"><i />{event.title}</Link>)}</div>)}</div><div className="nc-agenda-list"><SectionHeading title="Próximamente" />{events.length ? events.map((event) => <PostCard key={event.id} post={event} />) : <EmptyState title="No hay eventos en este distrito" description="Elige todos los distritos para ver actividades de demostración." />}</div><p className="nc-caveat">Las fechas y actividades de esta agenda son ejemplos, no convocatorias confirmadas.</p></div>;
}

const mapFilters = categories.filter((category) => ["alertas", "transito", "obras", "comunidad"].includes(category.slug));

export function MapPage() {
  const [filter, setFilter] = useState("Todo");
  const [selected, setSelected] = useState("");
  const { district } = useCityDistrict();
  const mapItems = filterPostsByDistrict(posts.filter((post) => mapFilters.some((category) => category.slug === post.category) && (filter === "Todo" || post.category === filter)), district);
  return <div className="nc-page nc-content-page nc-map-page"><PageTitle eyebrow="MAPA · HUÁNUCO" title="Huánuco, desde otra perspectiva." description="Explora información ciudadana por tema y distrito." action={<DistrictPicker />} /><div className="nc-map-demo-banner"><MapIcon /><span><strong>Mapa ilustrativo</strong><small>No muestra ubicaciones verificadas ni incidencias reales.</small></span><span className="nc-map-demo-pill">DEMOSTRACIÓN</span></div><div className="nc-map-layout"><section className="nc-map-visual" aria-label="Mapa ilustrativo de la ciudad, no a escala"><div className="nc-map-canvas"><span className="nc-map-river" /><span className="nc-canvas-road nc-canvas-road--a" /><span className="nc-canvas-road nc-canvas-road--b" /><span className="nc-canvas-road nc-canvas-road--c" /><span className="nc-canvas-road nc-canvas-road--d" /><span className="nc-map-place nc-map-place--one">HUÁNUCO</span><span className="nc-map-place nc-map-place--two">AMARILIS</span><span className="nc-map-place nc-map-place--three">PILLCO MARCA</span>{mapItems.slice(0, 5).map((item, index) => <button key={item.id} type="button" className={`nc-map-marker nc-map-marker--${index + 1}${selected === item.id ? " is-selected" : ""}`} aria-label={`Ver ejemplo: ${item.title}`} onClick={() => setSelected(item.id)}><CategoryIcon name={getCategory(item.category)?.icon ?? "map-pin"} /></button>)}<span className="nc-map-scale">ESQUEMA ILUSTRATIVO · NO A ESCALA</span></div><div className="nc-map-legend"><span><i className="nc-legend-mark nc-legend-mark--coral" />Avisos de ejemplo</span><span><i className="nc-legend-mark nc-legend-mark--cyan" />Comunidad</span><span><i className="nc-legend-mark nc-legend-mark--lime" />Movilidad</span></div></section><aside className="nc-map-results"><div className="nc-map-filter-list"><Button type="button" size="sm" variant={filter === "Todo" ? "default" : "outline"} onClick={() => setFilter("Todo")}>Todo</Button>{mapFilters.map((item) => <Button key={item.slug} type="button" size="sm" variant={filter === item.slug ? "default" : "outline"} onClick={() => setFilter(item.slug)}><CategoryIcon name={item.icon} />{item.shortTitle}</Button>)}</div><div className="nc-map-list-head"><strong>{mapItems.length} elementos</strong><span>Solo demostración</span></div><div className="nc-map-list">{mapItems.length ? mapItems.map((item) => <button key={item.id} type="button" className={`nc-map-item${selected === item.id ? " is-selected" : ""}`} onClick={() => setSelected(item.id)}><span className="nc-map-item-icon"><CategoryIcon name={getCategory(item.category)?.icon ?? "map-pin"} /></span><span><strong>{item.title}</strong><small><MapPin />{item.district} · Ejemplo</small></span><ArrowRight /></button>) : <EmptyState title="Sin elementos en esta zona" description="Prueba todos los distritos." />}</div><Button asChild variant="outline" className="nc-map-report"><Link to="/reportar"><MapPin />Reportar una incidencia</Link></Button></aside></div></div>;
}

export function ReportPage() {
  const [submitted, setSubmitted] = useState(false);
  const [consent, setConsent] = useState(false);
  const [mapLocationSelected, setMapLocationSelected] = useState(false);
  function submitReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
  }
  if (submitted) return <div className="nc-page nc-content-page nc-report-page"><div className="nc-report-success"><span><Check /></span><p className="nc-eyebrow">REPORTE DE DEMOSTRACIÓN</p><h1>Gracias por ayudar a cuidar tu ciudad.</h1><p>Este envío es solo una simulación. No se guardó ni se publicó ningún dato.</p><div className="nc-success-actions"><Button type="button" variant="default" onClick={() => setSubmitted(false)}>Enviar otro reporte</Button><Button asChild variant="outline"><Link to="/">Volver al inicio</Link></Button></div></div></div>;
  return <div className="nc-page nc-content-page nc-report-page"><PageTitle eyebrow="COMUNIDAD · HUÁNUCO" title="Tu ciudad también se construye con tu voz." description="Comparte una situación de tu zona. Los reportes no se publican automáticamente." /><div className="nc-report-layout"><form className="nc-report-form" onSubmit={submitReport}><div className="nc-form-section-heading"><span>01</span><div><h2>¿Qué está pasando?</h2><p>Cuéntanos lo esencial para ubicar el caso.</p></div></div><div className="nc-form-grid"><label className="nc-form-field"><span>Categoría <b>*</b></span><select required defaultValue=""><option value="" disabled>Elige una categoría</option>{categories.filter((item) => ["transito", "obras", "agua", "electricidad", "comunidad", "seguridad"].includes(item.slug)).map((category) => <option key={category.slug} value={category.shortTitle}>{category.shortTitle}</option>)}</select></label><label className="nc-form-field"><span>Distrito <b>*</b></span><select required defaultValue=""><option value="" disabled>Elige un distrito</option>{["Huánuco", "Amarilis", "Pillco Marca"].map((name) => <option key={name}>{name}</option>)}</select></label><label className="nc-form-field nc-form-field--full"><span>Calle o referencia <b>*</b></span><Input required placeholder="Ej. cerca del parque principal" /></label><div className="nc-form-field nc-form-field--full"><span>Ubicación en el mapa <small>OPCIONAL</small></span><Button type="button" variant="outline" className="nc-location-button" onClick={() => setMapLocationSelected(!mapLocationSelected)}><MapPin />{mapLocationSelected ? "Ubicación de demostración seleccionada" : "Seleccionar ubicación de demostración"}<span>{mapLocationSelected ? <Check /> : <ArrowRight />}</span></Button><small className="nc-location-help">Sin ubicación real ni servicio de mapas activo.</small></div><label className="nc-form-field nc-form-field--full"><span>Descripción <b>*</b></span><Textarea required minLength={15} placeholder="Describe la situación con el mayor detalle posible..." /></label><label className="nc-form-field"><span>Fecha aproximada</span><Input type="date" /></label><label className="nc-form-field"><span>Hora aproximada</span><Input type="time" /></label></div><div className="nc-form-section-heading nc-form-section-heading--second"><span>02</span><div><h2>Un poco más de contexto</h2><p>Opcional; no se almacena en esta demostración.</p></div></div><label className="nc-form-field nc-upload-field"><span>Fotografía <small>OPCIONAL</small></span><Input type="file" accept="image/*" /><small>Imagen opcional · hasta 10 MB</small></label><label className="nc-consent"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} required /><span>Entiendo que este formulario es una demostración y no enviaré información personal. <b>*</b></span></label><div className="nc-report-submit"><Button type="submit" disabled={!consent}>Enviar reporte de demostración<ArrowRight /></Button><span><ShieldAlert />Tu reporte no se publicará automáticamente.</span></div></form><aside className="nc-report-aside"><div className="nc-report-aside-top"><span><Sparkles /></span><p className="nc-eyebrow">PARTICIPA</p><h3>Una ciudad mejor empieza por escuchar.</h3><p>La información compartida ayuda a entender los temas que importan en cada barrio.</p></div><div className="nc-report-aside-note"><TriangleAlert /><p>Esta versión es de demostración. Tus respuestas no se envían ni se guardan.</p></div><Link to="/categoria/$slug" params={{ slug: "comunidad" }} className="nc-text-link">Ver reportes de la comunidad<ArrowRight /></Link></aside></div></div>;
}

export function PrivacyPage() {
  return <div className="nc-page nc-content-page nc-privacy-page"><PageTitle eyebrow="NEXOCIUDAD · INFORMACIÓN" title="Privacidad y datos." description="Información clara sobre esta versión pública de demostración." /><div className="nc-privacy-copy"><DemoNotice /><h2>Una experiencia de demostración</h2><p>Esta versión de NexoCiudad no requiere una cuenta para explorar el contenido. Los formularios visibles solo simulan un envío: no transmiten ni almacenan la información ingresada.</p><h2>Contenido y fuentes</h2><p>Las publicaciones de muestra están identificadas como demostración y no se atribuyen a entidades públicas, empresas o medios reales. No representan alertas, servicios en vivo ni incidencias confirmadas.</p><h2>Contacto</h2><p>Para consultas sobre NexoCiudad, escribe a <a href="mailto:hola@nexociudad.pe">hola@nexociudad.pe</a>.</p></div></div>;
}