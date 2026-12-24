// Campos del formulario.
import { Input } from "@/components/ui/input";
import { kindInfo, participationKinds, type ParticipationKind } from "@/lib/community";
import { isSecurityTopic } from "@/lib/security";
import { copies } from "./copy";

export function KindPicker({
  kind,
  disabled,
  onChange,
}: {
  kind: ParticipationKind;
  disabled: boolean;
  onChange: (kind: ParticipationKind) => void;
}) {
  return (
    <fieldset className="nc-kinds" disabled={disabled}>
      <legend>¿Qué quieres enviar?</legend>
      {participationKinds.map((value) => {
        const Icon = copies[value].icon;
        return (
          <label key={value} className="nc-kind-option">
            <input
              type="radio"
              name="kind"
              value={value}
              checked={kind === value}
              onChange={() => onChange(value)}
            />
            <Icon aria-hidden="true" />
            <span>
              <strong>{kindInfo[value].name}</strong>
              <small>{copies[value].hint}</small>
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}

export function TopicField({
  topics,
  topic,
  placeholder,
  onChange,
}: {
  topics: { slug: string; label: string }[];
  topic: string;
  placeholder: string;
  onChange: (topic: string) => void;
}) {
  return (
    <label className="nc-form-field">
      <span>
        Categoría <b>*</b>
      </span>
      <select
        name="topic"
        required
        value={topics.some(({ slug }) => slug === topic) ? topic : ""}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="" disabled>
          {placeholder}
        </option>
        {topics
          .filter(({ slug }) => !isSecurityTopic(slug))
          .map((item) => (
            <option key={item.slug} value={item.slug}>
              {item.label}
            </option>
          ))}
        {topics.some(({ slug }) => isSecurityTopic(slug)) && (
          <optgroup label="Seguridad ciudadana">
            {topics
              .filter(({ slug }) => isSecurityTopic(slug))
              .map((item) => (
                <option key={item.slug} value={item.slug}>
                  {item.label}
                </option>
              ))}
          </optgroup>
        )}
      </select>
    </label>
  );
}

type Place = { slug: string; name: string };

export function DistrictField({
  active,
  provinces,
  initial,
  placeholder,
}: {
  /** Distritos con cobertura. Sin definir mientras cargan. */
  active: Place[] | undefined;
  /** Toda la región, para una corrección. */
  provinces: { name: string; districts: Place[] }[] | undefined;
  initial: string | undefined;
  placeholder: string;
}) {
  return (
    <label className="nc-form-field">
      <span>
        Distrito <b>*</b>
      </span>
      {/* La clave evita que, al cambiar de lista, quede elegido un distrito que nadie eligió. */}
      <select
        key={`${active ? "lista" : "carga"}-${provinces ? "region" : "activos"}`}
        name="district"
        required
        defaultValue={
          initial &&
          (provinces?.flatMap(({ districts }) => districts) ?? active)?.some(
            ({ slug }) => slug === initial,
          )
            ? initial
            : ""
        }
      >
        <option value="" disabled>
          {placeholder}
        </option>
        {active && provinces
          ? provinces.map(({ name, districts }) => (
              <optgroup key={name} label={name}>
                {districts.map((district) => (
                  <option key={district.slug} value={district.slug}>
                    {district.name}
                  </option>
                ))}
              </optgroup>
            ))
          : active?.map((district) => (
              <option key={district.slug} value={district.slug}>
                {district.name}
              </option>
            ))}
      </select>
    </label>
  );
}

/** Dato personal: opcional, solo para el equipo. */
export function ContactFields() {
  return (
    <>
      <div className="nc-form-section-heading nc-form-section-heading--second">
        <span>3</span>
        <div>
          <h2>Tu contacto</h2>
          <p>Opcional. Solo lo ve el equipo y nunca se publica.</p>
        </div>
      </div>
      <div className="nc-form-grid">
        <label className="nc-form-field">
          <span>Nombre</span>
          <Input name="name" autoComplete="name" minLength={2} maxLength={80} />
        </label>
        <label className="nc-form-field">
          <span>Teléfono</span>
          <Input
            name="phone"
            type="tel"
            autoComplete="tel"
            pattern="\+?[0-9 ]{6,20}"
            title="Solo números y espacios, entre 6 y 20"
          />
        </label>
      </div>
    </>
  );
}
