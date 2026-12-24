import { ChevronDown } from "lucide-react";

import { navFor } from "@/lib/panel/navigation";
import type { Role } from "@/lib/panel/permissions";

/** Módulos que abren unos roles, según los mismos permisos que usa el menú. */
export function RoleModules({ roles }: { roles: readonly Role[] }) {
  const groups = navFor(roles);
  const total = groups.reduce((sum, group) => sum + group.items.length, 0);
  if (total === 0) {
    return <p className="nc-panel-help">Sin rol no puede abrir ningún módulo.</p>;
  }
  return (
    <details className="nc-role-modules">
      <summary>
        Ver sus {total} módulos
        <ChevronDown aria-hidden="true" />
      </summary>
      <dl>
        {groups.map((group) => (
          <div key={group.id}>
            <dt>{group.label}</dt>
            <dd>{group.items.map(({ label }) => label).join(", ")}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
