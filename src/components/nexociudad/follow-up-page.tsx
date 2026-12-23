import { useEffect, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Copy, SearchX, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatMoment } from "@/lib/calendar";
import {
  answerParticipation,
  followUpPath,
  followUpQuery,
  followUpStatuses,
  kindInfo,
  readToken,
  type FollowUp,
} from "@/lib/community";
import { ApiError } from "@/lib/nexociudad-api";
import { StatusPath } from "./community-page";
import { ContentStatus, EmptyState, PageTitle } from "./shared";

/** El código va detrás de «#»: el navegador no lo envía al servidor ni a otros sitios. */
export function FollowUpLink({ token }: { token: string }) {
  const [message, setMessage] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/seguimiento#${token}`);
      setMessage("Enlace copiado. Guárdalo en un lugar seguro.");
    } catch {
      setMessage("No se pudo copiar. Abre el enlace y guárdalo en tus favoritos.");
    }
  }
  return (
    <div className="nc-follow-link">
      <strong>Guarda tu enlace de seguimiento</strong>
      <p>
        Es la única forma de ver cómo va y de responder si el equipo te pregunta algo. No lo
        compartas: quien lo tenga puede ver el estado de tu envío.
      </p>
      <div>
        <Button type="button" variant="outline" onClick={() => void copy()}>
          <Copy aria-hidden="true" />
          Copiar enlace
        </Button>
        {/* Carga completa: así ningún servicio de medición llega a ver el código. */}
        <Link to="/seguimiento" hash={token} reloadDocument className="nc-text-link">
          Ver el seguimiento
          <ArrowRight aria-hidden="true" />
        </Link>
      </div>
      <p role="status">{message}</p>
    </div>
  );
}

export function FollowUpPage() {
  const [token, setToken] = useState<string>();
  const [invalid, setInvalid] = useState(false);
  const participation = useQuery(followUpQuery(token));

  useEffect(() => {
    const read = () => setToken(readToken(window.location.hash));
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = readToken(String(new FormData(event.currentTarget).get("code")));
    setInvalid(!found);
    if (found) setToken(found);
  }

  return (
    <div className="nc-page nc-content-page nc-follow-page">
      <PageTitle
        title="Cómo va lo que enviaste"
        description="Consulta el estado de tu reporte, idea, aviso o corrección. No necesitas una cuenta."
      />
      {token && <ContentStatus content={participation} />}
      {participation.data && token && (
        <FollowUpView
          participation={participation.data}
          token={token}
          onAnswered={() => void participation.refetch()}
        />
      )}
      {participation.data === null && (
        <EmptyState
          heading="h2"
          title="No encontramos ningún envío con ese enlace"
          description="Comprueba que lo copiaste completo."
          icon={<SearchX />}
        />
      )}
      {!participation.data && (
        <form className="nc-report-form nc-follow-form" onSubmit={search}>
          <label className="nc-form-field">
            <span>Tu enlace o código de seguimiento</span>
            <Input
              name="code"
              required
              autoComplete="off"
              aria-invalid={invalid}
              aria-describedby="ayuda-codigo"
            />
            <small id="ayuda-codigo" role={invalid ? "alert" : undefined}>
              {invalid
                ? "Ese código no está completo. Copia el enlace entero."
                : "Lo recibiste al terminar el envío. Si lo perdiste, no podemos recuperarlo."}
            </small>
          </label>
          <Button type="submit">Consultar</Button>
        </form>
      )}
    </div>
  );
}

function FollowUpView({
  participation,
  token,
  onAnswered,
}: {
  participation: FollowUp;
  token: string;
  onAnswered: () => void;
}) {
  const status = followUpStatuses[participation.status];
  const step = (followUpPath as readonly string[]).indexOf(participation.status);
  return (
    <section className="nc-report-form nc-follow-view" aria-labelledby="estado-envio">
      <p className="nc-eyebrow">
        {kindInfo[participation.kind].name} · {participation.topic}
      </p>
      <h2 id="estado-envio">{status.name}</h2>
      <p>
        {status.text} Lo enviaste el {formatMoment(participation.created_at)}.
      </p>
      {step >= 0 && (
        <StatusPath
          steps={followUpPath.map((name) => followUpStatuses[name].name)}
          current={step}
        />
      )}
      {participation.response && (
        <p>
          <strong>Respuesta del equipo:</strong> {participation.response}
        </p>
      )}
      {participation.public_slug && (
        <Link
          to="/comunidad/$slug"
          params={{ slug: participation.public_slug }}
          className="nc-text-link"
        >
          Ver el resumen público
          <ArrowRight aria-hidden="true" />
        </Link>
      )}
      {participation.messages.length > 0 && (
        <>
          <h3>Mensajes</h3>
          <ul className="nc-follow-messages">
            {participation.messages.map((message) => (
              <li key={message.at} className={message.from_team ? "is-team" : ""}>
                <strong>{message.from_team ? "Equipo de NexoCiudad" : "Tú"}</strong>
                <small>{formatMoment(message.at)}</small>
                <p>{message.body}</p>
              </li>
            ))}
          </ul>
        </>
      )}
      {participation.awaiting_info && <AnswerForm token={token} onAnswered={onAnswered} />}
    </section>
  );
}

function AnswerForm({ token, onAnswered }: { token: string; onAnswered: () => void }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = String(new FormData(event.currentTarget).get("body")).trim();
    setPending(true);
    setError("");
    try {
      await answerParticipation(token, body);
      onAnswered();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "No pudimos enviar tu respuesta. Revisa tu conexión e inténtalo de nuevo.",
      );
      setPending(false);
    }
  }
  return (
    <form className="nc-follow-answer" onSubmit={send}>
      <label className="nc-form-field">
        <span>
          Tu respuesta <b>*</b>
        </span>
        <Textarea name="body" required minLength={5} maxLength={1000} rows={3} />
        <small>Solo la lee el equipo. No incluyas datos de otras personas.</small>
      </label>
      {error && (
        <p className="nc-report-error" role="alert">
          <TriangleAlert aria-hidden="true" /> {error}
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? "Enviando…" : "Enviar respuesta"}
      </Button>
    </form>
  );
}
