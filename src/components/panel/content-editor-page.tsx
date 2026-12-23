import { Fragment, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, CalendarPlus, Save } from "lucide-react";
import { toast } from "sonner";

import { PageTitle } from "@/components/nexociudad/shared";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { limaToday } from "@/lib/lima-time";
import {
  changeStatus,
  contentDetailQuery,
  contentTypes,
  copyEvent,
  createContent,
  eventOptionsQuery,
  fieldValue,
  groupOptionsQuery,
  placeOptionsQuery,
  readContentForm,
  saveContent,
  sourceOptionsQuery,
  withDetails,
  type ContentDetail,
  type ContentField,
  type ContentType,
  checkProgress,
} from "@/lib/panel/content";
import { errorMessage } from "@/lib/panel/errors";
import {
  editorialStatus,
  formatDateTime,
  verificationLevel,
  fromLimaInput,
  toLimaInput,
} from "@/lib/panel/format";
import {
  allowedTransitions,
  canEditContent,
  hasRole,
  type EditorialStatus,
} from "@/lib/panel/permissions";
import { newsTopics } from "@/lib/news";
import { storedStates } from "@/lib/power";
import { storedAlertStates, type StoredAlertState } from "@/lib/alerts";
import { STALE_DAYS, workStates } from "@/lib/works";
import { reportOptionsQuery } from "@/lib/panel/news";
import { catalogsQuery } from "@/lib/panel/reports";

import { territoryQuery } from "@/lib/panel/tourism";

import { useAccess } from "./access";
import { BusinessExtras } from "./business-extras";
import { CultureRecord, RecordHistory } from "./culture-record";
import { DecisionDialog, type DecisionCopy } from "./decision-dialog";
import { DuplicateWarning, ReviewChecklist, Revisions } from "./news-review";
import { ImageField } from "./image-field";
import { CultureExtras, FacilityPhotos, NewsMedia, PlaceExtras } from "./tourism-extras";
import { ErrorText, Loading, Notice, QueryState, StatusBadge, TestBadge } from "./panel-states";
import { useTeamName } from "./review-history";

const transitionCopy: Record<EditorialStatus, DecisionCopy & { button: string }> = {
  in_review: {
    button: "Enviar a revisión",
    title: "Enviar a revisión",
    description: "Una persona verificadora lo revisará. Guarda antes los cambios pendientes.",
    confirm: "Enviar a revisión",
  },
  draft: {
    button: "Devolver a borrador",
    title: "Devolver a borrador",
    description: "Se podrá editar de nuevo y perderá la aprobación que tuviera.",
    confirm: "Devolver a borrador",
  },
  approved: {
    button: "Aprobar",
    title: "Aprobar esta versión",
    description: "Confirma que revisaste la fuente. Aún no se publica: ese es el paso siguiente.",
    confirm: "Aprobar",
  },
  published: {
    button: "Publicar",
    title: "Publicar",
    description: "Aparecerá en la web pública y cualquier persona podrá leerlo.",
    confirm: "Publicar",
  },
  needs_update: {
    button: "Marcar en actualización",
    title: "Marcar en actualización",
    description:
      "Seguirá en la web, rotulada, pero deja de mostrarse como actualidad. Cuenta qué se está revisando: lo verá el público.",
    confirm: "Marcar en actualización",
  },
  cancelled: {
    button: "Cancelar la actividad",
    title: "Cancelar la actividad",
    description:
      "Seguirá en la agenda, rotulada como cancelada, hasta su fecha. Cuenta el motivo: lo verá el público.",
    confirm: "Cancelar la actividad",
    destructive: true,
  },
  finished: {
    button: "Marcar como finalizada",
    title: "Marcar como finalizada",
    description: "Sale de la agenda pública. Se conserva con su historial.",
    confirm: "Marcar como finalizada",
  },
  archived: {
    button: "Archivar",
    title: "Archivar",
    description: "Dejará de ser público. No se borra y se puede recuperar como borrador.",
    confirm: "Archivar",
    destructive: true,
  },
};

/** Tienen una nota interna para decir qué falta o por qué no se publica. */
const withReviewNote: ContentType[] = [
  "publications",
  "incidents",
  "power",
  "works",
  "alerts",
  "events",
  "groups",
  "campaigns",
];

/** Quien verifica no «devuelve» ni «archiva» lo que está en revisión: pide cambios o rechaza. */
function copyFor(
  type: ContentType,
  status: EditorialStatus,
  next: EditorialStatus,
  asksNote: boolean,
) {
  if (asksNote && next === "draft")
    return {
      button: "Pedir cambios",
      title: "Pedir cambios",
      description: "Vuelve a borrador con tu nota. Solo la ve el equipo.",
      confirm: "Pedir cambios",
    };
  if (asksNote && next === "archived")
    return {
      button: "Rechazar",
      title: "Rechazar",
      description: "No se publica. Se archiva con el motivo y se puede recuperar.",
      confirm: "Rechazar",
      destructive: true,
    };
  if (
    (type === "opportunities" || type === "schools") &&
    status === "in_review" &&
    next !== "approved"
  )
    return next === "draft"
      ? {
          button: "Pedir cambios",
          title: "Pedir cambios",
          description: "Vuelve a borrador. Dile a quien la escribió qué debe corregir.",
          confirm: "Pedir cambios",
        }
      : {
          button: "Rechazar",
          title: "Rechazar",
          description: "No se publica. Queda archivada y se puede recuperar.",
          confirm: "Rechazar",
          destructive: true,
        };
  if (type === "promotions" && next === "finished")
    return {
      button: "Finalizar ahora",
      title: "Finalizar la promoción",
      description: "Deja de verse en la web desde este momento. Se conserva con su historial.",
      confirm: "Finalizar",
    };
  if (type === "incidents" && status === "published" && next === "archived")
    return {
      button: "Cerrar incidencia",
      title: "Cerrar la incidencia",
      description:
        "Sale de la web ahora. Si quieres avisar de que ya se pasa, cambia antes el estado a «vía transitable».",
      confirm: "Cerrar incidencia",
    };
  if (
    next === "needs_update" &&
    [
      "institutions",
      "procedures",
      "businesses",
      "transport",
      "terminals",
      "opportunities",
      "schools",
    ].includes(type)
  )
    return {
      button: "Marcar como desactualizado",
      title: "Marcar como desactualizado",
      description: "Deja de verse en la web hasta que lo corrijas y lo vuelvas a publicar.",
      confirm: "Marcar como desactualizado",
    };
  if (status === "needs_update" && next === "published")
    return { ...transitionCopy.published, button: "Volver a mostrar como actual" };
  return transitionCopy[next];
}

export function ContentEditorPage({
  type,
  id,
  defaults,
  onCreated,
}: {
  type: ContentType;
  id: string;
  /** Valores iniciales de un borrador nuevo. */
  defaults?: Record<string, unknown>;
  onCreated: (id: string) => void;
}) {
  const { roles } = useAccess();
  const config = contentTypes[type];
  const isNew = id === "nuevo";
  const detail = useQuery({ ...contentDetailQuery(type, id), enabled: !isNew });

  return (
    <div className="nc-page nc-panel-page">
      <Link to={config.path} className="nc-panel-back">
        <ArrowLeft aria-hidden="true" />
        Volver a {config.plural.toLowerCase()}
      </Link>
      {isNew ? (
        hasRole(roles, "admin", "editor") ? (
          <>
            <PageTitle title={config.create} description="Se guarda como borrador privado." />
            <ContentForm type={type} onCreated={onCreated} {...(defaults ? { defaults } : {})} />
          </>
        ) : (
          <Notice
            tone="denied"
            heading="h1"
            title="Tu rol no puede crear contenido"
            description="Pueden hacerlo editores y administradores."
          />
        )
      ) : (
        <QueryState query={detail}>
          {(row) => <ContentEditor type={type} row={row} onCreated={onCreated} />}
        </QueryState>
      )}
    </div>
  );
}

function ContentEditor({
  type,
  row,
  onCreated,
}: {
  type: ContentType;
  row: ContentDetail;
  onCreated: (id: string) => void;
}) {
  const { roles, userId } = useAccess();
  const queryClient = useQueryClient();
  const teamName = useTeamName();
  const [next, setNext] = useState<EditorialStatus | null>(null);
  const [dirty, setDirty] = useState(false);
  const isAuthor = row.created_by === userId;
  const isPublication = ["publications", "incidents", "power", "works", "alerts"].includes(type);
  const options = allowedTransitions(
    roles,
    row.status,
    isAuthor,
    ["events", "campaigns", "promotions"].includes(type),
    isPublication ||
      [
        "campaigns",
        "facilities",
        "institutions",
        "procedures",
        "businesses",
        "transport",
        "terminals",
        "opportunities",
        "schools",
      ].includes(type),
    // Una promoción se finaliza; cancelar es de la agenda.
  ).filter((status) => type !== "promotions" || status !== "cancelled");
  const [copying, setCopying] = useState(false);
  const verifies = hasRole(roles, "admin", "verifier");
  const asksNote = verifies && row.status === "in_review" && withReviewNote.includes(type);
  const reviewNote = row["review_note"] ? String(row["review_note"]) : "";
  const isPublic = row.status === "published" || row.status === "needs_update";
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["panel"] });
  const verify = useMutation({
    mutationFn: (verification: string) => saveContent(type, row, { verification }),
    onSuccess: () => toast.success("Verificación actualizada"),
    onSettled: refresh,
  });
  const unconfirm = useMutation({
    mutationFn: () => saveContent(type, row, { confirmation: "pending_confirmation" }),
    onSuccess: () => toast.success("Queda pendiente de confirmación"),
    onSettled: refresh,
  });

  return (
    <>
      <PageTitle
        title={String(row[contentTypes[type].titleColumn])}
        action={
          <span className="nc-panel-badges">
            {row.is_demo && <TestBadge />}
            <StatusBadge {...editorialStatus[row.status]} />
          </span>
        }
      />
      <div className="nc-panel-columns">
        <ContentForm
          // Una versión nueva de la fila reinicia el formulario con lo guardado.
          key={row.updated_at}
          type={type}
          row={row}
          readOnly={!canEditContent(roles, row.status)}
          onDirty={setDirty}
          onCreated={onCreated}
        />
        <div>
          <section className="nc-panel-card nc-panel-actions" aria-label="Circuito editorial">
            <h2>Siguiente paso</h2>
            {reviewNote && (
              <p className="nc-panel-review-note">
                <strong>{row.status === "archived" ? "Motivo:" : "Cambios pedidos:"}</strong>{" "}
                {reviewNote}
              </p>
            )}
            {dirty && (
              <p className="nc-panel-help" role="status">
                Guarda o descarta los cambios antes de cambiar el estado.
              </p>
            )}
            {options.map((status, index) => (
              <Button
                key={status}
                type="button"
                variant={index === 0 && status !== "archived" ? "default" : "outline"}
                className={status === "archived" ? "nc-panel-reject" : ""}
                disabled={dirty}
                onClick={() => setNext(status)}
              >
                {copyFor(type, row.status, status, asksNote).button}
              </Button>
            ))}
            {options.length === 0 && (
              <p className="nc-panel-help">
                Tu rol no puede cambiar el estado de este contenido ahora.
              </p>
            )}
            {isPublication && isPublic && (
              <Button asChild variant="ghost">
                <Link to="/publicacion/$postId" params={{ postId: row.slug }}>
                  Ver en la web
                </Link>
              </Button>
            )}
            {type === "campaigns" && row.status === "published" && (
              <Button asChild variant="ghost">
                <Link to="/evento/$slug" params={{ slug: row.slug }}>
                  Ver en la web
                </Link>
              </Button>
            )}
            {["facilities", "institutions", "businesses", "terminals", "schools"].includes(type) &&
              row.status === "published" && (
                <Button asChild variant="ghost">
                  <Link to="/lugar/$slug" params={{ slug: row.slug }}>
                    Ver en la web
                  </Link>
                </Button>
              )}
            {["procedures", "transport", "opportunities"].includes(type) &&
              row.status === "published" && (
                <Button asChild variant="ghost">
                  <Link to="/servicio/$slug" params={{ slug: row.slug }}>
                    Ver en la web
                  </Link>
                </Button>
              )}
            {type === "groups" && row.status === "published" && (
              <Button asChild variant="ghost">
                <Link to="/cultura/$slug" params={{ slug: row.slug }}>
                  Ver en la web
                </Link>
              </Button>
            )}
            {type === "events" && hasRole(roles, "admin", "editor") && (
              <Button type="button" variant="outline" onClick={() => setCopying(true)}>
                <CalendarPlus />
                Añadir otra fecha
              </Button>
            )}
            {row.status === "in_review" && isAuthor && verifies && !roles.includes("admin") && (
              <p className="nc-panel-help">
                Lo escribiste tú, así que debe aprobarlo otra persona.
              </p>
            )}
          </section>
          {type === "power" && <PowerControls row={row} dirty={dirty} />}
          {type === "works" && <WorkControls key={row.updated_at} row={row} dirty={dirty} />}
          {type === "alerts" && <AlertControls key={row.updated_at} row={row} dirty={dirty} />}
          <section className="nc-panel-card">
            <h2>Control</h2>
            <label className="nc-form-field" hidden={type === "promotions"}>
              <span>Nivel de verificación</span>
              <select
                value={row.verification}
                disabled={!verifies || dirty || verify.isPending}
                onChange={(event) => verify.mutate(event.target.value)}
              >
                {Object.entries(verificationLevel).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            {type === "groups" &&
              verifies &&
              canEditContent(roles, row.status) &&
              row["confirmation"] !== "pending_confirmation" && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={dirty || unconfirm.isPending}
                  onClick={() => unconfirm.mutate()}
                >
                  Marcar por confirmar
                </Button>
              )}
            {unconfirm.error && <ErrorText>{errorMessage(unconfirm.error)}</ErrorText>}
            {verify.error && <ErrorText>{errorMessage(verify.error)}</ErrorText>}
            <p className="nc-panel-help">
              Creado por {teamName(row.created_by)}
              {row.approved_by && ` · Aprobado por ${teamName(row.approved_by)}`}
              {row.published_at && ` · Publicado el ${formatDateTime(row.published_at)}`}
            </p>
          </section>
          {isPublication && row.status !== "archived" && <DuplicateWarning row={row} />}
          {isPublication && hasRole(roles, "admin", "editor", "verifier") && (
            <Revisions id={row.id} />
          )}
        </div>
      </div>
      {isPublication && <NewsMedia id={row.id} status={row.status} />}
      {type === "tourism" && <PlaceExtras placeId={row.id} status={row.status} />}
      {["facilities", "institutions", "businesses", "terminals", "schools"].includes(type) && (
        <FacilityPhotos placeId={row.id} status={row.status} />
      )}
      {type === "businesses" && <BusinessExtras placeId={row.id} status={row.status} />}
      {["institutions", "businesses", "terminals", "schools"].includes(type) && (
        <RecordHistory entity="places" id={row.id} />
      )}
      {["power", "works", "alerts"].includes(type) && (
        <RecordHistory entity="publications" id={row.id} />
      )}
      {type === "promotions" && <RecordHistory entity="business_promotions" id={row.id} />}
      {["procedures", "transport", "opportunities"].includes(type) && (
        <RecordHistory entity="services" id={row.id} />
      )}
      {type === "groups" && <CultureRecord id={row.id} />}
      {type === "groups" && <CultureExtras groupId={row.id} status={row.status} />}
      {next && (
        <DecisionDialog
          copy={copyFor(type, row.status, next, asksNote)}
          askReason={false}
          onClose={() => setNext(null)}
          onConfirm={async (values) => {
            const extra: Record<string, unknown> = {};
            for (const name of ["change_note", "review_note", "update_note"]) {
              if (values.has(name)) extra[name] = String(values.get(name)).trim();
            }
            if (values.has("review_checks"))
              extra["review_checks"] = values.getAll("review_checks");
            await changeStatus(type, row, next, extra);
            toast.success(`Ahora está en: ${editorialStatus[next].label}`);
            void refresh();
          }}
        >
          {isPublication && next === "published" && <ReviewChecklist row={row} />}
          {isPublication && next === "needs_update" && (
            <NoteField name="update_note" label="Qué se está actualizando" max={400} />
          )}
          {asksNote && (next === "draft" || next === "archived") && (
            <NoteField
              name="review_note"
              label={next === "draft" ? "Qué hay que cambiar" : "Por qué se rechaza"}
              max={600}
              help="Nota interna. No incluyas datos personales."
            />
          )}
          {next === "cancelled" && (
            <label className="nc-form-field">
              <span>
                Motivo público de la cancelación <b>*</b>
              </span>
              <Textarea
                name="change_note"
                required
                minLength={5}
                maxLength={400}
                rows={2}
                defaultValue={String(row["change_note"] ?? "")}
              />
            </label>
          )}
        </DecisionDialog>
      )}
      {copying && (
        <DecisionDialog
          copy={{
            title: "Añadir otra fecha",
            description:
              "Crea un borrador nuevo con los mismos datos y la fecha que elijas. Queda por confirmar y pasa por revisión.",
            confirm: "Crear borrador",
          }}
          askReason={false}
          onClose={() => setCopying(false)}
          onConfirm={async (values) => {
            const created = await copyEvent(
              row,
              userId,
              fromLimaInput(String(values.get("starts_at"))),
            );
            toast.success("Borrador creado con la nueva fecha");
            void refresh();
            onCreated(created);
          }}
        >
          <label className="nc-form-field">
            <span>
              Nueva fecha y hora de inicio <b>*</b>
            </span>
            <input name="starts_at" type="datetime-local" required />
            <small>Hora de Perú. Si tenía hora de fin, se mueve igual.</small>
          </label>
        </DecisionDialog>
      )}
    </>
  );
}

function NoteField({
  name,
  label,
  max,
  help,
}: {
  name: string;
  label: string;
  max: number;
  help?: string;
}) {
  return (
    <label className="nc-form-field">
      <span>
        {label} <b>*</b>
      </span>
      <Textarea name={name} required minLength={5} maxLength={max} rows={3} />
      {help && <small>{help}</small>}
    </label>
  );
}

/** Junta los campos por sección, en su orden. */
function toGroups(fields: readonly ContentField[]) {
  const groups: ContentField[][] = [];
  for (const field of fields) {
    if (field.section || !groups.length) groups.push([]);
    groups.at(-1)!.push(field);
  }
  return groups;
}

function ContentForm({
  type,
  row,
  defaults,
  readOnly = false,
  onDirty,
  onCreated,
}: {
  type: ContentType;
  row?: ContentDetail;
  defaults?: Record<string, unknown>;
  readOnly?: boolean;
  onDirty?: (dirty: boolean) => void;
  onCreated: (id: string) => void;
}) {
  const { userId } = useAccess();
  const queryClient = useQueryClient();
  const catalogs = useQuery(catalogsQuery);
  const sources = useQuery(sourceOptionsQuery);
  const needsPlaces = (contentTypes[type].fields as readonly ContentField[]).some(
    (field) => field.kind === "place",
  );
  const places = useQuery({ ...placeOptionsQuery, enabled: needsPlaces });
  const isPublication = type === "publications";
  const events = useQuery({ ...eventOptionsQuery, enabled: isPublication });
  // No todos los roles leen los reportes: si falla, el campo conserva lo que ya tenía.
  const reports = useQuery({ ...reportOptionsQuery, enabled: isPublication });
  const needsGroups = type === "events";
  const groups = useQuery({ ...groupOptionsQuery, enabled: needsGroups });
  // Un lugar o una cuadrilla puede estar en cualquier distrito del departamento; el resto, solo en los de cobertura.
  const isPlace = [
    "places",
    "tourism",
    "groups",
    "campaigns",
    "facilities",
    "institutions",
    "businesses",
    "incidents",
    "power",
    "works",
    "alerts",
    "terminals",
    "opportunities",
    "schools",
  ].includes(type);
  const territory = useQuery({ ...territoryQuery, enabled: isPlace });
  const save = useMutation({
    mutationFn: async (form: Record<string, unknown>) => {
      const values = withDetails(type, form, row);
      if (row) {
        await saveContent(type, row, values);
        return undefined;
      }
      return createContent(type, userId, values);
    },
    onSuccess: async (createdId) => {
      toast.success(createdId ? "Borrador creado" : "Cambios guardados");
      onDirty?.(false);
      await queryClient.invalidateQueries({ queryKey: ["panel"] });
      if (createdId) onCreated(createdId);
    },
  });

  // Los desplegables necesitan sus opciones antes de fijar el valor inicial.
  if (
    !catalogs.data ||
    !sources.data ||
    (needsPlaces && !places.data) ||
    (needsGroups && !groups.data) ||
    (isPublication && (!events.data || reports.isPending)) ||
    (isPlace && !territory.data)
  ) {
    const failed =
      [catalogs, sources, places, groups, events, territory].find((query) => query.error) ??
      catalogs;
    return failed.error ? (
      <QueryState query={failed as typeof sources}>{() => null}</QueryState>
    ) : (
      <Loading />
    );
  }

  const choices: Partial<Record<ContentField["kind"], [string, string][]>> = {
    category: catalogs.data.categories.map((item) => {
      const topic = isPublication ? newsTopics[item.slug] : undefined;
      return [
        item.id,
        topic && topic !== item.short_title ? `${topic} (${item.short_title})` : item.short_title,
      ];
    }),
    event: (events.data ?? []).map((item) => [
      item.id,
      item.status === "published" ? item.title : `${item.title} (sin publicar)`,
    ]),
    report: withCurrent(reports.data ?? [], row?.["report_id"]),
    district: isPlace
      ? (territory.data ?? []).flatMap((province) =>
          province.districts.map((item): [string, string] => [
            item.id,
            `${province.name} · ${item.name}`,
          ]),
        )
      : catalogs.data.districts.map((item) => [item.id, item.name]),
    source: sources.data.map((item) => [item.id, item.name]),
    group: (groups.data ?? []).map((item) => [
      item.id,
      item.status === "published" ? item.name : `${item.name} (sin publicar)`,
    ]),
    place: (places.data ?? [])
      .filter(
        (item) =>
          (type !== "procedures" || item.place_type === "institution") &&
          (type !== "opportunities" || ["education", "institution"].includes(item.place_type)) &&
          (type !== "promotions" || item.place_type === "commerce"),
      )
      .map((item) => [
        item.id,
        item.status === "published" ? item.name : `${item.name} (sin publicar)`,
      ]),
  };

  const isPublic = row?.status === "published" || row?.status === "needs_update";
  const fields = (contentTypes[type].fields as readonly ContentField[]).filter(
    (field) => !field.afterPublishing || isPublic,
  );

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = readContentForm(type, new FormData(event.currentTarget));
    // Sin categoría, la ficha saldría del catálogo turístico.
    if (type === "tourism" && (values["topics"] as string[]).length === 0) {
      toast.error("Elige al menos una categoría.");
      return;
    }
    save.mutate(values);
  }

  return (
    <form
      className="nc-panel-card nc-panel-form"
      onSubmit={submit}
      onChange={() => onDirty?.(true)}
      onReset={() => onDirty?.(false)}
      // Un campo inválido dentro de un grupo plegado no se podría corregir.
      onInvalidCapture={(event) =>
        (event.target as HTMLElement).closest("details")?.setAttribute("open", "")
      }
    >
      <fieldset disabled={readOnly || save.isPending}>
        <legend className="sr-only">Datos</legend>
        {toGroups(fields).map((group) => {
          const inputs = group.map((field) => (
            <Field
              key={field.name}
              field={field}
              value={fieldValue(field, row ?? defaults)}
              options={choices[field.kind] ?? Object.entries(field.options ?? {})}
              onDirty={() => onDirty?.(true)}
            />
          ));
          const [first] = group;
          if (first?.collapsed)
            return (
              <details key={first.name} className="nc-panel-form-more">
                <summary>{first.section}</summary>
                <div>{inputs}</div>
              </details>
            );
          return (
            <Fragment key={first?.name}>
              {first?.section && <h2 className="nc-panel-form-section">{first.section}</h2>}
              {inputs}
            </Fragment>
          );
        })}
      </fieldset>
      {save.error && <ErrorText>{errorMessage(save.error)}</ErrorText>}
      {readOnly ? (
        <p className="nc-panel-help">
          Solo lectura: tu rol no puede editarlo en este estado. Si está aprobado, cancelado o
          archivado, hay que devolverlo antes a borrador.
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

/** Lo que cambia mientras dura un corte, sin abrir el formulario. */
function PowerControls({ row, dirty }: { row: ContentDetail; dirty: boolean }) {
  const { roles } = useAccess();
  const queryClient = useQueryClient();
  const change = useMutation({
    mutationFn: (values: Record<string, unknown>) => saveContent("power", row, values),
    onSuccess: () => toast.success("Aviso actualizado"),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["panel"] }),
  });
  const state = row["power_state"] as string | null;
  const checkedAt = row["checked_at"] as string | null;
  const off = dirty || change.isPending || !canEditContent(roles, row.status);
  return (
    <section className="nc-panel-card nc-panel-actions" aria-labelledby="estado-electrico">
      <h2 id="estado-electrico">Seguimiento</h2>
      <p className="nc-panel-help">
        {checkedAt
          ? `Fuente revisada: ${formatDateTime(checkedAt)}`
          : "Nadie ha marcado la revisión de la fuente. Hace falta para aprobarlo."}
      </p>
      <Button
        type="button"
        variant="outline"
        disabled={off}
        // La base guarda su propia hora, no la de este equipo.
        onClick={() => change.mutate({ checked_at: new Date().toISOString() })}
      >
        Acabo de revisar la fuente
      </Button>
      {state &&
        Object.entries(storedStates)
          .filter(([value]) => value !== state)
          .map(([value, label]) => (
            <Button
              key={value}
              type="button"
              variant="ghost"
              disabled={off}
              onClick={() => change.mutate({ power_state: value })}
            >
              Marcar: {label.toLowerCase()}
            </Button>
          ))}
      {change.error && <ErrorText>{errorMessage(change.error)}</ErrorText>}
    </section>
  );
}

/**
 * Lo que cambia mientras avanza la obra, sin abrir el formulario. El avance se guarda junto con el
 * enlace que lo respalda, y guardar cuenta como haber revisado la fuente.
 */
function WorkControls({ row, dirty }: { row: ContentDetail; dirty: boolean }) {
  const { roles } = useAccess();
  const queryClient = useQueryClient();
  const today = limaToday();
  const save = useMutation({
    mutationFn: async (form: FormData) => {
      const text = (name: string) => String(form.get(name) ?? "").trim() || null;
      const progress = text("progress");
      const values = {
        work_state: text("work_state"),
        progress: progress === null ? null : Number(progress),
        progress_on: text("progress_on"),
        source_url: text("source_url"),
        checked_at: new Date().toISOString(),
      };
      checkProgress(values.progress, values.progress_on, today);
      await saveContent("works", row, values);
    },
    onSuccess: () => toast.success("Seguimiento guardado"),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["panel"] }),
  });
  const checkedAt = row["checked_at"] as string | null;
  const off = dirty || save.isPending || !canEditContent(roles, row.status);
  const value = (name: string) => String(row[name] ?? "");
  return (
    <section className="nc-panel-card nc-panel-actions" aria-labelledby="seguimiento-obra">
      <h2 id="seguimiento-obra">Seguimiento</h2>
      <p className="nc-panel-help">
        {checkedAt
          ? `Fuente revisada: ${formatDateTime(checkedAt)}. Pasados ${STALE_DAYS} días, la web dirá «Sin información actualizada».`
          : "Nadie ha revisado la fuente. Hace falta para aprobarla."}
      </p>
      <form
        className="nc-panel-form"
        aria-label="Seguimiento de la obra"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate(new FormData(event.currentTarget));
        }}
      >
        <fieldset disabled={off}>
          <label className="nc-form-field">
            <span>Estado actual</span>
            <select name="work_state" defaultValue={value("work_state")}>
              <option value="">Pendiente de verificación oficial</option>
              {Object.entries(workStates).map(([state, label]) => (
                <option key={state} value={state}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="nc-form-field">
            <span>Avance publicado (%)</span>
            <input
              name="progress"
              type="number"
              min={0}
              max={100}
              step="any"
              defaultValue={value("progress")}
            />
          </label>
          <label className="nc-form-field">
            <span>Fecha de ese avance</span>
            <input name="progress_on" type="date" max={today} defaultValue={value("progress_on")} />
          </label>
          <label className="nc-form-field">
            <span>
              Enlace que lo respalda <b>*</b>
            </span>
            <input name="source_url" type="url" required defaultValue={value("source_url")} />
          </label>
          <Button type="submit" variant="outline">
            Guardar: acabo de revisar la fuente
          </Button>
        </fieldset>
      </form>
      {save.error && <ErrorText>{errorMessage(save.error)}</ErrorText>}
    </section>
  );
}

/** Renovar, resolver, cancelar o reactivar una alerta sin abrir el formulario. */
function AlertControls({ row, dirty }: { row: ContentDetail; dirty: boolean }) {
  const { roles } = useAccess();
  const queryClient = useQueryClient();
  const change = useMutation({
    mutationFn: (values: Record<string, unknown>) => saveContent("alerts", row, values),
    onSuccess: () => toast.success("Alerta actualizada"),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["panel"] }),
  });
  const checkedAt = row["checked_at"] as string | null;
  const state = (row["alert_state"] ?? "active") as StoredAlertState;
  const untilClosed = row["close_condition"] !== null;
  const ends = row["expires_at"] as string | null;
  const off = dirty || change.isPending || !canEditContent(roles, row.status);
  // La base guarda su propia hora, no la de este equipo.
  const review = () => new Date().toISOString();
  return (
    <section className="nc-panel-card nc-panel-actions" aria-labelledby="seguimiento-alerta">
      <h2 id="seguimiento-alerta">Seguimiento: {storedAlertStates[state].toLowerCase()}</h2>
      <p className="nc-panel-help">
        {checkedAt
          ? `Fuente revisada: ${formatDateTime(checkedAt)}.`
          : "Nadie ha revisado la fuente. Hace falta para aprobarla."}{" "}
        {ends &&
          (state === "active"
            ? `Sale de la web: ${formatDateTime(ends)}.`
            : `Visible como cerrada hasta: ${formatDateTime(ends)}.`)}
      </p>
      {state === "active" && (
        <Button
          type="button"
          variant="outline"
          disabled={off}
          onClick={() => change.mutate({ checked_at: review() })}
        >
          {untilClosed ? "Sigue vigente: renovar 72 horas" : "Acabo de revisar la fuente"}
        </Button>
      )}
      {!untilClosed && (
        <form
          className="nc-panel-form"
          aria-label="Vigencia de la alerta"
          onSubmit={(event) => {
            event.preventDefault();
            const until = String(new FormData(event.currentTarget).get("expires_at") ?? "");
            change.mutate({
              expires_at: fromLimaInput(until),
              alert_state: "active",
              checked_at: review(),
            });
          }}
        >
          <fieldset disabled={off}>
            <label className="nc-form-field">
              <span>Nueva fecha de fin</span>
              <input
                name="expires_at"
                type="datetime-local"
                required
                defaultValue={state === "active" && ends ? toLimaInput(ends) : ""}
              />
            </label>
            <Button type="submit" variant="outline">
              {state === "active" ? "Cambiar la fecha de fin" : "Reactivar"}
            </Button>
          </fieldset>
        </form>
      )}
      {untilClosed && state !== "active" && (
        <Button
          type="button"
          variant="outline"
          disabled={off}
          onClick={() => change.mutate({ alert_state: "active", checked_at: review() })}
        >
          Reactivar
        </Button>
      )}
      {state === "active" && (
        <>
          <Button
            type="button"
            variant="ghost"
            disabled={off}
            onClick={() => change.mutate({ alert_state: "resolved", checked_at: review() })}
          >
            Marcar como resuelta
          </Button>
          <Button
            type="button"
            variant="ghost"
            disabled={off}
            onClick={() => change.mutate({ alert_state: "cancelled", checked_at: review() })}
          >
            Cancelar la alerta
          </Button>
        </>
      )}
      {change.error && <ErrorText>{errorMessage(change.error)}</ErrorText>}
    </section>
  );
}

/** Añade el valor guardado si no está en la lista: guardar no debe borrarlo. */
function withCurrent(options: [string, string][], current: unknown): [string, string][] {
  return typeof current === "string" && !options.some(([id]) => id === current)
    ? [[current, "Reporte ya vinculado"], ...options]
    : options;
}

const emptyOption: Partial<Record<ContentField["kind"], string>> = {
  district: "Toda la ciudad",
  source: "Ninguna",
  place: "Ninguno",
  group: "Ninguna",
  event: "Ninguna",
  report: "Ninguno",
  category: "Sin categoría",
};

function Field({
  field,
  value,
  options,
  onDirty,
}: {
  field: ContentField;
  value: string;
  options: [string, string][];
  onDirty: () => void;
}) {
  if (field.kind === "image")
    return <ImageField name={field.name} label={field.label} value={value} onDirty={onDirty} />;
  if (field.kind === "check") {
    return (
      <label className="nc-panel-check">
        <input name={field.name} type="checkbox" defaultChecked={value === "true"} />
        <span>{field.label}</span>
      </label>
    );
  }
  if (field.kind === "topics") {
    const chosen = new Set(value.split(","));
    return (
      <fieldset className="nc-panel-topics">
        <legend>
          {field.label} {field.required && <b>*</b>}
        </legend>
        {options.map(([topic, label]) => (
          <label key={topic} className="nc-panel-check">
            <input
              name={field.name}
              type="checkbox"
              value={topic}
              defaultChecked={chosen.has(topic)}
            />
            <span>{label}</span>
          </label>
        ))}
      </fieldset>
    );
  }
  const helpId = field.help ? `nc-ayuda-${field.name}` : undefined;
  const common = {
    name: field.name,
    required: field.required,
    defaultValue: value,
    "aria-describedby": helpId,
  };
  const limits =
    field.kind === "number"
      ? { min: field.min, max: field.max, step: "any" }
      : { minLength: field.min, maxLength: field.max };
  const isSelect = [
    "category",
    "district",
    "source",
    "place",
    "group",
    "event",
    "report",
    "choice",
  ].includes(field.kind);
  return (
    <label className="nc-form-field">
      <span>
        {field.label} {field.required && <b>*</b>}
      </span>
      {field.kind === "area" || field.kind === "lines" || field.kind === "route" ? (
        <Textarea {...common} {...limits} rows={field.rows} />
      ) : isSelect ? (
        <select {...common}>
          {(field.kind !== "choice" || !field.required || field.blank) && (
            <option value="" disabled={field.required}>
              {field.required
                ? "Elige una opción"
                : (field.empty ?? emptyOption[field.kind] ?? "Sin indicar")}
            </option>
          )}
          {options.map(([optionValue, label]) => (
            <option key={optionValue} value={optionValue}>
              {label}
            </option>
          ))}
        </select>
      ) : (
        <>
          <input
            {...common}
            {...limits}
            type={field.kind === "datetime" ? "datetime-local" : field.kind}
            list={field.suggestions && `nc-sugerencias-${field.name}`}
          />
          {field.suggestions && (
            <datalist id={`nc-sugerencias-${field.name}`}>
              {field.suggestions.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          )}
        </>
      )}
      {field.help && <small id={helpId}>{field.help}</small>}
    </label>
  );
}
