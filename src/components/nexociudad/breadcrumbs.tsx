import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";

import type { Crumb } from "@/lib/seo";

/** El mismo recorrido que se declara a los buscadores. */
export function Breadcrumbs({ crumbs }: { crumbs: Crumb[] }) {
  return (
    <nav className="nc-breadcrumbs" aria-label="Ruta de navegación">
      <ol>
        {[{ name: "Inicio", path: "/" }, ...crumbs].map(({ name, path }, index) => (
          <li key={path}>
            {index === crumbs.length ? (
              <span aria-current="page">{name}</span>
            ) : (
              <Link to={path as "/"}>{name}</Link>
            )}
            {index < crumbs.length && <ChevronRight aria-hidden="true" />}
          </li>
        ))}
      </ol>
    </nav>
  );
}
