import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { MapPin, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  filterByCategory,
  filterByDistrict,
  searchItems,
  searchWords,
  steadyOrder,
  type CityItem,
  type LoadedContent,
} from "@/lib/city-content";
import { analyticsIds, measures } from "@/lib/analytics";
import { contactChannels, contactFormReady } from "@/lib/contact";
import { ALL_DISTRICTS } from "@/lib/district-choice";
import { facilitiesQuery } from "@/lib/health";
import { normalizeText } from "@/lib/nexociudad-data";
import { MeasurementChoice } from "./consent";
import {
  CategoryGrid,
  CategoryIcon,
  ContentStatus,
  EmptyState,
  ItemLink,
  PageTitle,
  PostCard,
  SearchForm,
  SectionHeading,
  useCatalogs,
  useCityContent,
  useCityDistrict,
} from "./shared";

function ItemList({
  items,
  ready,
  title,
  description,
  heading = "h3",
}: {
  items: CityItem[];
  /** Falso mientras carga o si falló: entonces no se afirma que no hay nada. */
  ready: boolean;
  title: string;
  description: string;
  /** `h2` cuando ningún título de sección va antes de la lista. */
  heading?: "h2" | "h3";
}) {
  if (items.length)
    return items.map((item) => (
      <PostCard key={`${item.type}-${item.ref}`} item={item} heading={heading} />
    ));
  return ready ? <EmptyState heading={heading} title={title} description={description} /> : null;
}

export function ServicesPage({ initial }: { initial?: LoadedContent }) {
  const { categories } = useCatalogs();
  const { district } = useCityDistrict();
  const content = useCityContent(initial);
  const services = filterByDistrict(content.data ?? [], district)
    .filter((item) => item.type === "service")
    .sort((a, b) => a.title.localeCompare(b.title, "es"));
  return (
    <div className="nc-page nc-content-page">
      <PageTitle
        eyebrow="HUÁNUCO · SERVICIOS"
        title="Servicios para el día a día."
        description="Agua, electricidad, clima y trámites, reunidos en un solo lugar."
      />
      <div className="nc-explore-group-list">
        <CategoryGrid items={categories.filter((category) => category.group === "Servicios")} />
      </div>
      <div className="nc-agenda-list">
        <SectionHeading title="Directorio de servicios" />
        <ContentStatus content={content} />
        <ItemList
          items={services}
          ready={content.data !== undefined}
          title="Aún no hay servicios publicados"
          description="Aquí aparecerán horarios, requisitos y contactos verificados por el equipo."
        />
      </div>
    </div>
  );
}

export function CategoryPage({ slug, initial }: { slug: string; initial?: LoadedContent }) {
  const category = useCatalogs().getCategory(slug);
  const { district } = useCityDistrict();
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("Todo");
  const content = useCityContent(initial);
  if (!category)
    return (
      <div className="nc-page nc-content-page">
        <PageTitle
          eyebrow="CATEGORÍA"
          title="No encontramos este tema."
          description="Explora las categorías para encontrar otra sección de Huánuco."
        />
        <CategoryGrid />
      </div>
    );
  const inCategory = filterByCategory(content.data ?? [], slug);
  const results = filterByDistrict(inCategory, district)
    .filter((item) =>
      normalizeText(`${item.title} ${item.summary} ${item.district ?? ""}`).includes(
        normalizeText(query),
      ),
    )
    .filter((item) => kind === "Todo" || item.kind === kind);
  const kinds = ["Todo", ...new Set(inCategory.map((item) => item.kind))];
  return (
    <div className="nc-page nc-content-page">
      <PageTitle
        eyebrow={`${category.group.toUpperCase()} · HUÁNUCO`}
        title={category.title}
        description={category.description}
      />
      <h2 className="sr-only">Publicaciones y servicios</h2>
      <ContentStatus content={content} />
      <div className="nc-list-tools">
        <label className="nc-list-search">
          <Search />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={`Buscar en ${category.shortTitle.toLowerCase()}...`}
            aria-label={`Buscar en ${category.shortTitle}`}
          />
        </label>
        <div className="nc-filter-chips" role="group" aria-label="Filtrar por tipo">
          {kinds.map((item) => (
            <Button
              key={item}
              type="button"
              size="sm"
              variant={kind === item ? "default" : "outline"}
              aria-pressed={kind === item}
              onClick={() => setKind(item)}
            >
              {item}
            </Button>
          ))}
        </div>
      </div>
      {content.data && (
        <div className="nc-results-count">
          {results.length} {results.length === 1 ? "resultado" : "resultados"}
          <span>Publicado y vigente</span>
        </div>
      )}
      <div className="nc-post-list nc-post-list--wide">
        <ItemList
          items={results}
          ready={content.data !== undefined}
          title={inCategory.length ? "No hay resultados con estos filtros" : "Aún no hay contenido"}
          description={
            inCategory.length
              ? "Prueba otro término o elige todos los distritos."
              : "Aquí aparecerá lo que publique el equipo de NexoCiudad sobre este tema."
          }
        />
      </div>
    </div>
  );
}

export function SearchPage({
  query: initialQuery,
  initial,
}: {
  query: string;
  initial?: LoadedContent;
}) {
  const [query, setQuery] = useState(initialQuery);
  const content = useCityContent(initial);
  const { district, setDistrict } = useCityDistrict();
  const { categories } = useCatalogs();
  const facilities = useQuery(facilitiesQuery);
  const found = useMemo(
    () => searchItems([...(content.data ?? []), ...(facilities.data ?? [])], query, categories),
    [content.data, facilities.data, query, categories],
  );
  const results = filterByDistrict(found, district);
  const elsewhere = found.length - results.length;
  const everywhere = district === ALL_DISTRICTS;
  // «¿Qué está pasando?» no nombra un tema: se responde con lo último del lugar.
  const asking = searchWords(query).length === 0;
  const latest = asking
    ? filterByDistrict(steadyOrder(content.data ?? []), district)
        .filter(({ type }) => type !== "place" && type !== "service")
        .sort((a, b) => Number(b.district === district) - Number(a.district === district))
        .slice(0, 6)
    : [];
  return (
    <div className="nc-page nc-content-page">
      <PageTitle
        eyebrow="BÚSQUEDA · HUÁNUCO"
        title="Encuentra lo que buscas."
        description="Explora publicaciones y temas de la ciudad."
      />
      <SearchForm className="nc-results-search">
        <Search aria-hidden="true" />
        <Input
          name="q"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Busca noticias, servicios, eventos…"
          aria-label="Buscar contenido"
        />
        <Button type="submit" variant="default">
          Buscar
        </Button>
      </SearchForm>
      <ContentStatus content={content} />
      {!asking && content.data && (
        <div className="nc-results-count nc-results-place">
          <p role="status">
            {results.length} {results.length === 1 ? "resultado" : "resultados"}{" "}
            <span>
              para «{query.trim()}» {everywhere ? "en todos los distritos" : `en ${district}`}
            </span>
          </p>
          {elsewhere > 0 && (
            <button type="button" onClick={() => setDistrict(ALL_DISTRICTS)}>
              Ver {elsewhere} más en otros distritos
            </button>
          )}
        </div>
      )}
      {latest.length > 0 && (
        <section className="nc-results-latest">
          <SectionHeading title={`Lo último en ${everywhere ? "Huánuco" : district}`} />
          <div className="nc-post-list nc-post-list--wide">
            {latest.map((item) => (
              <PostCard key={`${item.type}-${item.ref}`} item={item} />
            ))}
          </div>
        </section>
      )}
      {asking && <SectionHeading title="Busca por tema" />}
      <div className="nc-post-list nc-post-list--wide">
        {!asking ? (
          <ItemList
            items={results}
            ready={content.data !== undefined}
            heading="h2"
            title="No encontramos coincidencias"
            description="Prueba con otras palabras o elige todos los distritos."
          />
        ) : (
          <CategoryGrid />
        )}
      </div>
    </div>
  );
}

const measuringWith = () =>
  [
    (analyticsIds.ga || analyticsIds.gtm) && "Google Analytics",
    analyticsIds.clarity && "Microsoft Clarity",
  ]
    .filter(Boolean)
    .join(" y ");

export function PrivacyPage() {
  const { email, whatsapp } = contactChannels();
  return (
    <div className="nc-page nc-content-page nc-privacy-page">
      <PageTitle
        eyebrow="NEXOCIUDAD · INFORMACIÓN"
        title="Privacidad y datos."
        description="Qué guardamos cuando participas, para qué y por cuánto tiempo."
      />
      <div className="nc-privacy-copy">
        <h2>Leer NexoCiudad</h2>
        <p>No necesitas una cuenta ni dejar datos para explorar el contenido.</p>
        <h2>Cuando envías un reporte, una idea, un aviso o una corrección</h2>
        <p>
          Guardamos el tipo, la categoría, el distrito, la calle o referencia, la descripción y, si
          los agregas, la fecha del hecho, tu ubicación y tus datos de contacto. Dejar tu nombre y
          tu teléfono es opcional. No incluyas datos de otras personas.
        </p>
        <h2>Cuando registras un negocio o una actividad</h2>
        <p>
          Guardamos los datos que se publicarán, como nombre, dirección, horario, fecha o recorrido,
          y aparte tu nombre y tu teléfono. Lo primero solo se publica si lo autorizas y el equipo
          lo aprueba. Tu contacto personal no se publica.
        </p>
        {contactFormReady() && (
          <>
            <h2>Cuando nos escribes desde Contacto</h2>
            <p>
              Guardamos tu nombre, tu correo, el asunto y el mensaje para responderte. Solo los ven
              quienes moderan o administran, y se borran 90 días después de atenderlo.
            </p>
          </>
        )}
        <h2>Para qué los usamos</h2>
        <p>
          Para comprobar lo que envías y, si hace falta, escribirte o llamarte. Tu contacto solo lo
          ven quienes moderan o administran. Lo demás lo ve además quien verifica y, si es una idea
          o un aviso, quien edita.
        </p>
        <p>
          Tu descripción y tu contacto no se publican. Si se aprueba, el equipo escribe un resumen
          sin tus datos. Solo sale en el mapa si alguien comprobó que el punto es una vía o un lugar
          público.
        </p>
        <p>
          Un reporte de seguridad nunca se publica con su punto exacto. Si lo derivamos a una
          autoridad, no le entregamos tu contacto sin preguntarte antes.
        </p>
        <h2>Tu enlace de seguimiento</h2>
        <p>
          Al terminar te damos un enlace con un código único. Permite ver el estado y responder al
          equipo, pero no muestra tu descripción ni tu contacto. No lo compartas. No podemos
          recuperarlo si lo pierdes.
        </p>
        <h2>Las fotos de tu reporte</h2>
        <p>
          Son opcionales: hasta 5 en JPG, PNG o WebP. No subas rostros, placas, documentos ni
          información sensible. Tu navegador reduce cada foto antes de enviarla, y nosotros la
          guardamos en WebP con un nombre al azar y sin los datos ocultos del archivo, como el
          lugar, la fecha o el teléfono con que se tomó.
        </p>
        <p>
          Sirven para comprobar el reporte. Una persona del equipo las revisa; ninguna foto se da
          por cierta ni se publica automáticamente. Solo pueden verlas quienes moderan, verifican o
          administran NexoCiudad, con enlaces que vencen en 60 segundos, y queda registrado quién
          las abrió. Tú tampoco podrás verlas ni cambiarlas después de enviarlas.
        </p>
        <h2>Cuánto tiempo</h2>
        <p>
          Borramos tus datos de contacto 90 días después de cerrar el caso o de derivarlo a una
          autoridad. Lo que enviaste y el historial de decisiones se conservan sin esos datos.
        </p>
        <p>
          Si tu negocio se publica, el equipo puede guardar un contacto para mantener la ficha al
          día. Se conserva hasta que pidas que lo borremos.
        </p>
        <p>
          Las fotos también se borran 90 días después de cerrar o derivar el caso. Si el equipo
          marca una como no válida o sensible, se borra a los 7 días. La limpieza se hace una vez al
          día.
        </p>
        <h2>Protección contra abusos</h2>
        <p>
          Para limitar los envíos repetidos guardamos, durante unos dos días, un código derivado de
          tu conexión. No guardamos tu dirección IP con el reporte.
        </p>
        <h2>Lo que se guarda en tu navegador</h2>
        <p>
          El distrito que eliges, cómo prefieres el menú y las animaciones, qué secciones ya
          abriste, el último pronóstico del clima y tu decisión sobre la medición de visitas. No
          salen de tu navegador y puedes borrarlos desde su configuración.
        </p>
        <h2>El mapa y tu ubicación</h2>
        <p>
          Al abrir el mapa, tu navegador pide las imágenes del fondo a OpenStreetMap, que recibe tu
          dirección IP como cualquier sitio que visitas. No le enviamos tu ubicación ni tus
          reportes.
        </p>
        <p>
          Tu ubicación solo se usa si pulsas el botón y das permiso. En los directorios sirve para
          ordenar por cercanía y no se guarda. En un reporte se guarda con el resto de lo que
          envías.
        </p>
        <h2>Otros servicios que recibe tu navegador</h2>
        <p>Al usarlos, cada uno recibe tu dirección IP:</p>
        <ul>
          <li>Google Fonts, por la tipografía de todas las páginas.</li>
          <li>
            Open-Meteo, por el pronóstico. Le pedimos el centro del distrito, no tu ubicación.
          </li>
          <li>Google Maps, solo si pulsas «Cómo llegar». Le enviamos el destino.</li>
          {whatsapp && (
            <li>WhatsApp, solo si abres el chat. Lo que escribas ahí queda en ese servicio.</li>
          )}
        </ul>
        <h2>Fotos y videos de los lugares</h2>
        <p>
          Algunas fotos se cargan desde Wikimedia Commons, que también recibe tu dirección IP. Los
          videos son de YouTube y solo te conectas con ese servicio si pulsas para reproducirlos.
        </p>
        <h2>Dónde se guardan</h2>
        <p>
          En Supabase, el servicio de base de datos que usa NexoCiudad, en servidores ubicados en
          Estados Unidos. La empresa que aloja la web también recibe tu dirección IP al visitarla.
        </p>
        <h2 id="medicion">Medición de visitas</h2>
        <MeasurementChoice />
        {measures() && (
          <p>
            Si aceptas, usamos {measuringWith()} para contar visitas y acciones, como abrir una
            fuente o el mapa. Pueden guardar cookies y reciben tu dirección IP. No les enviamos tu
            nombre, correo, teléfono, reportes ni lo que buscas, y no medimos el seguimiento de tus
            reportes. No los usamos para publicidad.
          </p>
        )}
        {analyticsIds.clarity && (
          <p>
            Microsoft Clarity también registra cómo se recorre la página, con todos los textos
            ocultos. Recibe la dirección completa, que en el buscador incluye las palabras buscadas.
          </p>
        )}
        <h2 id="fuentes">Contenido y fuentes</h2>
        <p>
          Cada publicación indica su fuente y si está verificada. Los cierres de calle provienen de
          reportes que revisa el equipo o de fuentes oficiales, y pueden cambiar en cualquier
          momento.
        </p>
        <h2 id="tus-datos">Tus datos y contacto</h2>
        <p>
          Para consultar, corregir o borrar tus datos o tus fotos, o por cualquier otra duda,
          escríbenos desde <Link to="/contacto">Contacto</Link>
          {email && (
            <>
              {" "}
              o a <a href={`mailto:${email}`}>{email}</a>
            </>
          )}
          . Indica la calle y la fecha del reporte para poder encontrarlo.
        </p>
      </div>
    </div>
  );
}
