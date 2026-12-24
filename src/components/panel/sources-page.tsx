import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { FilePlus2, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";

import { PageTitle } from "@/components/nexociudad/shared";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { formatDay } from "@/lib/calendar";
import { captureStatus, formatDateTime, sourceStatus } from "@/lib/panel/format";
import { hasRole } from "@/lib/panel/permissions";
import { catalogsQuery, teamQuery } from "@/lib/panel/reports";
import {
  capturesQuery,
  changeSourceStatus,
  connectionStatus,
  saveSource,
  sourceChannels,
  sourceInternalQuery,
  sourcesQuery,
  sourceSteps,
  sourceTrackingQuery,
  sourceTypes,
  type SourceRow,
  type SourceTracking,
} from "@/lib/panel/sources";

import { useAccess } from "./access";
import { DecisionDialog } from "./decision-dialog";
import { Loading, Notice, QueryState, StatusBadge } from "./panel-states";
import { useTeamName } from "./review-history";

type Step = { source: SourceRow; to: SourceRow["status"]; label: string };

export function SourcesPage() {
  const { roles, userId } = useAccess();
  const queryClient = useQueryClient();
  const sources = useQuery(sourcesQuery);
  const [editing, setEditing] = useState<SourceRow | "new" | null>(null);
  const [step, setStep] = useState<Step | null>(null);
  const isAdmin = hasRole(roles, "admin");
  const operates = hasRole(roles, "admin", "source_operator");
  const seesCaptures = hasRole(roles, "admin", "source_operator", "verifier", "editor", "analyst");
  const tracking = useQuery({ ...sourceTrackingQuery, enabled: operates });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["panel"] });

  return (
    <div className="nc-page nc-panel-page">
      <PageTitle
        title="Fuentes"
        description="De dónde sale la información. Nada se captura solo: una persona registra cada contenido y otra lo revisa."
        action={
          operates ? (
            <span className="nc-panel-row-actions">
              <Button asChild>
                <Link to="/panel/fuentes/captura">
                  <FilePlus2 />
                  Registrar captura
                </Link>
              </Button>
              <Button type="button" variant="outline" onClick={() => setEditing("new")}>
                <Plus />
                Proponer fuente
              </Button>
            </span>
          ) : undefined
        }
      />
      <QueryState query={sources}>
        {(rows) =>
          rows.length > 0 ? (
            <table className="nc-panel-table">
              <caption className="sr-only">Fuentes registradas</caption>
              <thead>
                <tr>
                  <th scope="col">Fuente</th>
                  <th scope="col">Tipo</th>
                  <th scope="col">Cobertura</th>
                  <th scope="col">Estado</th>
                  {operates && <th scope="col">Seguimiento</th>}
                  {operates && <th scope="col">Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <th scope="row">
                      {row.name}
                      {row.institution && <small>{row.institution}</small>}
                      {row.url && <small>{row.url}</small>}
                    </th>
                    <td data-label="Tipo">
                      {sourceTypes[row.source_type] ?? row.source_type}
                      <small>{sourceChannels[row.channel] ?? row.channel}</small>
                    </td>
                    <td data-label="Cobertura">
                      {row.district?.name ?? "Toda la ciudad"}
                      <small>
                        {row.categories.map(({ category }) => category.short_title).join(", ") ||
                          "Sin categorías"}
                      </small>
                    </td>
                    <td data-label="Estado">
                      <StatusBadge {...sourceStatus[row.status]} />
                    </td>
                    {operates && (
                      <td data-label="Seguimiento">
                        <Tracking data={tracking.data?.get(row.id)} />
                      </td>
                    )}
                    {operates && (
                      <td data-label="Acciones">
                        <span className="nc-panel-row-actions">
                          {(isAdmin || row.status === "proposed") && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              aria-label={`Editar ${row.name}`}
                              onClick={() => setEditing(row)}
                            >
                              <Pencil />
                              Editar
                            </Button>
                          )}
                          {isAdmin &&
                            sourceSteps[row.status].map((option) => (
                              <Button
                                key={option.to}
                                type="button"
                                size="sm"
                                variant="outline"
                                aria-label={`${option.label} ${row.name}`}
                                onClick={() => setStep({ source: row, ...option })}
                              >
                                {option.label}
                              </Button>
                            ))}
                          {row.status === "enabled" && (
                            <Button asChild size="sm" variant="outline">
                              <Link
                                to="/panel/fuentes/captura"
                                search={{ fuente: row.id }}
                                aria-label={`Registrar captura de ${row.name}`}
                              >
                                Capturar
                              </Link>
                            </Button>
                          )}
                        </span>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Notice
              title="Todavía no hay fuentes"
              description="Una fuente registrada respalda publicaciones, eventos y servicios."
            />
          )
        }
      </QueryState>
      {seesCaptures && <Captures />}
      {editing && (
        <DecisionDialog
          copy={{
            title: editing === "new" ? "Proponer fuente" : `Editar ${editing.name}`,
            description: "El contacto y las condiciones son internos; nunca se publican.",
            confirm: "Guardar fuente",
          }}
          askReason={false}
          onClose={() => setEditing(null)}
          onConfirm={async (values) => {
            await saveSource(values, userId, editing === "new" ? undefined : editing.id);
            toast.success("Fuente guardada");
            void refresh();
          }}
        >
          <SourceFields {...(editing === "new" ? {} : { source: editing })} />
        </DecisionDialog>
      )}
      {step && (
        <DecisionDialog
          copy={{
            title: `${step.label}: ${step.source.name}`,
            description:
              step.to === "enabled"
                ? "Confirma que su uso está permitido y que el dominio es correcto. Su nombre y enlace pasan a ser públicos."
                : "No se borra nada: la fuente conserva sus capturas y su historial.",
            confirm: step.label,
          }}
          askReason={false}
          onClose={() => setStep(null)}
          onConfirm={async () => {
            await changeSourceStatus(step.source.id, step.to);
            toast.success(`${step.source.name}: ${sourceStatus[step.to].label}`);
            void refresh();
          }}
        />
      )}
    </div>
  );
}

function Tracking({ data }: { data: SourceTracking | undefined }) {
  const teamName = useTeamName();
  if (!data) return <small>Sin datos</small>;
  return (
    <>
      {connectionStatus[data.connection_status] ?? data.connection_status}
      <small>
        {data.last_captured_at
          ? `Última captura: ${formatDateTime(data.last_captured_at)}`
          : "Sin capturas"}
      </small>
      {data.next_attempt_at && (
        <small>Próximo intento: {formatDateTime(data.next_attempt_at)}</small>
      )}
      <small>
        {data.responsible_id ? `Responsable: ${teamName(data.responsible_id)}` : "Sin responsable"}
      </small>
      <small>
        {data.verified_on ? `Verificada el ${formatDay(data.verified_on)}` : "Sin verificar"}
      </small>
    </>
  );
}

function SourceFields({ source }: { source?: SourceRow }) {
  const catalogs = useQuery(catalogsQuery);
  const team = useQuery(teamQuery);
  const internal = useQuery({
    ...sourceInternalQuery(source?.id ?? ""),
    enabled: source !== undefined,
    gcTime: 0,
  });
  if (source && internal.data === undefined) {
    return internal.error ? <QueryState query={internal}>{() => null}</QueryState> : <Loading />;
  }
  // Los desplegables necesitan sus opciones antes de fijar el valor inicial.
  if (!catalogs.data || !team.data) {
    const failed = catalogs.error ? catalogs : team;
    return failed.error ? (
      <QueryState query={failed as typeof team}>{() => null}</QueryState>
    ) : (
      <Loading />
    );
  }
  const chosen = new Set(source?.categories.map(({ category }) => category.id));
  return (
    <>
      <label className="nc-form-field">
        <span>
          Nombre <b>*</b>
        </span>
        <input name="name" required minLength={2} maxLength={160} defaultValue={source?.name} />
      </label>
      <label className="nc-form-field">
        <span>
          Tipo <b>*</b>
        </span>
        <select name="source_type" required defaultValue={source?.source_type ?? "institution"}>
          {Object.entries(sourceTypes).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className="nc-form-field">
        <span>Institución</span>
        <input
          name="institution"
          minLength={2}
          maxLength={160}
          defaultValue={source?.institution ?? ""}
        />
      </label>
      <label className="nc-form-field">
        <span>
          Canal <b>*</b>
        </span>
        <select name="channel" required defaultValue={source?.channel ?? "manual"}>
          {Object.entries(sourceChannels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <small>Elegirlo no conecta nada: por ahora todo se registra a mano.</small>
      </label>
      <label className="nc-form-field">
        <span>Identificador externo</span>
        <input
          name="external_id"
          maxLength={120}
          pattern="[A-Za-z0-9._\-]+"
          title="Letras, números, puntos y guiones"
          placeholder="Ej. SedaHuanucoEPS"
          defaultValue={source?.external_id ?? ""}
        />
        <small>El nombre o número público de la página. Nunca una clave ni un token.</small>
      </label>
      <label className="nc-form-field">
        <span>Distrito</span>
        <select name="district_id" defaultValue={source?.district_id ?? ""}>
          <option value="">Toda la ciudad</option>
          {catalogs.data.districts.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
      <fieldset className="nc-panel-topics">
        <legend>Categorías relacionadas</legend>
        {catalogs.data.categories.map((item) => (
          <label key={item.id} className="nc-panel-check">
            <input
              name="categories"
              type="checkbox"
              value={item.id}
              defaultChecked={chosen.has(item.id)}
            />
            <span>{item.short_title}</span>
          </label>
        ))}
      </fieldset>
      <label className="nc-form-field">
        <span>Enlace</span>
        <input name="url" type="url" defaultValue={source?.url ?? ""} placeholder="https://" />
      </label>
      <label className="nc-form-field">
        <span>Dominio autorizado</span>
        <input
          name="allowed_domain"
          defaultValue={source?.allowed_domain ?? ""}
          placeholder="ejemplo.gob.pe"
          pattern="([A-Za-z0-9]([A-Za-z0-9\-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,}"
          title="Solo el dominio, sin https:// ni barras"
        />
        <small>Obligatorio para habilitar una institución o un medio.</small>
      </label>
      <label className="nc-form-field">
        <span>Responsable en el equipo</span>
        <select name="responsible_id" defaultValue={internal.data?.responsible_id ?? ""}>
          <option value="">Sin asignar</option>
          {[...team.data].map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <label className="nc-form-field">
        <span>Fuente verificada el</span>
        <input name="verified_on" type="date" defaultValue={internal.data?.verified_on ?? ""} />
        <small>El día en que comprobaste que la dirección es la oficial.</small>
      </label>
      <label className="nc-form-field">
        <span>Persona de contacto</span>
        <input name="contact_name" defaultValue={internal.data?.contact_name ?? ""} />
      </label>
      <label className="nc-form-field">
        <span>Correo de contacto</span>
        <input
          name="contact_email"
          type="email"
          defaultValue={internal.data?.contact_email ?? ""}
        />
      </label>
      <label className="nc-form-field">
        <span>Condiciones de uso</span>
        <Textarea name="terms_notes" rows={2} defaultValue={internal.data?.terms_notes ?? ""} />
      </label>
    </>
  );
}

function Captures() {
  const captures = useQuery(capturesQuery);
  return (
    <section>
      <h2 className="nc-panel-heading">Últimas 50 capturas</h2>
      <QueryState query={captures} rows={2}>
        {(rows) =>
          rows.length > 0 ? (
            <table className="nc-panel-table">
              <caption className="sr-only">Capturas de fuentes</caption>
              <thead>
                <tr>
                  <th scope="col">Contenido</th>
                  <th scope="col">Fuente</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Fecha</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <th scope="row">
                      {row.extracted_title ?? row.requested_url}
                      {row.revision > 1 && <small>Revisión {row.revision}</small>}
                      {row.error_message && <small>{row.error_message}</small>}
                    </th>
                    <td data-label="Fuente">{row.source.name}</td>
                    <td data-label="Estado">
                      <StatusBadge {...captureStatus[row.status]} />
                    </td>
                    <td data-label="Fecha">{formatDateTime(row.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Notice
              title="Sin capturas"
              description="Habilita una fuente y registra su primera captura."
            />
          )
        }
      </QueryState>
    </section>
  );
}
