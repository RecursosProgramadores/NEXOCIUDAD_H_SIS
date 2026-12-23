// Un campo del formulario.
import { Textarea } from "@/components/ui/textarea";
import type { ContentField } from "@/lib/panel/content";
import { ImageField } from "../image-field";

const emptyOption: Partial<Record<ContentField["kind"], string>> = {
  district: "Toda la ciudad",
  source: "Ninguna",
  place: "Ninguno",
  group: "Ninguna",
  event: "Ninguna",
  report: "Ninguno",
  category: "Sin categoría",
};

export function Field({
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
