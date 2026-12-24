import type { FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { MessageSquareWarning, Plus, Search } from "lucide-react";

import { PageTitle } from "@/components/nexociudad/shared";
import { Button } from "@/components/ui/button";
import {
  jobKinds,
  jobModalities,
  jobSectors,
  jobValidities,
  jobValidity,
  type JobValidity,
} from "@/lib/jobs";
import { sourceOptionsQuery } from "@/lib/panel/content";
import { editorialStatus, formatDate, formatDateTime, type Tone } from "@/lib/panel/format";
import {
  jobFiltersSchema,
  jobListQuery,
  openJobReportsQuery,
  type JobPanelFilters,
} from "@/lib/panel/jobs";
import { hasRole } from "@/lib/panel/permissions";
import { territoryQuery } from "@/lib/panel/tourism";

import { useAccess } from "./access";
import { Loading, Notice, Pager, QueryState, StatusBadge, TestBadge } from "./panel-states";
import { useTeamName } from "./review-history";

type ListProps = { filters: JobPanelFilters; onChange: (filters: JobPanelFilters) => void };
type Option = [string, string];

export const validityTone: Record<JobValidity, Tone> = {
  active: "good",
  closing_soon: "waiting",
  expired: "bad",
  unknown: "off",
};

const statusOptions = Object.entries(editorialStatus).map(([value, { label }]): Option => [
  value,
  label,
]);

export function JobsListPage({ filters, onChange }: ListProps) {
  const { roles } = useAccess();
  const reports = useQuery(openJobReportsQuery);
  const list = useQuery({
    ...jobListQuery(filters, Object.keys(reports.data ?? {})),
    enabled: !filters.avisos || reports.data !== undefined,
  });
  const teamName = useTeamName();
  const { pagina: _page, estado, ...others } = filters;
  const filtered = estado !== "todos" || Object.values(others).some((value) => value !== undefined);
  const reported = Object.keys(reports.data ?? {}).length;
  return (
    <div className="nc-page nc-panel-page">
      <PageTitle
        title="Empleos y oportunidades"
        description="Convocatorias, prácticas, ferias y capacitación. Nada se publica sin revisión."
        action={
          hasRole(roles, "admin", "editor", "verifier") ? (
            <Button asChild>
              <Link to="/panel/empleos/$id" params={{ id: "nuevo" }}>
                <Plus />
                Nueva oportunidad
              </Link>
            </Button>
          ) : undefined
        }
      />
      {reported > 0 && !filters.avisos && (
        <p className="nc-panel-stale" role="status">
          <MessageSquareWarning aria-hidden="true" />
          {reported === 1
            ? "El público avisó de un problema en una oportunidad."
            : `El público avisó de problemas en ${reported} oportunidades.`}
          <Button
            type="button"
            variant="link"
            size="sm"
            onClick={() => onChange(jobFiltersSchema.parse({ avisos: true }))}
          >
            Ver cuáles
          </Button>
        </p>
      )}
      <Filters
        key={JSON.stringify({ ...filters, pagina: 1 })}
        filters={filters}
        onChange={onChange}
      />
      <QueryState query={list}>
        {({ rows, total }) => (
          <>
            <p className="nc-panel-help" role="status">
              {total} {total === 1 ? "oportunidad" : "oportunidades"}
            </p>
            {rows.length > 0 ? (
              <table className="nc-panel-table">
                <caption className="sr-only">Oportunidades de empleo</caption>
                <thead>
                  <tr>
                    <th scope="col">Oportunidad</th>
                    <th scope="col">Fuente</th>
                    <th scope="col">Estado</th>
                    <th scope="col">Cierre</th>
                    <th scope="col">Captura y revisión</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const validity = jobValidity(row);
                    const open = reports.data?.[row.id] ?? 0;
                    return (
                      <tr key={row.id}>
                        <th scope="row">
                          <Link to="/panel/empleos/$id" params={{ id: row.id }}>
                            {row.title}
                          </Link>
                          {row.is_demo && <TestBadge />}
                          <small>
                            {row.featured_position !== null &&
                              `Destacada ${row.featured_position} · `}
                            {row.employer} · {jobKinds[row.kind as keyof typeof jobKinds]} ·{" "}
                            {row.district?.name ?? "Distrito no indicado"}
                          </small>
                          {open > 0 && (
                            <small>
                              {open} {open === 1 ? "aviso" : "avisos"} del público por atender
                            </small>
                          )}
                        </th>
                        <td data-label="Fuente">
                          {row.source?.name ?? "Sin acceso"}
                          {row.source && row.source.status !== "enabled" && (
                            <small>Fuente sin habilitar</small>
                          )}
                        </td>
                        <td data-label="Estado">
                          <StatusBadge {...editorialStatus[row.status]} />
                        </td>
                        <td data-label="Cierre">
                          <StatusBadge
                            label={jobValidities[validity]}
                            tone={validityTone[validity]}
                          />
                          {row.closes_at && <small>{formatDateTime(row.closes_at)}</small>}
                        </td>
                        <td data-label="Captura y revisión">
                          Captura: {formatDate(row.created_at)}
                          <small>
                            {row.reviewed_at
                              ? `Revisó ${teamName(row.reviewed_by)}, ${formatDate(row.reviewed_at)}`
                              : "Sin revisar"}
                          </small>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <Notice
                title={
                  filtered ? "No hay oportunidades con estos filtros" : "Aún no hay oportunidades"
                }
                description={
                  filtered
                    ? "Prueba con otra fuente, distrito o estado."
                    : "Habilita una fuente de empleo y registra la primera convocatoria."
                }
              >
                {!filtered && (
                  <Button asChild variant="outline">
                    <Link to="/panel/fuentes">Ver fuentes</Link>
                  </Button>
                )}
              </Notice>
            )}
            <Pager
              page={filters.pagina}
              total={total}
              onChange={(pagina) => onChange({ ...filters, pagina })}
            />
          </>
        )}
      </QueryState>
    </div>
  );
}

function Filters({ filters, onChange }: ListProps) {
  const sources = useQuery(sourceOptionsQuery);
  const territory = useQuery(territoryQuery);
  // Los desplegables necesitan sus opciones antes de fijar el valor inicial.
  if (sources.isPending || territory.isPending) return <Loading rows={1} />;

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const values = Object.fromEntries([...form].filter(([, value]) => value !== ""));
    onChange(jobFiltersSchema.parse({ ...values, avisos: form.has("avisos") || undefined }));
  }
  return (
    <form className="nc-panel-filters" onSubmit={apply} aria-label="Filtrar oportunidades">
      <label className="nc-form-field nc-panel-filter-search">
        <span>Buscar por puesto o institución</span>
        <input name="q" type="search" maxLength={80} defaultValue={filters.q ?? ""} />
      </label>
      <Choice
        name="fuente"
        label="Fuente"
        all="Todas"
        value={filters.fuente}
        options={(sources.data ?? []).map(({ id, name }): Option => [id, name])}
      />
      <Choice
        name="distrito"
        label="Distrito"
        value={filters.distrito}
        options={(territory.data ?? []).flatMap((province) =>
          province.districts.map(({ id, name }): Option => [id, `${province.name} · ${name}`]),
        )}
      />
      <Choice
        name="sector"
        label="Sector"
        value={filters.sector}
        options={Object.entries(jobSectors)}
      />
      <Choice
        name="modalidad"
        label="Modalidad"
        all="Todas"
        value={filters.modalidad}
        options={Object.entries(jobModalities)}
      />
      <Choice name="estado" label="Estado" value={filters.estado} options={statusOptions} />
      <label className="nc-panel-check">
        <input name="avisos" type="checkbox" defaultChecked={filters.avisos ?? false} />
        <span>Solo con avisos del público</span>
      </label>
      <div className="nc-panel-filter-actions">
        <Button type="submit">
          <Search />
          Filtrar
        </Button>
      </div>
    </form>
  );
}

function Choice({
  name,
  label,
  all = "Todos",
  value,
  options,
}: {
  name: string;
  label: string;
  all?: string;
  value: string | undefined;
  options: Option[];
}) {
  return (
    <label className="nc-form-field">
      <span>{label}</span>
      <select name={name} defaultValue={options.some(([id]) => id === value) ? value : ""}>
        <option value="">{all}</option>
        {options.map(([id, text]) => (
          <option key={id} value={id}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}
