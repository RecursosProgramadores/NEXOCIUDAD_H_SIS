import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Check,
  Clock,
  Handshake,
  Info,
  Landmark,
  Mail,
  Megaphone,
  Wrench,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  contactChannels,
  contactError,
  contactFormReady,
  contactSchema,
  contactTopics,
  submitContactMessage,
  type ContactField,
  type ContactTopic,
} from "@/lib/contact";
import { PageTitle } from "./shared";
import { WhatsappIcon } from "./whatsapp";

const cards: { topic: ContactTopic; icon: LucideIcon; text: string }[] = [
  { topic: "informacion", icon: Info, text: "Dudas sobre NexoCiudad o lo que publicamos." },
  { topic: "fuentes", icon: Landmark, text: "Entidades que quieren compartir o precisar datos." },
  { topic: "alianzas", icon: Handshake, text: "Proyectos con medios, aulas y colectivos." },
  { topic: "publicidad", icon: Megaphone, text: "Espacios de marca, siempre señalados." },
  { topic: "soporte", icon: Wrench, text: "Algo no carga o no funciona en la web." },
];

export function ContactPage() {
  const ready = contactFormReady();
  const [topic, setTopic] = useState<ContactTopic | "">("");
  const form = useRef<HTMLDivElement>(null);

  function choose(next: ContactTopic) {
    setTopic(next);
    form.current?.scrollIntoView({ block: "start" });
    form.current?.querySelector<HTMLElement>("#contacto-name")?.focus({ preventScroll: true });
  }

  return (
    <div className="nc-page nc-content-page nc-contact">
      <PageTitle
        eyebrow="NEXOCIUDAD · CONTACTO"
        title="Contáctanos"
        description="Elige un tema y escribe al equipo de NexoCiudad."
      />

      <section aria-labelledby="contacto-temas">
        <h2 id="contacto-temas">¿Sobre qué quieres hablar?</h2>
        <ul className="nc-contact-topics">
          {cards.map(({ topic: key, icon: Icon, text }) => {
            const content = (
              <>
                <Icon aria-hidden="true" />
                <strong>{contactTopics[key]}</strong>
                <span>{text}</span>
              </>
            );
            return (
              <li key={key}>
                {ready ? (
                  <button type="button" aria-pressed={topic === key} onClick={() => choose(key)}>
                    {content}
                  </button>
                ) : (
                  <div>{content}</div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <div className="nc-contact-body">
        <section ref={form} className="nc-contact-form" aria-labelledby="contacto-formulario">
          <h2 id="contacto-formulario">Escríbenos</h2>
          <ContactForm ready={ready} topic={topic} onTopic={setTopic} />
        </section>
        <Channels />
      </div>
    </div>
  );
}

type Errors = Partial<Record<ContactField, string>>;
const order: ContactField[] = ["name", "email", "topic", "message", "privacy"];

function ContactForm({
  ready,
  topic,
  onTopic,
}: {
  ready: boolean;
  topic: ContactTopic | "";
  onTopic: (topic: ContactTopic | "") => void;
}) {
  const [errors, setErrors] = useState<Errors>({});
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState("");
  const [sent, setSent] = useState(false);
  const token = useRef<string>(undefined);
  const success = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (sent) success.current?.focus();
  }, [sent]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || pending) return;
    const element = event.currentTarget;
    const data = new FormData(element);
    const parsed = contactSchema.safeParse({
      name: data.get("name"),
      email: data.get("email"),
      topic,
      message: data.get("message"),
      privacy: data.get("privacy") === "on",
    });
    setFailure("");
    if (!parsed.success) {
      const found = parsed.error.flatten().fieldErrors;
      setErrors(Object.fromEntries(order.map((name) => [name, found[name]?.[0]])));
      const first = order.find((name) => found[name]);
      element.querySelector<HTMLElement>(`#contacto-${first}`)?.focus();
      return;
    }
    setErrors({});
    token.current ??= crypto.randomUUID();
    setPending(true);
    try {
      await submitContactMessage({
        ...parsed.data,
        clientToken: token.current,
        trap: String(data.get("nc_extra") ?? ""),
      });
      setSent(true);
    } catch (error) {
      setFailure(contactError(error));
    } finally {
      setPending(false);
    }
  }

  if (sent)
    return (
      <div className="nc-contact-sent" role="status" tabIndex={-1} ref={success}>
        <Check aria-hidden="true" />
        <p>
          Recibimos tu mensaje. El equipo de NexoCiudad lo revisará y responderá por el canal
          indicado.
        </p>
      </div>
    );

  const clear = (name: ContactField) =>
    errors[name] && setErrors((current) => ({ ...current, [name]: undefined }));
  const props = (name: ContactField) => ({
    id: `contacto-${name}`,
    name,
    "aria-required": true,
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `contacto-${name}-error` : undefined,
  });

  return (
    <>
      {!ready && (
        <div className="nc-contact-notice">
          <p>
            <strong>Este formulario todavía no recibe mensajes.</strong> Mientras lo activamos,
            puedes usar estas opciones:
          </p>
          <ul>
            <li>
              <Link to="/reportar" search={{ tipo: "correccion" }}>
                Corregir un dato
              </Link>
            </li>
            <li>
              <Link to="/reportar">Enviar un reporte</Link>
            </li>
            <li>
              <Link to="/comercio/registrar">Registrar un negocio</Link>
            </li>
          </ul>
        </div>
      )}
      <form noValidate onSubmit={(event) => void submit(event)} aria-busy={pending}>
        <fieldset disabled={!ready || pending}>
          <legend className="sr-only">Tu mensaje. Todos los campos son obligatorios.</legend>
          <Field name="name" label="Nombre" error={errors.name}>
            <Input
              {...props("name")}
              autoComplete="name"
              maxLength={80}
              onChange={() => clear("name")}
            />
          </Field>
          <Field name="email" label="Correo" error={errors.email}>
            <Input
              {...props("email")}
              type="email"
              inputMode="email"
              autoComplete="email"
              maxLength={254}
              onChange={() => clear("email")}
            />
          </Field>
          <Field name="topic" label="Asunto" error={errors.topic} full>
            <select
              {...props("topic")}
              value={topic}
              onChange={({ target }) => {
                onTopic(target.value as ContactTopic);
                clear("topic");
              }}
            >
              <option value="" disabled>
                Elige un asunto
              </option>
              {Object.entries(contactTopics).map(([value, name]) => (
                <option key={value} value={value}>
                  {name}
                </option>
              ))}
            </select>
          </Field>
          <Field name="message" label="Mensaje" error={errors.message} full>
            <Textarea
              {...props("message")}
              rows={6}
              maxLength={2000}
              onChange={() => clear("message")}
            />
          </Field>
          <div className="nc-contact-trap" aria-hidden="true">
            <label>
              No llenes este campo
              <input name="nc_extra" tabIndex={-1} autoComplete="off" />
            </label>
          </div>
          <div className="nc-contact-privacy">
            <label>
              <input type="checkbox" {...props("privacy")} onChange={() => clear("privacy")} />
              <span>
                Leí y acepto la <Link to="/privacidad">política de privacidad</Link>.
              </span>
            </label>
            <FieldError name="privacy" error={errors.privacy} />
          </div>
        </fieldset>
        {failure && (
          <p className="nc-report-error" role="alert">
            {failure}
          </p>
        )}
        <Button type="submit" disabled={!ready || pending}>
          {pending ? "Enviando…" : "Enviar mensaje"}
          <ArrowRight aria-hidden="true" />
        </Button>
        <p className="nc-contact-use">
          Usamos tu nombre y tu correo solo para responderte. No los publicamos.
        </p>
      </form>
    </>
  );
}

function Field({
  name,
  label,
  error,
  full = false,
  children,
}: {
  name: ContactField;
  label: string;
  error: string | undefined;
  full?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`nc-form-field${full ? " nc-form-field--full" : ""}`}>
      <label htmlFor={`contacto-${name}`}>{label}</label>
      {children}
      <FieldError name={name} error={error} />
    </div>
  );
}

const FieldError = ({ name, error }: { name: ContactField; error: string | undefined }) =>
  error ? (
    <p className="nc-contact-error" id={`contacto-${name}-error`}>
      {error}
    </p>
  ) : null;

function Channels() {
  const { email, whatsapp, hours } = contactChannels();
  const pending = <span>Canal pendiente de configuración</span>;
  return (
    <section className="nc-contact-channels" aria-labelledby="contacto-canales">
      <h2 id="contacto-canales">Canales oficiales</h2>
      <dl>
        <div>
          <dt>
            <Mail aria-hidden="true" />
            Correo
          </dt>
          <dd>{email ? <a href={`mailto:${email}`}>{email}</a> : pending}</dd>
        </div>
        <div>
          <dt>
            <WhatsappIcon />
            WhatsApp
          </dt>
          <dd>
            {whatsapp ? (
              <a href={whatsapp} target="_blank" rel="noopener noreferrer">
                Abrir el chat<span className="sr-only"> de WhatsApp en otra pestaña</span>
              </a>
            ) : (
              pending
            )}
          </dd>
        </div>
        {hours && (
          <div>
            <dt>
              <Clock aria-hidden="true" />
              Horario de atención
            </dt>
            <dd>{hours}</dd>
          </div>
        )}
      </dl>
      <p>
        NexoCiudad informa y no atiende emergencias. Los números oficiales están al final de esta
        página.
      </p>
    </section>
  );
}
