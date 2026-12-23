import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Plus, Search } from "lucide-react";

import { PageTitle } from "@/components/nexociudad/shared";
import { Button } from "@/components/ui/button";
import { editorialStatus } from "@/lib/panel/format";
import { hasRole } from "@/lib/panel/permissions";
import {
  missingData,
  missingFilters,
  territoryQuery,
  tourismFiltersSchema,
  tourismListQuery,
  type TourismFilters,
} from "@/lib/panel/tourism";
import { topicNames } from "@/lib/tourism";

import { useAccess } from "./access";
import { Notice, Pager, QueryState, StatusBadge, TestBadge } from "./panel-states";

type ListProps = { filters: TourismFilters; onChange: (filters: TourismFilters) => void };

const statusOptions = Object.fromEntries(
  Object.entries(editorialStatus).map(([value, { label }]) => [value, label]),
);

export function TourismListPage({ filters, onChange }: ListProps) {
  const { roles } = useAccess();
  const list = useQuery(tourismListQuery(filters));
  const { pagina: _page, estado, ...others } = filters;
  const filtered = estado !== "todos" || Object.values(others).some((value) => value !== undefined);
  return (
    <div className="nc-page nc-panel-page">
      <PageTitle
        title="Turismo"
        description="Fichas de lugares del departamento. Nada se publica sin revisión y aprobación."
        action={
          hasRole(roles, "admin", "editor") ? (
            <Button asChild>
              <Link to="/panel/turismo/$id" params={{ id: "nuevo" }}>
                <Plus />
                Nueva ficha turística
              </Link>
            </Button>
          ) : undefined
        }
      />
      <Filters
        key={JSON.stringify({ ...filters, pagina: 1 })}
        filters={filters}
        onChange={onChange}
      />
      <QueryState query={list}>
        {({ rows, total }) => (
          <>
            <p className="nc-panel-help" role="status">
              {total} {total === 1 ? "ficha" : "fichas"}
            </p>
            {rows.length > 0 ? (
              <table className="nc-panel-table">
                <caption className="sr-only">Fichas turísticas</caption>
                <thead>
                  <tr>
                    <th scope="col">Lugar</th>
                    <th scope="col">Distrito y provincia</th>
                    <th scope="col">Estado</th>
                    <th scope="col">Falta</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id}>
                      <th scope="row">
                        <Link to="/panel/turismo/$id" params={{ id: row.id }}>
                          {row.name}
                        </Link>
                        {row.is_demo && <TestBadge />}
                        <small>
                          {row.featured_position !== null &&
                            `Destacado ${row.featured_position} · `}
                          {row.topics.map((topic) => topicNames[topic] ?? topic).join(", ")}
                        </small>
                      </th>
                      <td data-label="Ubicación">
                        {row.district.name}
                        <small>{row.district.province?.name}</small>
                      </td>
                      <td data-label="Estado">
                        <StatusBadge {...editorialStatus[row.status]} />
                      </td>
                      <td data-label="Falta">
                        <small>{missingData(row).join(" · ") || "Nada"}</small>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <Notice
                title={filtered ? "No hay fichas con estos filtros" : "Aún no hay fichas"}
                description={
                  filtered
                    ? "Prueba con otra provincia, categoría o estado."
                    : "Crea la primera ficha turística."
                }
              />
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
  const territory = useQuery(territoryQuery).data ?? [];
  const [province, setProvince] = useState(filters.provincia ?? "");
  const districts = territory.find(({ id }) => id === province)?.districts ?? [];

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const values = Object.fromEntries([...form].filter(([, value]) => value !== ""));
    onChange(
      tourismFiltersSchema.parse({ ...values, destacados: form.has("destacados") || undefined }),
    );
  }
  return (
    <form className="nc-panel-filters" onSubmit={apply} aria-label="Filtrar fichas turísticas">
      <label className="nc-form-field nc-panel-filter-search">
        <span>Buscar por nombre</span>
        <input name="q" type="search" maxLength={80} defaultValue={filters.q ?? ""} />
      </label>
      <label className="nc-form-field">
        <span>Provincia</span>
        <select
          name="provincia"
          value={province}
          onChange={(event) => setProvince(event.target.value)}
        >
          <option value="">Todas</option>
          {territory.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <label className="nc-form-field">
        <span>Distrito</span>
        <select
          // Al cambiar de provincia vuelve a «Todos».
          key={`${province}-${districts.length}`}
          name="distrito"
          defaultValue={province === filters.provincia ? (filters.distrito ?? "") : ""}
          disabled={!province}
        >
          <option value="">{province ? "Todos" : "Elige una provincia"}</option>
          {districts.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <Choice name="tema" label="Categoría" value={filters.tema} options={topicNames} />
      <Choice name="estado" label="Estado" value={filters.estado} options={statusOptions} />
      <Choice
        name="falta"
        label="Datos pendientes"
        value={filters.falta}
        options={missingFilters}
      />
      <label className="nc-panel-check">
        <input name="destacados" type="checkbox" defaultChecked={filters.destacados ?? false} />
        <span>Solo destacados</span>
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
  value,
  options,
}: {
  name: string;
  label: string;
  value: string | undefined;
  options: Record<string, string>;
}) {
  return (
    <label className="nc-form-field">
      <span>{label}</span>
      <select name={name} defaultValue={value && value in options ? value : ""}>
        <option value="">{name === "tema" ? "Todas" : "Todos"}</option>
        {Object.entries(options).map(([option, text]) => (
          <option key={option} value={option}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}
