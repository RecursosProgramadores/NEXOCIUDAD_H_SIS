import { queryOptions } from "@tanstack/react-query";

import { getSupabase } from "@/lib/supabase";

import { unwrap } from "./errors";
import { isRole, type Role } from "./permissions";

export const accountsQuery = queryOptions({
  queryKey: ["panel", "settings", "accounts"],
  queryFn: async () => {
    const supabase = getSupabase();
    const [profiles, roles] = await Promise.all([
      unwrap(
        supabase.from("profiles").select("id,display_name,status,created_at").order("created_at"),
      ),
      unwrap(supabase.from("user_roles").select("user_id,role_code")),
    ]);
    return profiles.map((profile) => ({
      ...profile,
      roles: roles
        .filter((row) => row.user_id === profile.id)
        .map((row) => row.role_code)
        .filter(isRole),
    }));
  },
});
export type Account = Awaited<ReturnType<NonNullable<(typeof accountsQuery)["queryFn"]>>>[number];

export async function grantRole(userId: string, role: Role, grantedBy: string): Promise<void> {
  await unwrap(
    getSupabase()
      .from("user_roles")
      .insert({ user_id: userId, role_code: role, granted_by: grantedBy })
      .select("user_id")
      .single(),
  );
}

export async function revokeRole(userId: string, role: Role): Promise<void> {
  await unwrap(
    getSupabase()
      .from("user_roles")
      .delete()
      .eq("user_id", userId)
      .eq("role_code", role)
      .select("user_id")
      .single(),
  );
}

export async function updateAccount(
  userId: string,
  values: { status?: "active" | "suspended"; display_name?: string },
): Promise<void> {
  await unwrap(
    getSupabase().from("profiles").update(values).eq("id", userId).select("id").single(),
  );
}

export const categorySettingsQuery = queryOptions({
  queryKey: ["panel", "settings", "categories"],
  queryFn: () =>
    unwrap(
      getSupabase()
        .from("categories")
        .select("id,title,icon,group_name,is_active,accepts_reports,report_priority")
        .order("position"),
    ),
});

export type CategorySetting = Awaited<
  ReturnType<NonNullable<(typeof categorySettingsQuery)["queryFn"]>>
>[number];

export async function updateCategory(
  id: string,
  values: { accepts_reports?: boolean; report_priority?: number },
): Promise<void> {
  await unwrap(getSupabase().from("categories").update(values).eq("id", id).select("id").single());
}

/** Dónde se crean las cuentas. El panel no puede: haría falta una clave secreta en el navegador. */
export function accountsConsoleUrl(url: unknown = import.meta.env["VITE_SUPABASE_URL"]) {
  const project = /^https:\/\/([a-z0-9]+)\.supabase\.co\/?$/.exec(String(url ?? ""))?.[1];
  return `https://supabase.com/dashboard/${project ? `project/${project}/auth/users` : "projects"}`;
}
