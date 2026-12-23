import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";

import type { ContentDetail } from "@/lib/panel/content";
import { revisionsQuery } from "@/lib/panel/content";
import { editorialStatus, formatDateTime } from "@/lib/panel/format";
import {
  findDuplicates,
  recentTitlesQuery,
  reviewChecks,
  revisionTextQuery,
  type Similar,
} from "@/lib/panel/news";

import { QueryState } from "./panel-states";
import { useTeamName } from "./review-history";

const useDuplicates = (row: ContentDetail) => {
  const titles = useQuery(recentTitlesQuery);
  return findDuplicates(
    {
      id: row.id,
      title: String(row["title"]),
      source_url: (row["source_url"] as string | null) ?? null,
    },
    (titles.data ?? []) as Similar[],
  );
};

/** Avisa de otra publicación con el mismo enlace o casi el mismo título. */
export function DuplicateWarning({ row }: { row: ContentDetail }) {
  const similar = useDuplicates(row);
  if (!similar.length) return null;
  return (
    <section className="nc-panel-card nc-panel-duplicates" aria-labelledby="posible-duplicada">
      <h2 id="posible-duplicada">Puede estar duplicada</h2>
      <ul>
        {similar.slice(0, 5).map((item) => (
          <li key={item.id}>
            <Link to="/panel/publicaciones/$id" params={{ id: item.id }}>
              {item.title}
            </Link>{" "}
            · {editorialStatus[item.status as keyof typeof editorialStatus].label}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Las nueve comprobaciones. Todas son obligatorias aquí y en la base. */
export function ReviewChecklist({ row }: { row: ContentDetail }) {
  const similar = useDuplicates(row);
  const url = row["source_url"] as string | null;
  return (
    <fieldset className="nc-panel-checks">
      <legend>Comprueba antes de publicar</legend>
      {url && (
        <a href={url} target="_blank" rel="noopener noreferrer" className="nc-panel-link">
          <ExternalLink aria-hidden="true" />
          Abrir la fuente
        </a>
      )}
      {similar.length > 0 && (
        <p className="nc-panel-help">Hay otra publicación parecida: «{similar[0]!.title}».</p>
      )}
      {Object.entries(reviewChecks).map(([value, label]) => (
        <label key={value} className="nc-panel-check">
          <input type="checkbox" name="review_checks" value={value} required />
          <span>{label}</span>
        </label>
      ))}
    </fieldset>
  );
}

export function Revisions({ id }: { id: string }) {
  const revisions = useQuery(revisionsQuery(id));
  const teamName = useTeamName();
  return (
    <section className="nc-panel-card">
      <h2>Versiones</h2>
      <QueryState query={revisions} rows={2}>
        {(rows) => (
          <ol className="nc-panel-timeline">
            {rows.map((row) => (
              <li key={row.id}>
                <p>
                  <strong>Versión {row.revision_number}</strong> ·{" "}
                  {editorialStatus[row.status].label}
                </p>
                <p className="nc-panel-help">
                  {teamName(row.edited_by)} · {formatDateTime(row.created_at)}
                </p>
                <RevisionText id={row.id} number={row.revision_number} />
              </li>
            ))}
          </ol>
        )}
      </QueryState>
    </section>
  );
}

function RevisionText({ id, number }: { id: string; number: number }) {
  const [open, setOpen] = useState(false);
  // El texto se descarga al abrir la versión, no antes.
  const text = useQuery({ ...revisionTextQuery(id), enabled: open });
  return (
    <details className="nc-panel-revision" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>
        Ver el texto<span className="sr-only"> de la versión {number}</span>
      </summary>
      {open && (
        <QueryState query={text} rows={2}>
          {(version) => (
            <>
              <p>
                <strong>{version.title}</strong>
              </p>
              <p>{version.summary}</p>
              {version.body && <p className="nc-panel-revision-body">{version.body}</p>}
              <p className="nc-panel-help">
                Fuente: {version.source?.name ?? version.source_url ?? "sin fuente"}
              </p>
              {version.correction_note && <p>Corrección: {version.correction_note}</p>}
              {version.update_note && <p>En actualización: {version.update_note}</p>}
            </>
          )}
        </QueryState>
      )}
    </details>
  );
}
