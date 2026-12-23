import { useRef, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useHydrated } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Check, ShieldAlert, Store } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useReportImages } from "@/hooks/use-report-images";
import { catalogsQuery } from "@/lib/city-catalogs";
import { businessTypes, submitBusiness, toLink } from "@/lib/commerce";
import { ApiError, getApiConfig } from "@/lib/nexociudad-api";
import { uploadReportImage } from "@/lib/report-images";
import { Field } from "./cultural-form-page";
import { FollowUpLink } from "./follow-up-page";
import { ReportImagesField } from "./report-images-field";
import { PageTitle } from "./shared";

const message = (error: unknown) =>
  error instanceof ApiError
    ? error.message
    : "No pudimos enviarlo. Revisa tu conexión e inténtalo de nuevo: no se duplicará.";

const Back = ({ asButton = false }: { asButton?: boolean }) => {
  const link = (
    <Link
      to="/categoria/$slug"
      params={{ slug: "comercio" }}
      className={asButton ? undefined : "nc-back-link"}
    >
      <ArrowLeft />
      Volver a Comercio
    </Link>
  );
  return asButton ? (
    <Button asChild variant="outline">
      {link}
    </Button>
  ) : (
    link
  );
};

/** Solicitud para aparecer en el directorio. Llega al equipo en privado. */
export function BusinessFormPage({ type }: { type?: string | undefined }) {
  const isAvailable = getApiConfig() !== undefined;
  const catalogs = useQuery({ ...catalogsQuery, enabled: isAvailable });
  // El servidor ya tiene los distritos y el navegador aún no: así pintan lo mismo.
  const hydrated = useHydrated();
  const photos = useReportImages();
  const [accepted, setAccepted] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState<{ token: string; failed: number }>();
  // Se reutiliza al reintentar: si el primer envío llegó, la base no crea otro.
  const clientToken = useRef<string>(undefined);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    // «962-000 000» y «962 000 000» son el mismo número.
    const number = (name: string) =>
      text(name)
        .replace(/[^\d+]+/g, " ")
        .trim();
    clientToken.current ??= crypto.randomUUID();
    setPending(true);
    setError("");
    try {
      await submitBusiness({
        clientToken: clientToken.current,
        name: text("business"),
        type: text("type"),
        districtSlug: text("district"),
        address: text("address"),
        phone: number("phone"),
        whatsapp: number("whatsapp"),
        hours: text("hours"),
        social: toLink(text("social")),
        description: text("description"),
        contact: { name: text("contact"), phone: number("contactPhone") },
        publishConsent: accepted,
        privacyAccepted: accepted,
      });
      let failed = 0;
      for (const image of photos.images) {
        try {
          await uploadReportImage(clientToken.current, image);
        } catch {
          failed += 1;
        }
      }
      setSent({ token: clientToken.current, failed });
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
          <p className="nc-eyebrow">NEGOCIO · RECIBIDO</p>
          <h1>Gracias. Vamos a comprobarlo.</h1>
          <p>
            Tu negocio queda en revisión y no se publica automáticamente. El equipo puede llamar o
            visitar para confirmar los datos. Tu contacto no se publica.
          </p>
          {sent.failed > 0 && (
            <p role="alert">
              {sent.failed === 1
                ? "La imagen no se pudo subir."
                : "Algunas imágenes no se subieron."}{" "}
              Los datos sí llegaron.
            </p>
          )}
          <FollowUpLink token={sent.token} />
          <Back asButton />
        </div>
      </div>
    );

  const options = hydrated ? catalogs.data : undefined;
  return (
    <div className="nc-page nc-content-page nc-report-page">
      <Back />
      <PageTitle
        eyebrow="COMERCIO · FICHA GRATUITA"
        title="Registra tu negocio."
        description="El equipo comprueba los datos antes de publicar la ficha."
      />
      <div className="nc-report-layout">
        <form className="nc-report-form nc-cultural-form" onSubmit={(event) => void submit(event)}>
          <fieldset disabled={pending}>
            <legend className="nc-form-legend">
              <Store aria-hidden="true" />
              El negocio
            </legend>
            <div className="nc-form-grid">
              <Field label="Nombre del negocio" required full>
                <Input name="business" required minLength={2} maxLength={120} />
              </Field>
              <Field label="Categoría" required>
                <select
                  name="type"
                  required
                  defaultValue={type && type in businessTypes ? type : ""}
                >
                  <option value="" disabled>
                    Elige una categoría
                  </option>
                  {Object.entries(businessTypes).map(([value, name]) => (
                    <option key={value} value={value}>
                      {name}
                    </option>
                  ))}
                </select>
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
              <Field label="Dirección" required full>
                <Input name="address" required minLength={3} maxLength={200} />
              </Field>
              <Field label="Teléfono del negocio" required>
                <Input
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  required
                  minLength={6}
                  maxLength={20}
                />
              </Field>
              <Field label="WhatsApp">
                <Input name="whatsapp" type="tel" inputMode="tel" minLength={9} maxLength={20} />
              </Field>
              <Field label="Horario" required full>
                <Input
                  name="hours"
                  required
                  minLength={3}
                  maxLength={200}
                  placeholder="Ej. lunes a sábado de 9:00 a 20:00"
                />
              </Field>
              <Field label="Facebook, Instagram o TikTok" full>
                <Input name="social" inputMode="url" maxLength={290} placeholder="facebook.com/…" />
              </Field>
              <Field label="Descripción breve" required full>
                <Textarea
                  name="description"
                  required
                  minLength={15}
                  maxLength={300}
                  rows={3}
                  placeholder="Qué vendes o qué servicio das."
                />
              </Field>
            </div>
          </fieldset>
          <fieldset disabled={pending}>
            <legend className="nc-form-legend">Foto del negocio (opcional)</legend>
            <ReportImagesField
              photos={photos}
              disabled={pending}
              notice="Solo fotos tuyas o con permiso."
            />
          </fieldset>
          <fieldset disabled={pending}>
            <legend className="nc-form-legend">Tu contacto</legend>
            <p className="nc-form-help">Solo lo ve el equipo. Nunca se publica.</p>
            <div className="nc-form-grid">
              <Field label="Nombre" required>
                <Input name="contact" required minLength={2} maxLength={80} autoComplete="name" />
              </Field>
              <Field label="Teléfono de contacto" required>
                <Input
                  name="contactPhone"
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
              checked={accepted}
              onChange={(event) => setAccepted(event.target.checked)}
            />
            <span>
              Autorizo a publicar los datos y las fotos del negocio si el equipo lo aprueba, y leí
              la <Link to="/privacidad">política de privacidad</Link>.
            </span>
          </label>
          {error && (
            <p className="nc-report-error" role="alert">
              {error}
            </p>
          )}
          <div className="nc-report-submit">
            <Button type="submit" disabled={!accepted || pending || !options || photos.preparing}>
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
