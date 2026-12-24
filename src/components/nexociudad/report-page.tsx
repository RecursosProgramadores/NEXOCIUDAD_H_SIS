// Formulario de participación: reporte, idea, aviso o corrección. Sus piezas están en `report/`.
import { useQuery } from "@tanstack/react-query";
import { Link, useHydrated } from "@tanstack/react-router";
import { ArrowRight, ShieldAlert } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useReportImages } from "@/hooks/use-report-images";
import { track } from "@/lib/analytics";
import { catalogsQuery } from "@/lib/city-catalogs";
import {
  directoryTopics,
  kindFromParam,
  regionDistrictsQuery,
  submitParticipation,
  toMoment,
  topicsQuery,
  type ReportSearch,
} from "@/lib/community";
import { getApiConfig } from "@/lib/nexociudad-api";
import { uploadReportImage, type ReportImage } from "@/lib/report-images";
import { isSecurityTopic } from "@/lib/security";
import { ReportImagesField } from "./report-images-field";
import { ReportAside } from "./report/aside";
import { copies, friendlyMessage } from "./report/copy";
import { ContactFields, DistrictField, KindPicker, TopicField } from "./report/fields";
import { LocationField, type Location } from "./report/location-field";
import { PowerNotice, SecurityNotice } from "./report/notices";
import { ReportSent } from "./report/report-sent";
import { powerTopics } from "./report/topics";
import { UploadProgress } from "./report/upload-progress";
import { uploadFailure, type FailedImage, type Progressing } from "./report/uploads";
import { PageTitle } from "./shared";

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
  const [progress, setProgress] = useState<Progressing>();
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
      <ReportSent
        kind={kind}
        token={sentToken}
        savedPhotos={savedPhotos}
        progress={progress}
        failed={failed}
        onRetry={() => void retryImages()}
        onRestart={startNewReport}
      />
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
          <KindPicker
            kind={kind}
            disabled={pending}
            onChange={(value) => {
              setKind(value);
              setTopic("");
            }}
          />
          <div className="nc-form-section-heading">
            <span>1</span>
            <div>
              <h2>{copy.heading}</h2>
              <p>Cuéntanos lo esencial para ubicar el caso.</p>
            </div>
          </div>
          <div className="nc-form-grid">
            <TopicField
              topics={kindTopics}
              topic={topic}
              placeholder={placeholder("Elige una categoría")}
              onChange={setTopic}
            />
            <DistrictField
              active={options?.districts}
              provinces={provinces}
              initial={distrito}
              placeholder={placeholder("Elige un distrito")}
            />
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
          <ContactFields />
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
        <ReportAside />
      </div>
    </div>
  );
}
