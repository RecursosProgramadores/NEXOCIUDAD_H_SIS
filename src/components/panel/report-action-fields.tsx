import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { LocateFixed } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { readToken } from "@/lib/community";
import { assigneesQuery, type ModerationValues, type ReportAction } from "@/lib/panel/community";
import { PanelError } from "@/lib/panel/errors";
import { fromLimaInput, toLimaInput } from "@/lib/panel/format";
import type { ReportDetail } from "@/lib/panel/reports";

import { ErrorText } from "./panel-states";
import { priorityNames } from "./reports-table";

const authorities = [
  "Policía Nacional del Perú",
  "Serenazgo de Huánuco",
  "Serenazgo de Amarilis",
  "Serenazgo de Pillco Marca",
  "Bomberos",
  "SAMU",
  "Defensa Civil",
  "Centro Emergencia Mujer",
  "Ministerio Público",
];

/** Lo que cada decisión necesita además del motivo. */
export function ReportActionFields({
  action,
  report,
  original,
}: {
  action: ReportAction;
  report: ReportDetail;
  /** Participación elegida en «Posibles duplicados». */
  original: string;
}) {
  switch (action) {
    case "request_info":
      return (
        <label className="nc-form-field">
          <span>
            Qué necesitas saber <b>*</b>
          </span>
          <Textarea name="message" required minLength={5} maxLength={1000} rows={3} />
          <small>
            Lo leerá quien lo envió, en su enlace de seguimiento. No recibe un correo: si dejó su
            contacto y es urgente, avísale.
          </small>
        </label>
      );
    case "assign":
      return <AssigneeField report={report} />;
    case "set_priority":
      return (
        <label className="nc-form-field">
          <span>
            Prioridad <b>*</b>
          </span>
          <select name="priority" required defaultValue={report.priority}>
            {Object.entries(priorityNames).map(([level, name]) => (
              <option key={level} value={level}>
                {name}
              </option>
            ))}
          </select>
        </label>
      );
    case "refer":
      return (
        <label className="nc-form-field">
          <span>
            Autoridad <b>*</b>
          </span>
          <input
            name="authority"
            required
            minLength={3}
            maxLength={120}
            list="nc-autoridades"
            autoComplete="off"
            defaultValue={report.referred_to ?? ""}
          />
          <datalist id="nc-autoridades">
            {authorities.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
          <small>En «Evidencia» anota el número de cargo o el canal que usaste.</small>
        </label>
      );
    case "duplicate":
      return (
        <label className="nc-form-field">
          <span>
            Participación original <b>*</b>
          </span>
          <input name="duplicate_of" required defaultValue={original} autoComplete="off" />
          <small>Pega el enlace de su ficha en el panel o su identificador.</small>
        </label>
      );
    case "publish":
    case "edit_public":
      return <PublicFields report={report} />;
    case "start":
    case "resolve":
      return (
        <ResponseField
          required={action === "resolve" && report.published_at !== null}
          value={report.public_response}
          isPublic={report.published_at !== null}
        />
      );
    default:
      return null;
  }
}

/** Lee los campos anteriores. Lanza un aviso si algo no se puede entender. */
export function valuesFrom(action: ReportAction, form: FormData): ModerationValues {
  const text = (name: string) => String(form.get(name) ?? "").trim();
  // Un campo desactivado no se envía, y la base lo entendería como «quitar al responsable».
  if (action === "assign" && !form.has("assigned_to")) {
    throw new PanelError("validation", "Espera a que cargue la lista del equipo.");
  }
  const values: ModerationValues = {};
  for (const name of [
    "message",
    "title",
    "summary",
    "place",
    "response",
    "latitude",
    "longitude",
    "assigned_to",
    "priority",
    "authority",
  ] as const) {
    if (form.has(name)) values[name] = text(name);
  }
  if (text("event_at")) values.event_at = fromLimaInput(text("event_at"));
  if (form.has("location_verified")) values.location_verified = true;
  if (form.has("duplicate_of")) {
    const id = readToken(text("duplicate_of"));
    if (!id) {
      throw new PanelError("validation", "Ese enlace no contiene el identificador de una ficha.");
    }
    values.duplicate_of = id;
  }
  return values;
}

function AssigneeField({ report }: { report: ReportDetail }) {
  const team = useQuery(assigneesQuery(report.id));
  if (team.error) return <ErrorText>No pudimos cargar el equipo. Cierra y reintenta.</ErrorText>;
  return (
    <label className="nc-form-field">
      <span>Responsable</span>
      <select
        key={team.data ? "listo" : "vacio"}
        name="assigned_to"
        defaultValue={report.assigned_to ?? ""}
        disabled={!team.data}
      >
        <option value="">Sin asignar</option>
        {team.data?.map((person) => (
          <option key={person.id} value={person.id}>
            {person.display_name}
          </option>
        ))}
      </select>
    </label>
  );
}

function ResponseField({
  required = false,
  value,
  isPublic = true,
}: {
  required?: boolean;
  value: string | null;
  isPublic?: boolean;
}) {
  return (
    <label className="nc-form-field">
      <span>Respuesta del equipo {required ? <b>*</b> : <small>OPCIONAL</small>}</span>
      <Textarea
        name="response"
        required={required}
        minLength={10}
        maxLength={600}
        rows={2}
        defaultValue={value ?? ""}
      />
      <small>
        {isPublic
          ? "Texto público. Cuenta qué se hizo o qué falta, sin datos personales."
          : "La leerá quien lo envió en su seguimiento. Sin datos personales de nadie."}
      </small>
    </label>
  );
}

/** Texto público. Empieza vacío para que nadie publique sin querer lo que escribió la persona. */
function PublicFields({ report }: { report: ReportDetail }) {
  const [point, setPoint] = useState({
    latitude: report.public_latitude?.toString() ?? "",
    longitude: report.public_longitude?.toString() ?? "",
  });
  const isSecurity = report.category.slug === "seguridad";
  const hasPoint = point.latitude !== "" || point.longitude !== "";
  return (
    <>
      <label className="nc-form-field">
        <span>
          Título público <b>*</b>
        </span>
        <input
          name="title"
          required
          minLength={5}
          maxLength={120}
          defaultValue={report.public_title ?? ""}
        />
      </label>
      <label className="nc-form-field">
        <span>
          Resumen público <b>*</b>
        </span>
        <Textarea
          name="summary"
          required
          minLength={10}
          maxLength={600}
          rows={3}
          defaultValue={report.public_summary ?? ""}
        />
        <small>Escríbelo tú. No copies nombres, teléfonos, correos ni domicilios.</small>
      </label>
      <label className="nc-form-field">
        <span>
          Lugar público <small>OPCIONAL</small>
        </span>
        <input
          name="place"
          minLength={3}
          maxLength={160}
          defaultValue={report.public_place ?? ""}
          placeholder={
            isSecurity ? "Zona general, ej. Paucarbamba" : "Ej. Parque Santo Domingo, cuadra 5"
          }
        />
      </label>
      {report.kind === "notice" && (
        <label className="nc-form-field">
          <span>
            Fecha y hora de la actividad <small>OPCIONAL</small>
          </span>
          <input
            name="event_at"
            type="datetime-local"
            defaultValue={
              (report.public_event_at ?? report.occurred_at)
                ? toLimaInput(report.public_event_at ?? report.occurred_at ?? "")
                : ""
            }
          />
          <small>El aviso deja de ser público un día después.</small>
        </label>
      )}
      {isSecurity ? (
        <p className="nc-panel-help">
          Un reporte de seguridad nunca lleva punto en el mapa. Si hace falta, indica una zona
          general.
        </p>
      ) : (
        <fieldset className="nc-panel-point">
          <legend>
            Punto en el mapa <small>OPCIONAL</small>
          </legend>
          <label className="nc-form-field">
            <span>Latitud</span>
            <input
              name="latitude"
              inputMode="decimal"
              pattern="-?[0-9]+(\.[0-9]+)?"
              title="Un número como -9.93062"
              required={hasPoint}
              value={point.latitude}
              onChange={(event) => setPoint({ ...point, latitude: event.target.value })}
            />
          </label>
          <label className="nc-form-field">
            <span>Longitud</span>
            <input
              name="longitude"
              inputMode="decimal"
              pattern="-?[0-9]+(\.[0-9]+)?"
              title="Un número como -76.24223"
              required={hasPoint}
              value={point.longitude}
              onChange={(event) => setPoint({ ...point, longitude: event.target.value })}
            />
          </label>
          {report.latitude !== null && report.longitude !== null && (
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                setPoint({
                  latitude: String(report.latitude),
                  longitude: String(report.longitude),
                })
              }
            >
              <LocateFixed />
              Usar el punto que envió la persona
            </Button>
          )}
          {hasPoint ? (
            <label className="nc-panel-check">
              <input name="location_verified" type="checkbox" required />
              <span>
                Comprobé este punto: señala la vía o un lugar público, no un domicilio ni el sitio
                donde está una persona. <b>*</b>
              </span>
            </label>
          ) : (
            <p className="nc-panel-help">
              Sin punto comprobado no sale en el mapa. En la lista dirá «Ubicación pendiente de
              verificación».
            </p>
          )}
        </fieldset>
      )}
      <ResponseField value={report.public_response} />
    </>
  );
}
