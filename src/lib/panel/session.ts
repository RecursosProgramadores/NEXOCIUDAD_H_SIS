import { queryOptions } from "@tanstack/react-query";

import { getSupabase } from "@/lib/supabase";

import { PanelError, toPanelError, unwrap } from "./errors";
import { isRole, roleNames, type Role } from "./permissions";

export type Access = {
  userId: string;
  email: string;
  displayName: string;
  suspended: boolean;
  /** Vacío si la cuenta está suspendida: la base también anula sus roles. */
  roles: Role[];
};

export const roleLabel = ({ roles, suspended }: Access) =>
  suspended ? "Cuenta suspendida" : roles.map((role) => roleNames[role]).join(" · ") || "Sin rol";

/** Lee la sesión y vuelve a pedir los roles a la base. Devuelve null si no hay sesión válida. */
export async function fetchAccess(): Promise<Access | null> {
  const supabase = getSupabase();
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    if (error.name === "AuthRetryableFetchError") {
      throw toPanelError({ message: "network" });
    }
    return null;
  }
  const user = data.session?.user;
  if (!user) return null;
  try {
    const [profile, roles] = await Promise.all([
      unwrap(
        supabase.from("profiles").select("display_name,status").eq("id", user.id).maybeSingle(),
      ),
      unwrap(supabase.from("user_roles").select("role_code").eq("user_id", user.id)),
    ]);
    const suspended = profile?.status !== "active";
    return {
      userId: user.id,
      email: user.email ?? "",
      displayName: profile?.display_name ?? "Integrante",
      suspended,
      roles: suspended ? [] : roles.map((row) => row.role_code).filter(isRole),
    };
  } catch (caught) {
    if (caught instanceof PanelError && caught.kind === "auth") return null;
    throw caught;
  }
}

/** Se repite cada minuto y al volver a la pestaña: así un cambio de rol se nota sin recargar. */
export const accessQuery = queryOptions({
  queryKey: ["panel", "access"],
  queryFn: fetchAccess,
  staleTime: 0,
  refetchInterval: 60_000,
  refetchOnWindowFocus: "always",
  retry: 1,
});

export async function signIn(email: string, password: string): Promise<void> {
  const { error } = await getSupabase().auth.signInWithPassword({ email, password });
  if (!error) return;
  if (error.code === "invalid_credentials") {
    throw new PanelError("validation", "El correo o la contraseña no coinciden.");
  }
  if (error.code === "email_not_confirmed") {
    throw new PanelError("validation", "Esta cuenta aún no está confirmada.");
  }
  if (error.status === 429) {
    throw new PanelError("validation", "Demasiados intentos. Espera unos minutos.");
  }
  throw toPanelError({
    message: error.name === "AuthRetryableFetchError" ? "network" : error.message,
  });
}

/** Cierra la sesión solo en este navegador. Funciona también sin red. */
export async function signOut(): Promise<void> {
  await getSupabase().auth.signOut({ scope: "local" });
}

export async function updateDisplayName(userId: string, displayName: string): Promise<void> {
  await unwrap(
    getSupabase()
      .from("profiles")
      .update({ display_name: displayName.trim() })
      .eq("id", userId)
      .select("id")
      .single(),
  );
}

export async function updatePassword(password: string): Promise<void> {
  const { error } = await getSupabase().auth.updateUser({ password });
  if (!error) return;
  if (error.code === "same_password") {
    throw new PanelError("validation", "La contraseña nueva debe ser distinta de la actual.");
  }
  if (error.code === "weak_password") {
    throw new PanelError("validation", "Elige una contraseña más larga o variada.");
  }
  if (error.code === "reauthentication_needed") {
    throw new PanelError("validation", "Cierra sesión, vuelve a entrar y repite el cambio.");
  }
  throw toPanelError({ message: error.message, status: error.status });
}

/** Solo admite destinos del propio panel, para que el enlace de acceso no redirija fuera. */
export function safeReturnPath(path: unknown): string {
  return typeof path === "string" && /^\/panel(?:[/?]|$)/.test(path) && !path.includes("\\")
    ? path
    : "/panel";
}
