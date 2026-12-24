import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  Archive,
  ArrowLeft,
  Check,
  CheckCheck,
  Copy,
  Eye,
  EyeOff,
  Flag,
  Hammer,
  Megaphone,
  MessageCircleQuestion,
  Pencil,
  SearchCheck,
  Send,
  Store,
  TrafficCone,
  UserRoundCheck,
  X,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";

import { PageTitle } from "@/components/nexociudad/shared";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { businessTypes } from "@/lib/commerce";
import { kindInfo } from "@/lib/community";
import { isBusinessRequest } from "@/lib/panel/commerce";
import {
  availableActions,
  isKind,
  messagesQuery,
  moderateReport,
  similarQuery,
  type ReportAction,
} from "@/lib/panel/community";
import { errorMessage } from "@/lib/panel/errors";
import { formatDateTime, reportStatus } from "@/lib/panel/format";
import { canOpen, hasRole } from "@/lib/panel/permissions";
import {
  approveAsClosure,
  fetchContact,
  reportQuery,
  type ReportArea,
  type ReportDetail,
} from "@/lib/panel/reports";

import { useAccess } from "./access";
import { DecisionDialog, decisionFrom, HoursField, type DecisionCopy } from "./decision-dialog";
import { ErrorText, Fact, QueryState, StatusBadge, TestBadge } from "./panel-states";
import { ReportActionFields, valuesFrom } from "./report-action-fields";
import { ReportImagesCard } from "./report-images-card";
import { Priority } from "./reports-table";
import { ReviewHistory, useTeamName } from "./review-history";

type ActionCopy = DecisionCopy & { button: string; done: string; icon: LucideIcon };

const copies: Record<ReportAction, ActionCopy> = {
  approve: {
    button: "Aprobar",
    icon: Check,
    title: "Aprobar",
    description:
      "Confirma que se comprobó. Todavía no publica nada: el resumen público es el paso siguiente.",
    confirm: "Aprobar",
    done: "Aprobado",
  },
  publish: {
    button: "Publicar un resumen",
    icon: Megaphone,
    title: "Publicar un resumen",
    description:
      "Lo podrá ver cualquier persona en Comunidad y, si tiene un punto comprobado, en el mapa.",
    confirm: "Publicar",
    done: "Publicado",
  },
  closure: {
    button: "Aprobar como cierre de calle",
    icon: TrafficCone,
    title: "Aprobar como cierre de calle",
    description:
      "Crea un cierre que podrá ver cualquier persona. Escribe tú el texto público: no copies datos de quien reporta.",
    confirm: "Aprobar y publicar cierre",
    done: "Cierre aprobado",
  },
  refer: {
    button: "Derivar a una autoridad",
    icon: Send,
    title: "Derivar a una autoridad",
    description:
      "Anota a quién se deriva y queda en el historial. NexoCiudad no envía nada: hazlo tú por el canal oficial y no compartas el contacto de quien reporta sin su permiso.",
    confirm: "Registrar la derivación",
    done: "Derivado",
  },
  start: {
    button: "Pasar a «En atención»",
    icon: Hammer,
    title: "Pasar a «En atención»",
    description: "Indica que ya se está haciendo seguimiento del caso.",
    confirm: "Pasar a atención",
    done: "En atención",
  },
  resolve: {
    button: "Cerrar como resuelto",
    icon: CheckCheck,
    title: "Cerrar como resuelto",
    description: "Si es público, sale del mapa y sigue en Comunidad con tu respuesta.",
    confirm: "Cerrar como resuelto",
    done: "Resuelto",
  },
  edit_public: {
    button: "Corregir la ficha pública",
    icon: Pencil,
    title: "Corregir la ficha pública",
    description: "El cambio se ve al momento. El texto anterior queda en el historial.",
    confirm: "Guardar y publicar",
    done: "Ficha pública corregida",
  },
  request_review: {
    button: "Tomar en revisión",
    icon: SearchCheck,
    title: "Tomar en revisión",
    description: "Pasa a «En revisión» para que el equipo lo compruebe.",
    confirm: "Tomar en revisión",
    done: "En revisión",
  },
  request_info: {
    button: "Pedir más información",
    icon: MessageCircleQuestion,
    title: "Pedir más información",
    description: "Queda en revisión hasta que la persona responda en su enlace de seguimiento.",
    confirm: "Enviar pregunta",
    done: "Pregunta enviada",
  },
  assign: {
    button: "Asignar responsable",
    icon: UserRoundCheck,
    title: "Asignar responsable",
    description: "Solo aparecen las personas cuyo rol puede atender este caso.",
    confirm: "Guardar",
    done: "Responsable actualizado",
  },
  set_priority: {
    button: "Cambiar la prioridad",
    icon: Flag,
    title: "Cambiar la prioridad",
    description: "Ordena la bandeja. El público no la ve.",
    confirm: "Guardar",
    done: "Prioridad actualizada",
  },
  duplicate: {
    button: "Marcar como duplicado",
    icon: Copy,
    title: "Marcar como duplicado",
    description: "Se conserva y queda unido a la participación original. No se puede deshacer.",
    confirm: "Marcar como duplicado",
    destructive: true,
    done: "Marcado como duplicado",
  },
  reject: {
    button: "Rechazar",
    icon: X,
    title: "Rechazar",
    description: "No se puede deshacer. Se conserva con su historial y no se publicará nada.",
    confirm: "Rechazar",
    destructive: true,
    done: "Rechazado",
  },
  expire: {
    button: "Archivar",
    icon: Archive,
    title: "Archivar",
    description:
      "No se puede deshacer. Deja de ser público si lo era. Se conserva con su historial.",
    confirm: "Archivar",
    destructive: true,
    done: "Archivado",
  },
};

/** En Seguridad no se publica el caso: solo una orientación sin punto ni datos que identifiquen. */
const guidanceCopy: ActionCopy = {
  ...copies.publish,
  button: "Publicar orientación general",
  title: "Publicar orientación general",
  description:
    "La verá cualquier persona, rotulada como reporte ciudadano. Escribe solo lo que ayuda a prevenir: sin acusaciones, nombres, placas ni lugar exacto.",
};

export function ReportDetailPage({ id, area }: { id: string; area?: ReportArea }) {
  const report = useQuery(reportQuery(id));
  return (
    <div className="nc-page nc-panel-page">
      <Link to={area ? "/panel/seguridad" : "/panel/comunidad"} className="nc-panel-back">
        <ArrowLeft aria-hidden="true" />
        {area ? "Volver a Seguridad" : "Volver a Comunidad"}
      </Link>
      <QueryState query={report}>{(data) => <ReportDetailView report={data} />}</QueryState>
    </div>
  );
}

function ReportDetailView({ report }: { report: ReportDetail }) {
  const queryClient = useQueryClient();
  const { roles } = useAccess();
  const teamName = useTeamName();
  const [action, setAction] = useState<ReportAction | null>(null);
  const [original, setOriginal] = useState("");
  const actions = availableActions(roles, report);
  const copyOf = (name: ReportAction) =>
    name === "publish" && report.category.slug === "seguridad" ? guidanceCopy : copies[name];
  const kind = isKind(report.kind) ? report.kind : "report";
  const location =
    report.latitude !== null && report.longitude !== null
      ? { latitude: report.latitude, longitude: report.longitude }
      : undefined;

  function open(next: ReportAction, duplicateOf = "") {
    setOriginal(duplicateOf);
    setAction(next);
  }

  async function confirm(values: FormData) {
    if (!action) return;
    try {
      if (action === "closure") {
        await approveAsClosure(report.id, {
          ...decisionFrom(values),
          street: String(values.get("street")),
          publicReason: String(values.get("publicReason")),
          hours: Number(values.get("hours")),
          location: values.has("shareLocation") ? location : undefined,
        });
      } else {
        await moderateReport(report, action, decisionFrom(values), valuesFrom(action, values));
      }
      toast.success(copies[action].done);
    } finally {
      // También tras un fallo: quizá otra persona ya lo resolvió.
      void queryClient.invalidateQueries({ queryKey: ["panel"] });
    }
  }

  return (
    <>
      <PageTitle
        title={report.street_reference}
        action={
          <span className="nc-panel-badges">
            {report.is_test && <TestBadge />}
            <StatusBadge {...reportStatus[report.status]} />
          </span>
        }
      />
      <div className="nc-panel-columns">
        <div>
          <section className="nc-panel-card">
            <h2>Lo que cuenta la persona</h2>
            <p className="nc-panel-text">{report.description}</p>
            <dl className="nc-panel-facts">
              <Fact label="Tipo">{kindInfo[kind].name}</Fact>
              <Fact label="Categoría">{report.topic?.label ?? report.category.short_title}</Fact>
              <Fact label="Prioridad">
                <Priority level={report.priority} />
              </Fact>
              <Fact label="Responsable">
                {report.assigned_to ? teamName(report.assigned_to) : "Sin asignar"}
              </Fact>
              <Fact label="Distrito">{report.district.name}</Fact>
              {report.referred_to && (
                <Fact label="Derivado a">
                  {report.referred_to}
                  {report.referred_at && `, el ${formatDateTime(report.referred_at)}`}
                </Fact>
              )}
              <Fact label="Recibido">{formatDateTime(report.created_at)}</Fact>
              <Fact label={kind === "notice" ? "Fecha de la actividad" : "Ocurrió"}>
                {report.occurred_at ? formatDateTime(report.occurred_at) : "No indicado"}
              </Fact>
              <Fact label="Coordenadas enviadas">
                {location ? (
                  <a
                    href={`https://www.openstreetmap.org/?mlat=${location.latitude}&mlon=${location.longitude}#map=18/${location.latitude}/${location.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    className="nc-panel-link"
                  >
                    {location.latitude.toFixed(5)}, {location.longitude.toFixed(5)}
                    <span className="sr-only"> (abrir en OpenStreetMap, en otra pestaña)</span>
                  </a>
                ) : (
                  "No indicadas"
                )}
              </Fact>
              {culturalFacts(report.details).map(([label, value]) => (
                // Texto de quien envió: se muestra, nunca se enlaza.
                <Fact key={label} label={label}>
                  {value}
                </Fact>
              ))}
              {report.content_url && (
                // Sin enlace: lo escribió alguien de fuera y puede llevar a cualquier sitio.
                <Fact label="Contenido que hay que corregir">{report.content_url}</Fact>
              )}
            </dl>
            {report.road_closure_id && canOpen(roles, "closures") && (
              <Link
                to="/panel/cierres/$id"
                params={{ id: report.road_closure_id }}
                className="nc-panel-link"
              >
                Ver el cierre creado con este reporte
              </Link>
            )}
            {report.duplicate_of && (
              <Link
                to="/panel/comunidad/$id"
                params={{ id: report.duplicate_of }}
                className="nc-panel-link"
              >
                Ver la participación original
              </Link>
            )}
          </section>
          {report.published_at && <PublicCard report={report} />}
          <MessagesCard reportId={report.id} awaiting={report.awaiting_info} />
          {canOpen(roles, "photos") && <ReportImagesCard key={report.id} reportId={report.id} />}
          <ReviewHistory reportId={report.id} closureId={report.road_closure_id} />
        </div>
        <div>
          <section className="nc-panel-card nc-panel-actions" aria-label="Decisión">
            <h2>Decisión</h2>
            {actions.map((name, index) => {
              const { button, icon: Icon, destructive } = copyOf(name);
              return (
                <Button
                  key={name}
                  type="button"
                  variant={index === 0 && !destructive ? "default" : "outline"}
                  className={destructive ? "nc-panel-reject" : ""}
                  onClick={() => open(name)}
                >
                  <Icon />
                  {button}
                </Button>
              );
            })}
            {report.road_closure_id && report.status === "published" && (
              <p className="nc-panel-help">
                Es un cierre de calle. Se resuelve al levantar el cierre o cuando vence.
              </p>
            )}
            {isBusinessRequest(report.details) && hasRole(roles, "admin", "editor") && (
              <Button asChild variant="outline">
                <Link
                  to="/panel/comercio/$id"
                  params={{ id: "nuevo" }}
                  search={{ solicitud: report.id }}
                >
                  <Store />
                  Crear la ficha del negocio
                </Link>
              </Button>
            )}
            {!actions.length && (
              <p className="nc-panel-help">
                No hay decisiones disponibles para tu rol en este estado.
              </p>
            )}
          </section>
          <SimilarCard
            key={report.id}
            reportId={report.id}
            {...(actions.includes("duplicate")
              ? { onChoose: (id: string) => open("duplicate", id) }
              : {})}
          />
          {canOpen(roles, "contacts") && <ContactCard key={report.id} reportId={report.id} />}
        </div>
      </div>
      {action && (
        <DecisionDialog
          copy={copyOf(action)}
          askComment={action !== "closure"}
          onClose={() => setAction(null)}
          onConfirm={confirm}
        >
          {action === "closure" ? (
            <>
              <label className="nc-form-field">
                <span>
                  Calle o tramo, texto público <b>*</b>
                </span>
                <input name="street" required minLength={3} maxLength={200} />
                <small>Reportado como: {report.street_reference}</small>
              </label>
              <label className="nc-form-field">
                <span>
                  Motivo del cierre, texto público <b>*</b>
                </span>
                <Textarea name="publicReason" required minLength={5} maxLength={500} rows={2} />
              </label>
              <HoursField />
              {location && (
                <label className="nc-panel-check">
                  <input name="shareLocation" type="checkbox" />
                  <span>
                    Publicar también la ubicación exacta. Márcalo solo si señala la vía y no un
                    domicilio.
                  </span>
                </label>
              )}
            </>
          ) : (
            <ReportActionFields action={action} report={report} original={original} />
          )}
        </DecisionDialog>
      )}
    </>
  );
}

const culturalLabels = {
  group_name: "Cuadrilla o actividad",
  organizer: "Organiza",
  start_point: "Punto de inicio",
  route: "Recorrido",
  end_point: "Punto final",
  source_url: "Fuente indicada",
  video_url: "Video indicado",
  business_name: "Negocio",
  business_type: "Categoría del negocio",
  address: "Dirección",
  phone: "Teléfono del negocio",
  whatsapp: "WhatsApp",
  opening_hours: "Horario",
  social_url: "Red social",
} as const;

/** Datos de una cuadrilla o un negocio registrados desde la web. */
function culturalFacts(details: unknown): [string, string][] {
  if (!details || typeof details !== "object") return [];
  const values = details as Record<string, unknown>;
  const facts = Object.entries(culturalLabels).flatMap(([key, label]): [string, string][] =>
    typeof values[key] === "string"
      ? [[label, businessTypes[values[key] as string] ?? (values[key] as string)]]
      : [],
  );
  if (values["publish_consent"] === true) facts.push(["Autoriza publicar", "Sí"]);
  return facts;
}

/** Lo que ve cualquier persona, separado de lo que escribió quien lo envió. */
function PublicCard({ report }: { report: ReportDetail }) {
  const isPublic = ["published", "in_progress", "resolved"].includes(report.status);
  return (
    <section className="nc-panel-card">
      <h2>{isPublic ? "Ficha pública" : "Ficha pública, ya retirada"}</h2>
      <p className="nc-panel-text">
        <strong>{report.public_title}</strong>
        <br />
        {report.public_summary}
      </p>
      <dl className="nc-panel-facts">
        <Fact label="Lugar público">{report.public_place ?? "No indicado"}</Fact>
        <Fact label="Punto en el mapa">
          {report.category.slug === "seguridad"
            ? "Nunca, por seguridad"
            : report.public_latitude === null
              ? "Pendiente de verificación"
              : "Comprobado"}
        </Fact>
        <Fact label="Respuesta del equipo">{report.public_response ?? "Sin respuesta"}</Fact>
        {report.public_event_at && (
          <Fact label="Fecha de la actividad">{formatDateTime(report.public_event_at)}</Fact>
        )}
      </dl>
      {isPublic &&
        (report.is_test ? (
          <p className="nc-panel-help">Es una prueba: la web pública nunca la muestra.</p>
        ) : (
          report.public_slug && (
            <Link
              to="/comunidad/$slug"
              params={{ slug: report.public_slug }}
              className="nc-panel-link"
            >
              Ver en la web pública
            </Link>
          )
        ))}
    </section>
  );
}

function MessagesCard({ reportId, awaiting }: { reportId: string; awaiting: boolean }) {
  const messages = useQuery(messagesQuery(reportId));
  const teamName = useTeamName();
  // Casi siempre está vacío: no ocupa sitio hasta que alguien pregunta.
  if (messages.data?.length === 0) return null;
  return (
    <section className="nc-panel-card">
      <div className="nc-panel-photos-head">
        <h2>Información adicional</h2>
        {awaiting && <StatusBadge label="Espera respuesta" tone="waiting" />}
      </div>
      <QueryState query={messages} rows={2}>
        {(rows) => (
          <ol className="nc-panel-timeline">
            {rows.map((row) => (
              <li key={row.id}>
                <p>
                  <strong>{row.from_team ? teamName(row.author_id) : "Quien lo envió"}</strong> ·{" "}
                  <time dateTime={row.created_at}>{formatDateTime(row.created_at)}</time>
                </p>
                <p>{row.body}</p>
              </li>
            ))}
          </ol>
        )}
      </QueryState>
    </section>
  );
}

function SimilarCard({
  reportId,
  onChoose,
}: {
  reportId: string;
  onChoose?: (id: string) => void;
}) {
  const similar = useQuery(similarQuery(reportId));
  return (
    <section className="nc-panel-card">
      <h2>Posibles duplicados</h2>
      <QueryState query={similar} rows={2}>
        {(rows) =>
          rows.length === 0 ? (
            <p className="nc-panel-help">
              No hay otros parecidos en el distrito, 60 días antes o después.
            </p>
          ) : (
            <ul className="nc-panel-similar">
              {rows.map((row) => (
                <li key={row.id}>
                  <Link to="/panel/comunidad/$id" params={{ id: row.id }} className="nc-panel-link">
                    {row.street_reference}
                  </Link>
                  <p className="nc-panel-help">
                    {row.topic} · {reportStatus[row.status].label} ·{" "}
                    {formatDateTime(row.created_at)}
                    {row.distance_m !== null && ` · a ${row.distance_m} m`}
                  </p>
                  {onChoose && (
                    <Button type="button" variant="outline" onClick={() => onChoose(row.id)}>
                      <Copy />
                      Es el mismo caso
                      <span className="sr-only"> que {row.street_reference}</span>
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )
        }
      </QueryState>
    </section>
  );
}

/** El contacto no se carga con la ficha: solo si hace falta para verificar. */
function ContactCard({ reportId }: { reportId: string }) {
  const contact = useMutation({ mutationFn: () => fetchContact(reportId), gcTime: 0 });
  return (
    <section className="nc-panel-card">
      <h2>Contacto</h2>
      <p className="nc-panel-help">
        Dato personal. Consúltalo solo si necesitas verificar el reporte y no lo compartas.
      </p>
      <div aria-live="polite">
        {contact.isSuccess &&
          (contact.data ? (
            <dl className="nc-panel-facts">
              <Fact label="Nombre">{contact.data.name ?? "No indicado"}</Fact>
              <Fact label="Correo">{contact.data.email ?? "No indicado"}</Fact>
              <Fact label="Teléfono">{contact.data.phone ?? "No indicado"}</Fact>
            </dl>
          ) : (
            <p>La persona no dejó datos de contacto.</p>
          ))}
        {contact.error && <ErrorText>{errorMessage(contact.error)}</ErrorText>}
      </div>
      {contact.isSuccess ? (
        <Button type="button" variant="outline" onClick={() => contact.reset()}>
          <EyeOff />
          Ocultar
        </Button>
      ) : (
        <Button
          type="button"
          variant="outline"
          disabled={contact.isPending}
          onClick={() => contact.mutate()}
        >
          <Eye />
          Ver contacto
        </Button>
      )}
    </section>
  );
}
