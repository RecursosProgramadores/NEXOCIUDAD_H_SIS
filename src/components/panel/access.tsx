import { createContext, useContext, type ReactNode } from "react";

import { canOpen, type PanelModule } from "@/lib/panel/permissions";
import type { Access } from "@/lib/panel/session";

import { Notice } from "./panel-states";

const AccessContext = createContext<Access | null>(null);
export const AccessProvider = AccessContext.Provider;

export function useAccess(): Access {
  const access = useContext(AccessContext);
  if (!access) throw new Error("useAccess debe usarse dentro del panel");
  return access;
}

/** Muestra el módulo solo si el rol actual lo admite. Si el rol cambia, se cierra al momento. */
export function RequireModule({ module, children }: { module: PanelModule; children: ReactNode }) {
  const { roles } = useAccess();
  if (canOpen(roles, module)) return children;
  return (
    <div className="nc-page nc-panel-page">
      <Notice
        tone="denied"
        heading="h1"
        title="No tienes acceso a este módulo"
        description="Tu rol no incluye esta sección. Si la necesitas, pídela a un administrador."
      />
    </div>
  );
}
