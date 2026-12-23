import { useRef, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useHydrated } from "@tanstack/react-router";
import {
  ArrowRight,
  Check,
  Lightbulb,
  MapPin,
  Megaphone,
  PencilLine,
  ShieldAlert,
  Sparkles,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { useReportImages } from "@/hooks/use-report-images";
import { track } from "@/lib/analytics";
import { PENDING_CITIZEN } from "@/lib/alerts";
import { catalogsQuery } from "@/lib/city-catalogs";
import {
  directoryTopics,
  kindFromParam,
  kindInfo,
  participationKinds,
  regionDistrictsQuery,
  submitParticipation,
  toMoment,
  topicsQuery,
  type ParticipationInput,
  type ParticipationKind,
  type ReportSearch,
} from "@/lib/community";
import { ApiError, getApiConfig } from "@/lib/nexociudad-api";
import { uploadReportImage, type ReportImage } from "@/lib/report-images";
import { POWER_WARNING, reportChannel } from "@/lib/power";
import { isSecurityTopic, topicHelp } from "@/lib/security";
import { FollowUpLink } from "./follow-up-page";
import { ReportImagesField } from "./report-images-field";
import { PageTitle } from "./shared";

type Location = NonNullable<ParticipationInput["location"]>;

type KindCopy = {
  icon: LucideIcon;
  hint: string;
  heading: string;
  reference: string;
  referenceExample: string;
  description: string;
  /** Sin fecha, el formulario no la pide. */
  date?: [day: string, hour: string];
  submit: string;
  again: string;
};
const copies: Record<ParticipationKind, KindCopy> = {
  report: {
    icon: TriangleAlert,
    hint: "Calles, basura, cortes, alumbrado…",
    heading: "¿Qué está pasando?",
    reference: "Calle o referencia",
    referenceExample: "Ej. cerca del parque principal",
    description: "Describe la situación, sin nombres ni datos de otras personas...",
    date: ["Fecha aproximada", "Hora aproximada"],
    submit: "Enviar reporte",
    again: "Enviar otro reporte",
  },
  idea: {
    icon: Lightbulb,
    hint: "Parques, ciclovías, cultura, ferias…",
    heading: "¿Qué te gustaría mejorar?",
    reference: "Calle o referencia",
    referenceExample: "Ej. parque del barrio, toda la avenida",
    description: "Cuenta tu idea y a quién ayudaría...",
    submit: "Enviar idea",
    again: "Enviar otra idea",
  },
  notice: {
    icon: Megaphone,
    hint: "Reuniones, campañas, talleres…",
    heading: "¿Qué quieres anunciar?",
    reference: "Calle o lugar de la actividad",
    referenceExample: "Ej. local comunal, plazuela",
    description: "Qué se hará, para quién es y quién lo organiza...",
    date: ["Fecha de la actividad", "Hora de inicio"],
    submit: "Enviar aviso",
    again: "Enviar otro aviso",
  },
  correction: {
    icon: PencilLine,
    hint: "Algo vencido, cambiado o equivocado",
    heading: "¿Qué hay que corregir?",
    reference: "Contenido que hay que corregir",
    referenceExample: "Ej. el título de la publicación o del evento",
    description: "Qué dice ahora, qué debería decir y cómo lo sabes...",
    submit: "Enviar corrección",
    again: "Enviar otra corrección",
  },
};

function friendlyMessage(error: unknown) {
  return error instanceof ApiError
    ? error.message
    : "No pudimos enviarlo. Revisa tu conexión e inténtalo de nuevo: no se duplicará.";
}

type FailedImage = { image: ReportImage; message: string; canRetry: boolean };

/** El reporte ya está guardado: una foto que falla no lo anula. */
function uploadFailure(image: ReportImage, error: unknown): FailedImage {
  const known = error instanceof ApiError;
  return {
    image,
    message: known ? error.message : "Se cortó la conexión.",
    // 4xx: el servidor ya decidió que no la acepta y repetir daría lo mismo.
    canRetry: !known || error.status >= 500,
  };
}

export function ReportPage({ tipo, tema, contenido, distrito, referencia, ambito }: ReportSearch) {
  const isAvailable = getApiConfig() !== undefined;
  const catalogs = useQuery({
    ...catalogsQuery,
    enabled: isAvailable,
  });
  const topics = useQuery({ ...topicsQuery, enabled: isAvailable });
  const hydrated = useHydrated();
  const [kind, setKind] = useState(() => kindFromParam(tipo));
  const [topic, setTopic] = useState(tema ?? "");
  const [sentToken, setSentToken] = useState("");
  const copy = copies[kind];
  const isCorrection = kind === "correction";
  const region = useQuery({ ...regionDistrictsQuery, enabled: isAvailable && isCorrection });
  const [submitted, setSubmitted] = useState(false);
  const [consent, setConsent] = useState(false);
  const [location, setLocation] = useState<Location>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const photos = useReportImages();
  const [progress, setProgress] = useState<{ done: number; total: number }>();
  const [failed, setFailed] = useState<FailedImage[]>([]);
  const [savedPhotos, setSavedPhotos] = useState(0);
  // Se reutiliza al reintentar: si el primer envío sí llegó, la base no crea otro reporte.
  const clientToken = useRef<string>(undefined);

  function startNewReport() {
    clientToken.current = undefined;
    setConsent(false);
    setTopic("");
    setLocation(undefined);
    setSubmitted(false);
    photos.clear();
    setFailed([]);
    setSavedPhotos(0);
  }

  async function uploadImages(token: string, images: ReportImage[]) {
    const problems: FailedImage[] = [];
    setProgress({ done: 0, total: images.length });
    for (const [index, image] of images.entries()) {
      try {
        await uploadReportImage(token, image);
        setSavedPhotos((count) => count + 1);
      } catch (caught) {
        problems.push(uploadFailure(image, caught));
      }
      setProgress({ done: index + 1, total: images.length });
    }
    setFailed(problems);
    setProgress(undefined);
  }

  async function retryImages() {
    if (!clientToken.current) return;
    const kept = failed.filter((item) => !item.canRetry);
    await uploadImages(
      clientToken.current,
      failed.filter((item) => item.canRetry).map((item) => item.image),
    );
    if (kept.length) setFailed((current) => [...kept, ...current]);
  }

  async function submitReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    const contact = { name: text("name"), phone: text("phone") };
    if (contact.name && !contact.phone) {
      setError("Si dejas tu nombre, agrega también un teléfono.");
      return;
    }
    clientToken.current ??= crypto.randomUUID();
    const occurredAt = toMoment(kind, text("date"), text("time"));
    setPending(true);
    setError("");
    try {
      await submitParticipation({
        clientToken: clientToken.current,
        kind,
        topic,
        districtSlug: text("district"),
        reference: text("street"),
        description: text("description"),
        privacyAccepted: consent,
        contact,
        contentUrl: text("content"),
        ...(location && kind !== "correction" ? { location } : {}),
        ...(occurredAt ? { occurredAt } : {}),
      });
      if (photos.images.length) await uploadImages(clientToken.current, photos.images);
      setSentToken(clientToken.current);
      track("report_submit", { type: kind });
      setSubmitted(true);
      window.scrollTo({ top: 0 });
    } catch (caught) {
      setError(friendlyMessage(caught));
    } finally {
      setPending(false);
    }
  }

  if (submitted)
    return (
      <div className="nc-page nc-content-page nc-report-page">
        <div className="nc-report-success" role="status">
          <span>
            <Check />
          </span>
          <p className="nc-eyebrow">{kindInfo[kind].name.toUpperCase()} · RECIBIDO</p>
          <h1>Gracias por ayudar a cuidar tu ciudad.</h1>
          {kind === "report" && (
            <p>
              <strong>{PENDING_CITIZEN}.</strong>
            </p>
          )}
          <p>
            {kind === "correction"
              ? "El equipo de NexoCiudad la comprobará y corregirá el contenido si hace falta."
              : "El equipo de NexoCiudad lo revisará antes de publicar nada."}{" "}
            Si es una emergencia, llama al 105 (Policía) o al 116 (Bomberos).
          </p>
          {savedPhotos > 0 && (
            <p>
              {savedPhotos === 1
                ? "Recibimos 1 foto. Solo la verá el equipo que revisa."
                : `Recibimos ${savedPhotos} fotos. Solo las verá el equipo que revisa.`}
            </p>
          )}
          {sentToken && <FollowUpLink token={sentToken} />}
          {progress && <UploadProgress {...progress} />}
          {!progress && failed.length > 0 && (
            <div className="nc-report-error">
              <p>
                Tu envío está guardado, pero{" "}
                {failed.length === 1
                  ? "no pudimos agregar 1 foto"
                  : `faltan ${failed.length} fotos`}
                :
              </p>
              <ul>
                {failed.map((item) => (
                  <li key={item.image.id}>
                    «{item.image.original.name}»: {item.message}
                  </li>
                ))}
              </ul>
              {failed.some((item) => item.canRetry) && (
                <button type="button" onClick={() => void retryImages()}>
                  Reintentar las fotos
                </button>
              )}
            </div>
          )}
          <div className="nc-success-actions">
            <Button type="button" variant="default" onClick={startNewReport}>
              {copy.again}
            </Button>
            <Button asChild variant="outline">
              <Link to="/">Volver al inicio</Link>
            </Button>
          </div>
        </div>
      </div>
    );

  // El servidor puede tener ya las categorías y el navegador no: el primer dibujo debe coincidir.
  // Una corrección puede ser de cualquier distrito. Si esa lista falla, quedan los activos.
  const provinces = isCorrection ? region.data : undefined;
  const ready = hydrated && topics.data && !(isCorrection && region.isPending);
  const options = ready ? catalogs.data : undefined;
  const kindTopics = options
    ? (topics.data ?? []).filter(
        (item) =>
          item.kind === kind &&
          // Un negocio se registra con su propio formulario.
          item.slug !== "aviso-negocio" &&
          (!isCorrection || !ambito || directoryTopics[ambito].has(item.slug)),
      )
    : [];
  const isSecurity = kind === "report" && isSecurityTopic(topic);
  const placeholder = (ready: string) => (options || !isAvailable ? ready : "Cargando…");
  return (
    <div className="nc-page nc-content-page nc-report-page">
      <PageTitle
        eyebrow="COMUNIDAD · HUÁNUCO"
        title="Tu ciudad también se construye con tu voz."
        description="Tu información ayuda a entender y mejorar cada barrio de Huánuco. Nada se publica sin que lo revise una persona."
      />
      <div className="nc-report-layout">
        <form className="nc-report-form" onSubmit={submitReport}>
          <fieldset className="nc-kinds" disabled={pending}>
            <legend>¿Qué quieres enviar?</legend>
            {participationKinds.map((value) => {
              const Icon = copies[value].icon;
              return (
                <label key={value} className="nc-kind-option">
                  <input
                    type="radio"
                    name="kind"
                    value={value}
                    checked={kind === value}
                    onChange={() => {
                      setKind(value);
                      setTopic("");
                    }}
                  />
                  <Icon aria-hidden="true" />
                  <span>
                    <strong>{kindInfo[value].name}</strong>
                    <small>{copies[value].hint}</small>
                  </span>
                </label>
              );
            })}
          </fieldset>
          <div className="nc-form-section-heading">
            <span>1</span>
            <div>
              <h2>{copy.heading}</h2>
              <p>Cuéntanos lo esencial para ubicar el caso.</p>
            </div>
          </div>
          <div className="nc-form-grid">
            <label className="nc-form-field">
              <span>
                Categoría <b>*</b>
              </span>
              <select
                name="topic"
                required
                value={kindTopics.some(({ slug }) => slug === topic) ? topic : ""}
                onChange={(event) => setTopic(event.target.value)}
              >
                <option value="" disabled>
                  {placeholder("Elige una categoría")}
                </option>
                {kindTopics
                  .filter(({ slug }) => !isSecurityTopic(slug))
                  .map((item) => (
                    <option key={item.slug} value={item.slug}>
                      {item.label}
                    </option>
                  ))}
                {kindTopics.some(({ slug }) => isSecurityTopic(slug)) && (
                  <optgroup label="Seguridad ciudadana">
                    {kindTopics
                      .filter(({ slug }) => isSecurityTopic(slug))
                      .map((item) => (
                        <option key={item.slug} value={item.slug}>
                          {item.label}
                        </option>
                      ))}
                  </optgroup>
                )}
              </select>
            </label>
            <label className="nc-form-field">
              <span>
                Distrito <b>*</b>
              </span>
              {/* La clave evita que, al cambiar de lista, quede elegido un distrito que nadie eligió. */}
              <select
                key={`${options ? "lista" : "carga"}-${provinces ? "region" : "activos"}`}
                name="district"
                required
                defaultValue={
                  distrito &&
                  (provinces?.flatMap(({ districts }) => districts) ?? options?.districts)?.some(
                    ({ slug }) => slug === distrito,
                  )
                    ? distrito
                    : ""
                }
              >
                <option value="" disabled>
                  {placeholder("Elige un distrito")}
                </option>
                {options && provinces
                  ? provinces.map(({ name, districts }) => (
                      <optgroup key={name} label={name}>
                        {districts.map((district) => (
                          <option key={district.slug} value={district.slug}>
                            {district.name}
                          </option>
                        ))}
                      </optgroup>
                    ))
                  : options?.districts.map((district) => (
                      <option key={district.slug} value={district.slug}>
                        {district.name}
                      </option>
                    ))}
              </select>
            </label>
            {isSecurity && <SecurityNotice topic={topic} />}
            {kind === "report" && topic in powerTopics && <PowerNotice topic={topic} />}
            <label className="nc-form-field nc-form-field--full">
              <span>
                {copy.reference} <b>*</b>
              </span>
              <Input
                name="street"
                defaultValue={isCorrection ? referencia : undefined}
                required
                minLength={3}
                maxLength={200}
                placeholder={copy.referenceExample}
              />
            </label>
            {kind === "correction" ? (
              <label className="nc-form-field nc-form-field--full">
                <span>
                  Enlace de la página <small>OPCIONAL</small>
                </span>
                <Input
                  name="content"
                  defaultValue={contenido}
                  maxLength={500}
                  pattern="(https?://|/)\S*"
                  title="Un enlace que empiece por https:// o por /"
                  placeholder="https://"
                />
              </label>
            ) : (
              <LocationField location={location} onChange={setLocation} />
            )}
            <label className="nc-form-field nc-form-field--full">
              <span>
                Descripción <b>*</b>
              </span>
              <Textarea
                name="description"
                required
                minLength={15}
                maxLength={2000}
                placeholder={copy.description}
              />
            </label>
            {copy.date && (
              <>
                <label className="nc-form-field">
                  <span>{copy.date[0]}</span>
                  <Input name="date" type="date" />
                </label>
                <label className="nc-form-field">
                  <span>{copy.date[1]}</span>
                  <Input name="time" type="time" />
                </label>
              </>
            )}
          </div>
          <div className="nc-form-section-heading nc-form-section-heading--second">
            <span>2</span>
            <div>
              <h2>Fotos</h2>
              <p>Opcional. Ayudan a comprobar lo que pasa, pero no publican nada por sí solas.</p>
            </div>
          </div>
          <ReportImagesField photos={photos} disabled={pending} />
          <div className="nc-form-section-heading nc-form-section-heading--second">
            <span>3</span>
            <div>
              <h2>Tu contacto</h2>
              <p>Opcional. Solo lo ve el equipo y nunca se publica.</p>
            </div>
          </div>
          <div className="nc-form-grid">
            <label className="nc-form-field">
              <span>Nombre</span>
              <Input name="name" autoComplete="name" minLength={2} maxLength={80} />
            </label>
            <label className="nc-form-field">
              <span>Teléfono</span>
              <Input
                name="phone"
                type="tel"
                autoComplete="tel"
                pattern="\+?[0-9 ]{6,20}"
                title="Solo números y espacios, entre 6 y 20"
              />
            </label>
          </div>
          <label className="nc-consent">
            <input
              type="checkbox"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
              required
            />
            <span>
              He leído la <Link to="/privacidad">información de privacidad</Link> y acepto que
              NexoCiudad use estos datos para revisar lo que envío. <b>*</b>
            </span>
          </label>
          {!isAvailable && (
            <p className="nc-report-error" role="status">
              El envío todavía no está disponible en esta versión.
            </p>
          )}
          {(catalogs.error || topics.error) && (
            <p className="nc-report-error" role="alert">
              No pudimos cargar las categorías.{" "}
              <button
                type="button"
                onClick={() => {
                  void catalogs.refetch();
                  void topics.refetch();
                }}
              >
                Reintentar
              </button>
            </p>
          )}
          {error && (
            <p className="nc-report-error" role="alert">
              {error}
            </p>
          )}
          {progress && <UploadProgress {...progress} />}
          <div className="nc-report-submit">
            <Button type="submit" disabled={!consent || pending || !options || photos.preparing}>
              {pending ? "Enviando…" : copy.submit}
              <ArrowRight />
            </Button>
            <span>
              <ShieldAlert />
              No se publicará automáticamente.
            </span>
          </div>
        </form>
        <aside className="nc-report-aside">
          <div className="nc-report-aside-top">
            <span>
              <Sparkles />
            </span>
            <p className="nc-eyebrow">PARTICIPA</p>
            <h3>Una ciudad mejor empieza por escuchar.</h3>
            <ol className="nc-after-send">
              <li>Lo recibe el equipo, en privado.</li>
              <li>Una persona lo comprueba. Puede pedirte más información.</li>
              <li>Si se aprueba, publicamos un resumen sin tus datos.</li>
              <li>Con tu enlace de seguimiento ves cada paso.</li>
            </ol>
          </div>
          <div className="nc-report-aside-note">
            <TriangleAlert />
            <p>
              NexoCiudad no atiende emergencias. Ante un peligro inmediato, llama al 105 o al 116.
            </p>
          </div>
          <Link to="/categoria/$slug" params={{ slug: "comunidad" }} className="nc-text-link">
            Ver lo que ya se publicó
            <ArrowRight />
          </Link>
        </aside>
      </div>
    </div>
  );
}

/** Temas del formulario que atiende otra entidad. */
const powerTopics: Record<string, string> = {
  "corte-electricidad": "corte-inesperado",
  alumbrado: "alumbrado",
};

/** NexoCiudad no atiende averías: primero, el canal que sí las recibe. */
function PowerNotice({ topic }: { topic: string }) {
  const channel = reportChannel(powerTopics[topic] ?? "");
  return (
    <div className="nc-tour-notice nc-form-field--full" role="status">
      <TriangleAlert aria-hidden="true" />
      <span>
        Avisa primero a{" "}
        <a href={channel.url} target="_blank" rel="noreferrer">
          {channel.name}
          <span className="sr-only"> (en otra pestaña)</span>
        </a>{" "}
        o llama al <a href={`tel:${channel.phone.replace(/\s/g, "")}`}>{channel.phone}</a>.
        NexoCiudad no atiende averías: lo que envíes aquí es solo una referencia. {POWER_WARNING}
      </span>
    </div>
  );
}

/** Antes de escribir: a quién llamar y qué no hay que contar. */
function SecurityNotice({ topic }: { topic: string }) {
  const help = topicHelp(topic);
  return (
    <div className="nc-tour-notice nc-form-field--full nc-security-form-notice" role="status">
      <ShieldAlert aria-hidden="true" />
      <span>
        Si está pasando ahora, llama al <a href={`tel:${help.number}`}>{help.number}</a> (
        {help.text}). Este envío es privado y nadie lo atiende al momento.
        {topic === "desapariciones" &&
          " Denuncia primero en una comisaría: no hay que esperar 24 horas."}{" "}
        No escribas nombres, placas, teléfonos ni documentos, y no acuses a nadie. No reemplaza una
        denuncia.
      </span>
    </div>
  );
}

function UploadProgress({ done, total }: { done: number; total: number }) {
  const label = `Subiendo fotos: ${done} de ${total} listas`;
  return (
    <div className="nc-photos-progress">
      <p role="status">{label}. No cierres esta página.</p>
      <Progress value={(done / total) * 100} aria-label={label} />
    </div>
  );
}

function LocationField({
  location,
  onChange,
}: {
  location: Location | undefined;
  onChange: (location: Location | undefined) => void;
}) {
  const [status, setStatus] = useState<"idle" | "locating" | "failed">("idle");

  function toggle() {
    if (location) {
      onChange(undefined);
      return;
    }
    if (!("geolocation" in navigator)) {
      setStatus("failed");
      return;
    }
    setStatus("locating");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setStatus("idle");
        onChange({ latitude: coords.latitude, longitude: coords.longitude });
      },
      () => setStatus("failed"),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  return (
    <div className="nc-form-field nc-form-field--full">
      <span>
        Ubicación <small>OPCIONAL</small>
      </span>
      <Button
        type="button"
        variant="outline"
        className="nc-location-button"
        disabled={status === "locating"}
        onClick={toggle}
      >
        <MapPin />
        {location
          ? "Ubicación agregada. Pulsa para quitarla"
          : status === "locating"
            ? "Buscando tu ubicación…"
            : "Agregar mi ubicación actual"}
        <span>{location ? <Check /> : <ArrowRight />}</span>
      </Button>
      <small className="nc-location-help" role="status">
        {status === "failed"
          ? "No pudimos obtener tu ubicación. Puedes enviarlo solo con la referencia."
          : "Úsala solo si estás en el lugar del hecho. La ve el equipo, no el público."}
      </small>
    </div>
  );
}
