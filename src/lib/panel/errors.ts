export type PanelErrorKind = "auth" | "permission" | "validation" | "missing" | "network" | "other";

export class PanelError extends Error {
  constructor(
    readonly kind: PanelErrorKind,
    message: string,
  ) {
    super(message);
    this.name = "PanelError";
  }
}

type Failure = { message: string; code?: string | undefined; status?: number | undefined };

const constraintMessages: [RegExp, string][] = [
  [
    /events_health_contact|places_phone_institutional|places_email_institutional/,
    "El teléfono debe ser institucional: no uses celulares ni correos personales.",
  ],
  [
    /events_health_ready|places_health_ready|places_institution_ready|services_procedure_ready/,
    "Para aprobarlo faltan el enlace de la fuente, la institución o la fecha de comprobación.",
  ],
  [
    /publications_traffic_ready|services_transport_ready|places_transport_ready/,
    "Para aprobarlo faltan datos obligatorios o la fecha en que revisaste la fuente.",
  ],
  [
    /publications_power_ready/,
    "Para aprobarlo faltan datos obligatorios o pulsar «Acabo de revisar la fuente».",
  ],
  [
    /publications_power_official/,
    "Un corte o riesgo activo o programado solo se publica con fuente oficial: cambia antes el nivel de verificación.",
  ],
  [/publications_power_dates/, "Revisa las fechas: empieza, se restablece y vence, en ese orden."],
  [
    /publications_power_unique/,
    "Ese comunicado ya está registrado con el mismo tipo, zona y hora. Edita el existente.",
  ],
  [
    /publications_work_ready/,
    "Para aprobarla faltan la entidad, el enlace oficial o revisar la fuente en «Seguimiento».",
  ],
  [
    /publications_work_official/,
    "Una obra solo se publica con fuente oficial: cambia antes el nivel de verificación.",
  ],
  [
    /publications_work_(code|title)_unique/,
    "Esa obra ya está registrada, con el mismo código o el mismo nombre y distrito. Edita la existente.",
  ],
  [/publications_work_progress/, "Un avance necesita su fecha y el enlace que lo respalda."],
  [/publications_work_amount/, "Un monto necesita también «Qué es ese monto»."],
  [/publications_work_dates/, "La culminación debe ser posterior al inicio."],
  [
    /publications_alert_ready/,
    "Para aprobarla faltan datos obligatorios o pulsar «Acabo de revisar la fuente».",
  ],
  [
    /publications_alert_official/,
    "Una alerta solo se publica con fuente oficial: cambia antes el nivel de verificación.",
  ],
  [/publications_alert_dates/, "«Termina» debe ser posterior a «Empieza»."],
  [
    /publications_alert_unique/,
    "Esa alerta ya está registrada, con el mismo tipo, título, distrito e inicio. Edita la existente.",
  ],
  [/publications_power_state_kind/, "Solo una incidencia lleva estado."],
  [/publications_traffic_detour/, "Explica por dónde ir antes de aprobar un desvío."],
  [
    /publications_accident_official/,
    "Un accidente solo se publica con fuente oficial: cambia antes el nivel de verificación.",
  ],
  [/publications_traffic_dates/, "«Vigente hasta» debe ser posterior a «Desde»."],
  [
    /services_education_unique/,
    "Ya hay una oportunidad con ese título de esa institución. Edita la existente.",
  ],
  [/places_education_unique/, "Esa institución educativa ya está registrada."],
  [
    /services_education_ready|places_education_ready/,
    "Para aprobarlo faltan datos obligatorios o la fecha en que lo comprobaste en la fuente.",
  ],
  [/services_education_dates/, "El cierre debe ser posterior al inicio."],
  [/places_business_unique/, "Ya hay un negocio con ese nombre en ese distrito."],
  [
    /places_business_ready/,
    "Para aprobarlo faltan la descripción, la dirección, cómo se comprobó o la fecha.",
  ],
  [/places_whatsapp/, "Escribe el WhatsApp solo con números, por ejemplo 962 000 000."],
  [/places_social_url/, "La red social debe empezar por https://"],
  [/business_promotions_dates/, "Revisa las fechas: una promoción dura como máximo un año."],
  [/business_promotions_campaign_offer/, "Escribe la oferta de la campaña."],
  [/business_contacts/, "Revisa el nombre y el teléfono de contacto."],
  [/places_phone_verified/, "El teléfono necesita la página oficial y la fecha de comprobación."],
  [/report_reviews_reason/, "El motivo debe tener entre 3 y 500 caracteres."],
  [/report_reviews_evidence/, "La evidencia admite hasta 1000 caracteres."],
  [/road_closures_street/, "La calle debe tener entre 3 y 200 caracteres."],
  [/road_closures_reason/, "El motivo público debe tener entre 5 y 500 caracteres."],
  [/publications_featured_idx/, "Otra noticia ya ocupa esa posición destacada."],
  [/publications_seo_title/, "El título para buscadores debe tener entre 5 y 70 caracteres."],
  [/publications_seo_description/, "La descripción para buscadores: entre 20 y 170 caracteres."],
  [/need_source/, "Agrega una fuente antes de aprobar."],
  [/responsible_authorized/, "Marca que la persona responsable autorizó publicar su nombre."],
  [/negritos_documented/, "Agrega el enlace de la fuente y guarda antes de aprobar."],
  [/social_urls/, "Redes: hasta 6 enlaces, uno por línea, que empiecen por https://"],
  [/demo_not_public/, "El contenido de prueba no se puede publicar."],
  [/sources_enabled_domain/, "Indica el dominio autorizado antes de habilitar la fuente."],
  [/tourism_ready/, "Escribe el resumen y la fecha de verificación antes de aprobar."],
  [
    /practical_has_source/,
    "Horario, tarifa, tiempo, dificultad y temporada necesitan su fuente y la fecha de consulta.",
  ],
  [
    /location_verified_needs_point/,
    "Para dar por comprobada la ubicación hacen falta las coordenadas y su fuente.",
  ],
  [/publications_title/, "El título debe tener entre 5 y 160 caracteres."],
  [/publications_summary/, "El resumen debe tener entre 10 y 400 caracteres."],
  [/job_opportunities_dates/, "La fecha de cierre no puede ser anterior a la de publicación."],
  [/job_opportunities_closing_time/, "Para poner la hora de cierre hace falta el día."],
  [/job_opportunities_(source|application)_url/, "Los enlaces deben empezar por https://"],
  [/job_opportunities_title/, "El título debe tener entre 5 y 160 caracteres."],
  [/job_opportunities_summary/, "La descripción debe tener entre 10 y 600 caracteres."],
  [/coordinates_pair/, "Escribe la latitud y la longitud, o deja las dos vacías."],
  [/valid_range/, "La fecha de fin debe ser posterior al inicio."],
];

/** Convierte un fallo de Supabase en un mensaje útil, sin mostrar detalles internos. */
export function toPanelError(failure: Failure): PanelError {
  const { code = "", message, status } = failure;
  if (code === "PGRST301" || code === "PGRST303" || (status === 401 && code !== "42501")) {
    return new PanelError("auth", "Tu sesión venció. Vuelve a iniciar sesión.");
  }
  if (code === "42501") {
    // Los mensajes propios de la base están en español; los de Postgres, en inglés.
    const own = !/permission denied|row-level security/i.test(message);
    return new PanelError("permission", own ? message : "Tu rol no permite esta acción.");
  }
  if (code === "PGRST116") {
    return new PanelError(
      "missing",
      "No encontramos este registro, cambió de estado o tu rol no permite la acción.",
    );
  }
  if (code === "23505") {
    const known = constraintMessages.find(([pattern]) => pattern.test(message));
    if (known) return new PanelError("validation", known[1]);
    return new PanelError("validation", "Ya existe un registro con esos datos.");
  }
  if (code === "22023" || code === "23514") {
    const known = constraintMessages.find(([pattern]) => pattern.test(message));
    if (known) return new PanelError("validation", known[1]);
    if (/violates check constraint/.test(message)) {
      return new PanelError("validation", "Revisa los datos: hay un valor fuera de lo permitido.");
    }
    return new PanelError("validation", message);
  }
  if (!code && /fetch|network|timeout|abort/i.test(message)) {
    return new PanelError("network", "Sin conexión con NexoCiudad. Revisa tu red y reintenta.");
  }
  return new PanelError("other", "No pudimos completar la operación. Inténtalo de nuevo.");
}

type Result<T> = { data: T; error: Failure | null; status?: number };

/** Espera una consulta de Supabase y lanza un PanelError si falla. */
export async function unwrap<T>(query: PromiseLike<Result<T>>): Promise<NonNullable<T>> {
  const { data, error, status } = await query;
  if (error) throw toPanelError({ message: error.message, code: error.code, status });
  return data as NonNullable<T>;
}

export function errorMessage(error: unknown): string {
  return error instanceof PanelError
    ? error.message
    : "No pudimos completar la operación. Inténtalo de nuevo.";
}
