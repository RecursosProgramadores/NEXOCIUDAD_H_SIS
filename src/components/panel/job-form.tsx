import {
  useState,
  type FormEvent,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Save } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { jobKinds, jobModalities, jobSectors, NOT_STATED } from "@/lib/jobs";
import { sourceOptionsQuery } from "@/lib/panel/content";
import { errorMessage } from "@/lib/panel/errors";
import { toLimaInput } from "@/lib/panel/format";
import { readJobForm, registerJob, saveJob, type JobDetail } from "@/lib/panel/jobs";
import { territoryQuery } from "@/lib/panel/tourism";

import { ErrorNotice, ErrorText, Loading, Notice } from "./panel-states";

/** Al duplicar no se arrastra lo propio de la convocatoria anterior. */
const ownToEachCall = new Set([
  "external_id",
  "posted_on",
  "closes_on",
  "closes_time",
  "verified_on",
  "featured_position",
]);

const httpsOnly = {
  type: "url",
  required: true,
  maxLength: 2000,
  pattern: "https://.+",
  title: "Debe empezar por https://",
  placeholder: "https://",
} as const;

export function JobForm({
  row,
  template,
  readOnly = false,
  onDirty,
  onCreated,
}: {
  row?: JobDetail;
  template?: JobDetail;
  readOnly?: boolean;
  onDirty?: (dirty: boolean) => void;
  onCreated: (id: string) => void;
}) {
  const queryClient = useQueryClient();
  const sources = useQuery(sourceOptionsQuery);
  const territory = useQuery(territoryQuery);
  // Un reintento del mismo envío no crea otra oportunidad.
  const [token] = useState(() => crypto.randomUUID());
  const [duplicate, setDuplicate] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: async (form: FormData) => {
      if (!row) return registerJob(token, form);
      await saveJob(row, readJobForm(form));
      return undefined;
    },
    onSuccess: async (result) => {
      if (result?.duplicate) {
        setDuplicate(result.id);
        return;
      }
      toast.success(result ? "Borrador creado" : "Cambios guardados");
      onDirty?.(false);
      await queryClient.invalidateQueries({ queryKey: ["panel"] });
      if (result) onCreated(result.id);
    },
  });

  if (!sources.data || !territory.data) {
    const failed = [sources, territory].find((query) => query.error);
    return failed ? (
      <ErrorNotice error={failed.error} onRetry={() => void failed.refetch()} />
    ) : (
      <Loading />
    );
  }
  const usable = sources.data.filter(
    ({ id, status }) => status === "enabled" || id === row?.source_id,
  );
  if (usable.length === 0) {
    return (
      <Notice
        title="No hay fuentes habilitadas"
        description="Un administrador debe habilitar la fuente antes de registrar lo que publica."
      >
        <Button asChild variant="outline">
          <Link to="/panel/fuentes">Ver fuentes</Link>
        </Button>
      </Notice>
    );
  }

  const value = (name: keyof JobDetail): string => {
    const stored = row ? row[name] : ownToEachCall.has(name) ? undefined : template?.[name];
    if (stored === null || stored === undefined) return "";
    if (name === "closes_time") return String(stored).slice(0, 5);
    return Array.isArray(stored) ? stored.join("\n") : String(stored);
  };
  const today = toLimaInput(new Date().toISOString()).slice(0, 10);
  const sourceId = value("source_id");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setDuplicate(null);
    save.mutate(new FormData(event.currentTarget));
  }

  return (
    <form
      className="nc-panel-card nc-panel-form"
      onSubmit={submit}
      onChange={() => onDirty?.(true)}
      onReset={() => onDirty?.(false)}
    >
      <fieldset disabled={readOnly || save.isPending}>
        <legend className="sr-only">Datos de la oportunidad</legend>
        <h2>Fuente</h2>
        <Choice
          label="Fuente"
          name="source_id"
          required
          value={usable.some(({ id }) => id === sourceId) ? sourceId : ""}
          options={usable.map(({ id, name }): [string, string] => [id, name])}
        />
        <TextInput
          {...httpsOnly}
          label="Enlace de la convocatoria"
          name="source_url"
          defaultValue={value("source_url")}
          help="Debe ser del sitio web de la fuente."
        />
        <TextInput
          {...httpsOnly}
          label="Enlace para postular"
          name="application_url"
          defaultValue={value("application_url")}
          help="Cópialo tal como aparece en la fuente. Si no hay otro, repite el de la convocatoria."
        />
        <div className="nc-panel-pair">
          <TextInput
            label="Código de la convocatoria"
            name="external_id"
            maxLength={120}
            defaultValue={value("external_id")}
            placeholder="Ej. CAS 012-2026"
          />
          <TextInput
            label="Día en que comprobaste la fuente"
            name="verified_on"
            type="date"
            max={today}
            defaultValue={row ? value("verified_on") : template ? "" : today}
            help="Para aprobar debe ser de los últimos 7 días."
          />
        </div>

        <Section>Oportunidad</Section>
        <TextInput
          label="Título o puesto"
          name="title"
          required
          minLength={5}
          maxLength={160}
          defaultValue={value("title")}
        />
        <TextInput
          label="Institución o empresa"
          name="employer"
          required
          minLength={2}
          maxLength={160}
          defaultValue={value("employer")}
        />
        <div className="nc-panel-pair">
          <Choice
            label="Tipo"
            name="kind"
            required
            value={value("kind")}
            options={Object.entries(jobKinds)}
          />
          <Choice
            label="Sector"
            name="sector"
            required
            value={value("sector")}
            options={Object.entries(jobSectors)}
          />
        </div>
        <Area
          label="Descripción breve"
          name="summary"
          required
          minLength={10}
          maxLength={600}
          rows={3}
          defaultValue={value("summary")}
          help="Con tus palabras: no copies el anuncio completo."
        />

        <Section>Lo que indica la fuente</Section>
        <p className="nc-panel-help">
          Deja vacío lo que la fuente no diga. En la web saldrá «{NOT_STATED}».
        </p>
        <Area
          label="Requisitos"
          name="requirements"
          rows={5}
          maxLength={6000}
          defaultValue={value("requirements")}
          help="Uno por línea."
        />
        <Area
          label="Formación"
          name="education"
          rows={2}
          maxLength={600}
          defaultValue={value("education")}
        />
        <Area
          label="Experiencia"
          name="experience"
          rows={2}
          maxLength={600}
          defaultValue={value("experience")}
        />
        <div className="nc-panel-pair">
          <Choice
            label="Modalidad"
            name="modality"
            value={value("modality")}
            options={Object.entries(jobModalities)}
          />
          <Choice
            label="Distrito"
            name="district_id"
            value={value("district_id")}
            options={territory.data.flatMap((province) =>
              province.districts.map((item): [string, string] => [
                item.id,
                `${province.name} · ${item.name}`,
              ]),
            )}
          />
        </div>
        <div className="nc-panel-pair">
          <TextInput
            label="Remuneración"
            name="salary"
            maxLength={200}
            defaultValue={value("salary")}
            placeholder="Tal como la publica la fuente"
          />
          <TextInput
            label="Tipo de contrato"
            name="contract_type"
            maxLength={160}
            defaultValue={value("contract_type")}
          />
        </div>
        <TextInput
          label="Vacantes"
          name="vacancies"
          type="number"
          inputMode="numeric"
          min={1}
          max={10000}
          defaultValue={value("vacancies")}
        />

        <Section>Fechas</Section>
        <TextInput
          label="Publicada por la fuente"
          name="posted_on"
          type="date"
          max={today}
          defaultValue={value("posted_on")}
        />
        <div className="nc-panel-pair">
          <TextInput
            label="Último día para postular"
            name="closes_on"
            type="date"
            defaultValue={value("closes_on")}
            help="Sin fecha, deja de verse 30 días después de la última comprobación."
          />
          <TextInput
            label="Hora de cierre"
            name="closes_time"
            type="time"
            defaultValue={value("closes_time")}
            help="Vacía, cuenta hasta el final del día."
          />
        </div>

        <Section>Control</Section>
        <TextInput
          label="Orden entre las destacadas"
          name="featured_position"
          type="number"
          inputMode="numeric"
          min={1}
          max={99}
          defaultValue={value("featured_position")}
          help="1 sale primero. Vacío: no se destaca."
        />
        <label className="nc-panel-check">
          <input name="is_demo" type="checkbox" defaultChecked={row?.is_demo ?? false} />
          <span>Es una prueba (no se podrá publicar)</span>
        </label>

        {!row && (
          <>
            <Section>Evidencia</Section>
            <Area
              label="Texto original"
              name="original_text"
              rows={5}
              maxLength={20000}
              help="Solo para el equipo y no se modifica. En portales privados no copies el anuncio: explica abajo qué comprobaste."
            />
            <Area
              label="Notas"
              name="notes"
              rows={2}
              maxLength={1000}
              help="Obligatorias si no pegas el texto original."
            />
          </>
        )}
      </fieldset>
      {save.error && <ErrorText>{errorMessage(save.error)}</ErrorText>}
      {duplicate && (
        <ErrorText>
          Ya hay una oportunidad igual registrada.{" "}
          <Link to="/panel/empleos/$id" params={{ id: duplicate }} className="nc-panel-link">
            Abrirla
          </Link>
          . Si es otra convocatoria, escribe su código.
        </ErrorText>
      )}
      {readOnly ? (
        <p className="nc-panel-help">
          Solo lectura: tu rol no puede editarla en este estado. Si está aprobada o archivada, hay
          que devolverla antes a borrador.
        </p>
      ) : (
        <div className="nc-panel-form-actions">
          <Button type="submit" disabled={save.isPending}>
            <Save />
            {save.isPending ? "Guardando…" : row ? "Guardar cambios" : "Crear borrador"}
          </Button>
          {row && (
            <Button type="reset" variant="ghost">
              Descartar cambios
            </Button>
          )}
        </div>
      )}
    </form>
  );
}

const Section = ({ children }: { children: ReactNode }) => (
  <h2 className="nc-panel-form-section">{children}</h2>
);

type Labelled = { label: string; name: string; help?: string };

function Labels({
  label,
  name,
  help,
  required = false,
  children,
}: Labelled & { required?: boolean | undefined; children: ReactNode }) {
  return (
    <label className="nc-form-field">
      <span>
        {label} {required && <b>*</b>}
      </span>
      {children}
      {help && <small id={`nc-ayuda-${name}`}>{help}</small>}
    </label>
  );
}

function TextInput({
  label,
  help = "",
  name,
  ...input
}: Labelled & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <Labels label={label} name={name} help={help} required={input.required}>
      <input name={name} aria-describedby={help ? `nc-ayuda-${name}` : undefined} {...input} />
    </Labels>
  );
}

function Area({
  label,
  help = "",
  name,
  ...input
}: Labelled & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <Labels label={label} name={name} help={help} required={input.required}>
      <Textarea name={name} aria-describedby={help ? `nc-ayuda-${name}` : undefined} {...input} />
    </Labels>
  );
}

function Choice({
  label,
  name,
  required = false,
  value,
  options,
}: Labelled & { required?: boolean; value: string; options: [string, string][] }) {
  return (
    <Labels label={label} name={name} required={required}>
      <select name={name} required={required} defaultValue={value}>
        <option value="" disabled={required}>
          {required ? "Elige una opción" : NOT_STATED}
        </option>
        {options.map(([id, text]) => (
          <option key={id} value={id}>
            {text}
          </option>
        ))}
      </select>
    </Labels>
  );
}
