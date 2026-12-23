import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { CircleAlert, CircleCheck, Flag, Info } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { formatDay, formatMoment } from "@/lib/calendar";
import {
  closingPhrase,
  jobKinds,
  jobModalities,
  jobPlace,
  jobSectors,
  jobValidity,
  NOT_STATED,
  reportJob,
  reportReasons,
  type Job,
} from "@/lib/jobs";
import { ApiError } from "@/lib/nexociudad-api";
import { sectionCrumb } from "@/lib/seo";

import { Breadcrumbs } from "./breadcrumbs";
import { ApplyLink, SoonTag } from "./jobs-page";

export function JobDetailPage({ job }: { job: Job }) {
  const expired = jobValidity(job) === "expired";
  const closing = job.closes_at
    ? job.closes_time
      ? formatMoment(job.closes_at)
      : formatDay(job.closes_on ?? "")
    : NOT_STATED;
  const facts: [string, string | null][] = [
    ["Institución o empresa", job.employer],
    ["Código", job.external_id],
    ["Lugar", jobPlace(job)],
    ["Modalidad", job.modality && jobModalities[job.modality]],
    ["Remuneración", job.salary],
    ["Tipo de contrato", job.contract_type],
    ["Vacantes", job.vacancies === null ? null : String(job.vacancies)],
    ["Formación", job.education],
    ["Experiencia", job.experience],
    ["Publicada por la fuente", job.posted_on && formatDay(job.posted_on)],
  ];
  return (
    <article className="nc-page nc-content-page nc-detail-page">
      <Breadcrumbs
        crumbs={[sectionCrumb("empleos"), { name: job.title, path: `/empleo/${job.slug}` }]}
      />
      <div className="nc-detail-main">
        <div className="nc-detail-kicker">
          <span>
            {jobKinds[job.kind]} · {jobSectors[job.sector]}
          </span>
          <SoonTag job={job} />
        </div>
        <h1>{job.title}</h1>
        <p className="nc-detail-summary">{job.summary}</p>
        <section className="nc-job-apply" aria-label="Postulación">
          <div>
            <span>Cierre</span>
            <strong>{closing}</strong>
            {job.closes_at && <small>{closingPhrase(job.closes_at)}</small>}
          </div>
          {expired ? (
            <p role="status">Esta convocatoria ya venció.</p>
          ) : (
            <div className="nc-job-actions">
              <ApplyLink job={job} />
              <Button asChild variant="outline">
                <a href={job.source_url} target="_blank" rel="noopener noreferrer">
                  Ver convocatoria original
                  <span className="sr-only"> (se abre en otra pestaña)</span>
                </a>
              </Button>
            </div>
          )}
        </section>
        <div className="nc-detail-body">
          <h2>Requisitos</h2>
          {job.requirements.length > 0 ? (
            <ul className="nc-job-requirements">
              {job.requirements.map((item, index) => (
                <li key={index}>{item}</li>
              ))}
            </ul>
          ) : (
            <p>{NOT_STATED}</p>
          )}
          <h2>Datos de la convocatoria</h2>
          <dl className="nc-tour-practical">
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value || NOT_STATED}</dd>
              </div>
            ))}
          </dl>
          <p className="nc-tour-notice">
            <Info aria-hidden="true" />
            <span>
              Fuente: {job.source?.name ?? job.employer}
              {job.verified_on && `, comprobada el ${formatDay(job.verified_on)}`}. NexoCiudad no
              recibe postulaciones ni currículums. Las bases pueden cambiar: confírmalas en la
              fuente.
            </span>
          </p>
          <ReportJob slug={job.slug} />
        </div>
      </div>
    </article>
  );
}

function ReportJob({ slug }: { slug: string }) {
  const [open, setOpen] = useState(false);
  // Un reintento del mismo aviso no lo duplica.
  const [token] = useState(() => crypto.randomUUID());
  const send = useMutation({
    mutationFn: (form: FormData) =>
      reportJob({
        token,
        slug,
        reason: String(form.get("reason") ?? ""),
        detail: String(form.get("detail") ?? ""),
      }),
  });
  if (send.isSuccess) {
    return (
      <p className="nc-tour-notice" role="status">
        <CircleCheck aria-hidden="true" />
        Gracias. El equipo revisará esta convocatoria en su fuente.
      </p>
    );
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    send.mutate(new FormData(event.currentTarget));
  }
  return (
    <div className="nc-job-report">
      <Button
        type="button"
        variant="outline"
        aria-expanded={open}
        aria-controls="nc-aviso-convocatoria"
        onClick={() => setOpen(!open)}
      >
        <Flag aria-hidden="true" />
        Reportar una convocatoria vencida o sospechosa
      </Button>
      <form id="nc-aviso-convocatoria" className="nc-report-form" hidden={!open} onSubmit={submit}>
        <label className="nc-form-field">
          <span>
            ¿Qué ocurre? <b>*</b>
          </span>
          <select name="reason" required defaultValue="">
            <option value="" disabled>
              Elige una opción
            </option>
            {Object.entries(reportReasons).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="nc-form-field">
          <span>
            Cuéntanos más <small>OPCIONAL</small>
          </span>
          <Textarea name="detail" rows={3} maxLength={500} />
          <small>No escribas tu nombre, teléfono ni otros datos personales.</small>
        </label>
        {send.error && (
          <p className="nc-job-error" role="alert">
            <CircleAlert aria-hidden="true" />
            {send.error instanceof ApiError
              ? send.error.message
              : "No pudimos enviar el aviso. Inténtalo de nuevo."}
          </p>
        )}
        <Button type="submit" disabled={send.isPending}>
          {send.isPending ? "Enviando…" : "Enviar aviso"}
        </Button>
      </form>
    </div>
  );
}
