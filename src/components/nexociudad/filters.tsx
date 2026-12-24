// Controles que comparten los filtros de cada sección. No saben qué se filtra: cada página decide.
import { useId, type ReactNode } from "react";
import { ChevronDown, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function SearchBox({
  value,
  placeholder,
  label,
  onChange,
}: {
  value: string;
  placeholder: string;
  label: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="nc-list-search">
      <Search aria-hidden="true" />
      <Input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={label}
      />
    </label>
  );
}

export function Select({
  label,
  all,
  value,
  options,
  onChange,
}: {
  label: string;
  all: string;
  value: string | undefined;
  options: [string, string][];
  onChange: (value: string | undefined) => void;
}) {
  const id = useId();
  return (
    <span className="nc-select-wrap">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <select
        id={id}
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value || undefined)}
      >
        <option value="">{all}</option>
        {options.map(([key, name]) => (
          <option key={key} value={key}>
            {name}
          </option>
        ))}
      </select>
      <ChevronDown aria-hidden="true" />
    </span>
  );
}

export function DayFilter({
  as: Box = "span",
  label,
  value,
  onChange,
}: {
  as?: "span" | "div";
  label: string;
  value: string | undefined;
  onChange: (value: string | undefined) => void;
}) {
  const id = useId();
  return (
    <Box className="nc-power-date">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="date"
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value || undefined)}
      />
    </Box>
  );
}

/** Los filtros menos usados. Se abre solo si alguno ya está puesto. */
export function MoreFilters({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <details className="nc-edu-more" open={open || undefined}>
      <summary>
        Más filtros
        <ChevronDown aria-hidden="true" />
      </summary>
      <div>{children}</div>
    </details>
  );
}

/** Cuántos quedan y cómo volver a verlos todos. Sin filtros queda vacío, pero se anuncia al cambiar. */
export function FilterSummary({
  filtering,
  text,
  onClear,
}: {
  filtering: boolean;
  text: ReactNode;
  onClear: () => void;
}) {
  return (
    <p className="nc-results-count" role="status">
      {filtering && text}
      {filtering && (
        <Button type="button" variant="link" onClick={onClear}>
          Quitar filtros
        </Button>
      )}
    </p>
  );
}
