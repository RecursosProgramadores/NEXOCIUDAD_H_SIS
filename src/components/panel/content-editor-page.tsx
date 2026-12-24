// Página del editor de contenido. Las piezas están en `components/panel/editor/`.
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

import { PageTitle } from "@/components/nexociudad/shared";
import { contentDetailQuery, contentTypes, type ContentType } from "@/lib/panel/content";
import { hasRole } from "@/lib/panel/permissions";

import { useAccess } from "./access";
import { ContentEditor } from "./editor/content-editor";
import { ContentForm } from "./editor/content-form";
import { Notice, QueryState } from "./panel-states";

export function ContentEditorPage({
  type,
  id,
  defaults,
  onCreated,
}: {
  type: ContentType;
  id: string;
  /** Valores iniciales de un borrador nuevo. */
  defaults?: Record<string, unknown>;
  onCreated: (id: string) => void;
}) {
  const { roles } = useAccess();
  const config = contentTypes[type];
  const isNew = id === "nuevo";
  const detail = useQuery({ ...contentDetailQuery(type, id), enabled: !isNew });

  return (
    <div className="nc-page nc-panel-page">
      <Link to={config.path} className="nc-panel-back">
        <ArrowLeft aria-hidden="true" />
        Volver a {config.plural.toLowerCase()}
      </Link>
      {isNew ? (
        hasRole(roles, "admin", "editor") ? (
          <>
            <PageTitle title={config.create} description="Se guarda como borrador privado." />
            <ContentForm type={type} onCreated={onCreated} {...(defaults ? { defaults } : {})} />
          </>
        ) : (
          <Notice
            tone="denied"
            heading="h1"
            title="Tu rol no puede crear contenido"
            description="Pueden hacerlo editores y administradores."
          />
        )
      ) : (
        <QueryState query={detail}>
          {(row) => <ContentEditor type={type} row={row} onCreated={onCreated} />}
        </QueryState>
      )}
    </div>
  );
}
