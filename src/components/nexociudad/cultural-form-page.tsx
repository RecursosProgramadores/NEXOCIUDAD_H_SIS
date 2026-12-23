import { useRef, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useHydrated } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Check, Drum, ShieldAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useReportImages } from "@/hooks/use-report-images";
import { track } from "@/lib/analytics";
import { catalogsQuery } from "@/lib/city-catalogs";
import { submitCulturalActivity } from "@/lib/community";
import { fromLima } from "@/lib/lima-time";
import { ApiError, getApiConfig } from "@/lib/nexociudad-api";
import { uploadReportImage } from "@/lib/report-images";
import { FollowUpLink } from "./follow-up-page";
import { ReportImagesField } from "./report-images-field";
import { PageTitle } from "./shared";

const message = (error: unknown) =>
  error instanceof ApiError
    ? error.message
    : "No pudimos enviarlo. Revisa tu conexión e inténtalo de nuevo: no se duplicará.";

/** Registro ciudadano de una cuadrilla o actividad cultural. Llega al equipo en privado. */
export function CulturalFormPage() {
  const isAvailable = getApiConfig() !== undefined;
  const catalogs = useQuery({ ...catalogsQuery, enabled: isAvailable });
  // El servidor ya tiene los distritos y el navegador aún no: así pintan lo mismo.
  const hydrated = useHydrated();
  const photos = useReportImages();
  const [privacy, setPrivacy] = useState(false);
  const [publish, setPublish] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState<{ token: string; photos: number; failed: number }>();
  // Se reutiliza al reintentar: si el primer envío llegó, la base no crea otro.
  const clientToken = useRef<string>(undefined);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    const contact = { name: text("name"), phone: text("phone") };
    const date = text("date");
    if (!date) {
      setError("Indica la fecha de la presentación.");
      return;
    }
    clientToken.current ??= crypto.randomUUID();
    setPending(true);
    setError("");
    try {
      await submitCulturalActivity({
        clientToken: clientToken.current,
        districtSlug: text("district"),
        groupName: text("group"),
        organizer: text("organizer"),
        startsAt: fromLima(date, text("time") || "12:00"),
        startPoint: text("start"),
        route: text("route"),
        endPoint: text("end"),
        description: text("description"),
        publishConsent: publish,
        privacyAccepted: privacy,
        contact,
      });
      let saved = 0;
      let failed = 0;
      for (const image of photos.images) {
        try {
          await uploadReportImage(clientToken.current, image);
          saved += 1;
        } catch {
          failed += 1;
        }
      }
      setSent({ token: clientToken.current, photos: saved, failed });
      track("agenda_register");
      window.scrollTo({ top: 0 });
    } catch (caught) {
      setError(message(caught));
    } finally {
      setPending(false);
    }
  }

  if (sent)
    return (
      <div className="nc-page nc-content-page nc-report-page">
        <div className="nc-report-success" role="status">
          <span>
            <Check />
          </span>
          <p className="nc-eyebrow">ACTIVIDAD CULTURAL · RECIBIDA</p>
          <h1>Gracias. El equipo la revisará.</h1>
          <p>
            No se publica automáticamente. Una persona comprobará la fecha, el lugar y la fuente, y
            puede escribirte para confirmar. Tu contacto no se publica.
          </p>
          {sent.photos > 0 && (
            <p>
              {sent.photos === 1
                ? "Recibimos 1 imagen. Solo la verá el equipo que revisa."
                : `Recibimos ${sent.photos} imágenes. Solo las verá el equipo que revisa.`}
            </p>
          )}
          {sent.failed > 0 && (
            <p role="alert">
              {sent.failed === 1
                ? "1 imagen no se pudo subir. El registro sí llegó."
                : `${sent.failed} imágenes no se pudieron subir. El registro sí llegó.`}
            </p>
          )}
          <FollowUpLink token={sent.token} />
          <Button asChild variant="outline">
            <Link to="/agenda">
              <ArrowLeft />
              Volver a la agenda
            </Link>
          </Button>
        </div>
      </div>
    );

  const options = hydrated ? catalogs.data : undefined;
  return (
    <div className="nc-page nc-content-page nc-report-page">
      <Link to="/agenda" className="nc-back-link">
        <ArrowLeft />
        Volver a la agenda
      </Link>
      <PageTitle
        eyebrow="AGENDA · REGISTRO CIUDADANO"
        title="Registrar una cuadrilla o actividad cultural."
        description="Cuéntanos quién se presenta, cuándo y por dónde pasa. El equipo lo revisa antes de publicar nada."
      />
      <div className="nc-report-layout">
        <form className="nc-report-form nc-cultural-form" onSubmit={submit}>
          <fieldset disabled={pending}>
            <legend className="nc-form-legend">
              <Drum aria-hidden="true" />
              La actividad
            </legend>
            <div className="nc-form-grid">
              <Field label="Nombre de la cuadrilla o actividad" required full>
                <Input name="group" required minLength={3} maxLength={120} />
              </Field>
              <Field label="Persona u organización que organiza" required>
                <Input name="organizer" required minLength={3} maxLength={120} />
              </Field>
              <Field label="Distrito" required>
                <select name="district" required defaultValue="">
                  <option value="" disabled>
                    {options ? "Elige un distrito" : "Cargando…"}
                  </option>
                  {options?.districts.map((district) => (
                    <option key={district.slug} value={district.slug}>
                      {district.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Fecha" required>
                <Input name="date" type="date" required />
              </Field>
              <Field label="Hora de inicio" help="Hora de Perú.">
                <Input name="time" type="time" />
              </Field>
              <Field label="Punto de inicio" required full>
                <Input
                  name="start"
                  required
                  minLength={3}
                  maxLength={200}
                  placeholder="Ej. la plaza o la iglesia donde empieza"
                />
              </Field>
              <Field label="Recorrido" help="Calles por las que pasa, en orden." full>
                <Textarea name="route" maxLength={600} rows={3} />
              </Field>
              <Field label="Punto final" full>
                <Input name="end" maxLength={200} />
              </Field>
              <Field label="Descripción" required full>
                <Textarea
                  name="description"
                  required
                  minLength={20}
                  maxLength={2000}
                  rows={4}
                  placeholder="Historia de la cuadrilla, qué se presenta y para quién es. Sin datos de otras personas."
                />
              </Field>
            </div>
          </fieldset>
          <fieldset disabled={pending}>
            <legend className="nc-form-legend">Afiche o foto (opcional)</legend>
            <ReportImagesField
              photos={photos}
              disabled={pending}
              notice="Solo imágenes propias o con permiso, sin rostros de menores ni documentos. Las ve el equipo para comprobar la actividad."
            />
          </fieldset>
          <fieldset disabled={pending}>
            <legend className="nc-form-legend">Tu contacto</legend>
            <p className="nc-form-help">
              Solo lo ve el equipo para confirmar los datos. Nunca se publica.
            </p>
            <div className="nc-form-grid">
              <Field label="Nombre" required>
                <Input name="name" required minLength={2} maxLength={120} autoComplete="name" />
              </Field>
              <Field label="Teléfono" required>
                <Input
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  required
                  minLength={6}
                  maxLength={20}
                  autoComplete="tel"
                />
              </Field>
            </div>
          </fieldset>
          <label className="nc-consent">
            <input
              type="checkbox"
              checked={publish}
              onChange={(event) => setPublish(event.target.checked)}
            />
            <span>
              Autorizo a NexoCiudad a publicar la actividad (nombre, fecha, lugar, recorrido y
              descripción) si el equipo la aprueba.
            </span>
          </label>
          <label className="nc-consent">
            <input
              type="checkbox"
              checked={privacy}
              onChange={(event) => setPrivacy(event.target.checked)}
            />
            <span>
              Leí la <Link to="/privacidad">política de privacidad</Link>.
            </span>
          </label>
          {error && (
            <p className="nc-report-error" role="alert">
              {error}
            </p>
          )}
          <div className="nc-report-submit">
            <Button
              type="submit"
              disabled={!privacy || !publish || pending || !options || photos.preparing}
            >
              {pending ? "Enviando…" : "Enviar para revisión"}
              <ArrowRight />
            </Button>
            <span>
              <ShieldAlert />
              No se publicará automáticamente.
            </span>
          </div>
        </form>
      </div>
    </div>
  );
}

export function Field({
  label,
  required = false,
  full = false,
  help,
  children,
}: {
  label: string;
  required?: boolean;
  full?: boolean;
  help?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={`nc-form-field${full ? " nc-form-field--full" : ""}`}>
      <span>
        {label} {required && <b>*</b>}
      </span>
      {children}
      {help && <small>{help}</small>}
    </label>
  );
}
