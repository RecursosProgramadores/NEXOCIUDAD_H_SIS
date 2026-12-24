// Contacto con el equipo: canales configurados y envío del formulario.
//
// Los canales salen de variables públicas. Si falta una, o no tiene un valor válido, el canal se
// trata como pendiente: nunca se muestra un dato inventado.
import { z } from "zod";

import { whatsappUrl } from "@/lib/commerce";
import { ApiError, getApiConfig, request, requireConfig } from "@/lib/nexociudad-api";

type Env = Record<string, unknown>;

export const WHATSAPP_GREETING = "Hola, NexoCiudad. Necesito información.";

const text = (env: Env, name: string) => {
  const value = env[name];
  return typeof value === "string" ? value.trim() : "";
};

export type ContactChannels = {
  email?: string | undefined;
  /** Dirección `wa.me` con el primer mensaje ya escrito. */
  whatsapp?: string | undefined;
  hours?: string | undefined;
};

export function contactChannels(env: Env = import.meta.env): ContactChannels {
  const email = z.string().email().safeParse(text(env, "VITE_CONTACT_EMAIL"));
  const chat = whatsappUrl(text(env, "VITE_WHATSAPP_NUMBER"));
  return {
    email: email.data,
    whatsapp: /\/[1-9]\d{9,14}$/.test(chat)
      ? `${chat}?text=${encodeURIComponent(WHATSAPP_GREETING)}`
      : undefined,
    hours: text(env, "VITE_CONTACT_HOURS") || undefined,
  };
}

/** Sin base de datos configurada, el formulario se muestra desactivado: no finge que envía. */
export const contactFormReady = (env: Env = import.meta.env) => getApiConfig(env) !== undefined;

export const contactTopics = {
  informacion: "Información general",
  fuentes: "Fuentes oficiales",
  alianzas: "Alianzas y propuestas",
  publicidad: "Publicidad y marcas",
  soporte: "Soporte técnico",
} as const;
export type ContactTopic = keyof typeof contactTopics;

const topics = Object.keys(contactTopics) as [ContactTopic, ...ContactTopic[]];

/** La base repite estas reglas: lo que se comprueba aquí solo sirve para avisar antes. */
export const contactSchema = z.object({
  name: z.string().trim().min(2, "Escribe tu nombre.").max(80, "Usa hasta 80 caracteres."),
  email: z
    .string()
    .trim()
    .min(1, "Escribe tu correo.")
    .max(254, "Ese correo es demasiado largo.")
    .email("Revisa el correo. Ejemplo: nombre@correo.com"),
  topic: z.enum(topics, { errorMap: () => ({ message: "Elige un asunto." }) }),
  message: z
    .string()
    .trim()
    .min(15, "Cuéntanos un poco más: al menos 15 caracteres.")
    .max(2000, "Acorta el mensaje: hasta 2000 caracteres.")
    .refine(
      (value) => (value.match(/https?:\/\/|www\./gi) ?? []).length <= 3,
      "Incluye como máximo 3 enlaces.",
    ),
  privacy: z.literal(true, {
    errorMap: () => ({ message: "Acepta la política de privacidad para continuar." }),
  }),
});
export type ContactField = keyof z.input<typeof contactSchema>;

export async function submitContactMessage(
  input: z.output<typeof contactSchema> & {
    /** Se reutiliza al reintentar: evita mensajes duplicados. */
    clientToken: string;
    /** Campo trampa: una persona no lo ve, así que siempre llega vacío. */
    trap: string;
  },
  config = getApiConfig(),
): Promise<void> {
  await request(requireConfig(config), "rpc/submit_contact_message", z.string().uuid(), {
    p_client_token: input.clientToken,
    p_name: input.name,
    p_email: input.email,
    p_topic: input.topic,
    p_message: input.message,
    p_privacy_accepted: input.privacy,
    p_trap: input.trap,
  });
}

export function contactError(error: unknown): string {
  if (error instanceof ApiError && error.status === 429)
    return "Enviaste varios mensajes seguidos. Espera unos minutos e inténtalo de nuevo.";
  if (error instanceof ApiError && error.status === 400) return error.message;
  return "Tu mensaje no se envió. Revisa tu conexión e inténtalo de nuevo: lo que escribiste sigue aquí.";
}
