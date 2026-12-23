// Enlace a la ficha en la web pública.
import { Link } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import type { ContentDetail, ContentType } from "@/lib/panel/content";
import { isPublication } from "./transitions";

/** Enlace a la página pública, solo cuando ya se puede ver. */
export function PublicLink({ type, row }: { type: ContentType; row: ContentDetail }) {
  const isPublic = row.status === "published" || row.status === "needs_update";
  return (
    <>
      {isPublication(type) && isPublic && (
        <Button asChild variant="ghost">
          <Link to="/publicacion/$postId" params={{ postId: row.slug }}>
            Ver en la web
          </Link>
        </Button>
      )}
      {type === "campaigns" && row.status === "published" && (
        <Button asChild variant="ghost">
          <Link to="/evento/$slug" params={{ slug: row.slug }}>
            Ver en la web
          </Link>
        </Button>
      )}
      {["facilities", "institutions", "businesses", "terminals", "schools"].includes(type) &&
        row.status === "published" && (
          <Button asChild variant="ghost">
            <Link to="/lugar/$slug" params={{ slug: row.slug }}>
              Ver en la web
            </Link>
          </Button>
        )}
      {["procedures", "transport", "opportunities"].includes(type) &&
        row.status === "published" && (
          <Button asChild variant="ghost">
            <Link to="/servicio/$slug" params={{ slug: row.slug }}>
              Ver en la web
            </Link>
          </Button>
        )}
      {type === "groups" && row.status === "published" && (
        <Button asChild variant="ghost">
          <Link to="/cultura/$slug" params={{ slug: row.slug }}>
            Ver en la web
          </Link>
        </Button>
      )}
    </>
  );
}
