import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { getApiConfig } from "@/lib/nexociudad-api";
import type { Database } from "@/lib/panel/database.types";

let client: SupabaseClient<Database> | undefined;

/**
 * Cliente único del navegador, con la sesión del equipo. Solo usa la clave pública: lo que cada
 * persona puede leer o cambiar lo deciden las políticas RLS. No lo llames desde el servidor,
 * porque compartiría la sesión entre visitantes.
 */
export function getSupabase(): SupabaseClient<Database> {
  if (typeof window === "undefined") {
    throw new Error("El cliente de Supabase con sesión solo funciona en el navegador.");
  }
  if (!client) {
    const config = getApiConfig();
    if (!config) throw new Error("Faltan VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY.");
    client = createClient<Database>(config.url, config.publishableKey);
  }
  return client;
}
