// Lo propio de las noticias en el panel: comprobaciones, posibles duplicadas, versiones y reportes.
import { queryOptions } from "@tanstack/react-query";

import { getSupabase } from "@/lib/supabase";

import { unwrap } from "./errors";
import { SIMILAR, titleSimilarity } from "./source-review";

/** La base exige las nueve para publicar. Las claves son las mismas que en la restricción. */
export const reviewChecks = {
  source_exists: "La fuente existe",
  about_huanuco: "La información es de Huánuco",
  date_ok: "La fecha es correcta",
  district_ok: "El distrito es correcto",
  not_duplicate: "No está duplicada",
  link_works: "El enlace de la fuente funciona",
  image_allowed: "Las fotos se pueden usar, o no lleva fotos",
  no_personal_data: "No incluye datos personales innecesarios",
  headline_fair: "El titular representa el contenido, sin exagerar",
} as const;

export type Similar = { id: string; title: string; source_url: string | null; status: string };

/** Mismo enlace de origen o títulos que comparten la mayoría de las palabras. */
export function findDuplicates<T extends Similar>(
  row: { id: string; title: string; source_url: string | null },
  others: T[],
): T[] {
  return others.filter(
    (other) =>
      other.id !== row.id &&
      ((row.source_url !== null && other.source_url === row.source_url) ||
        titleSimilarity(row.title, other.title) >= SIMILAR),
  );
}

export const recentTitlesQuery = queryOptions({
  queryKey: ["panel", "content", "publications", "titles"],
  queryFn: () =>
    unwrap(
      getSupabase()
        .from("publications")
        .select("id,title,source_url,status")
        .neq("status", "archived")
        .order("created_at", { ascending: false })
        .limit(500),
    ),
});

export const revisionTextQuery = (id: string) =>
  queryOptions({
    queryKey: ["panel", "content", "publications", "revision", id],
    queryFn: () =>
      unwrap(
        getSupabase()
          .from("publication_revisions")
          .select("title,summary,body,source_url,correction_note,update_note,source:sources(name)")
          .eq("id", id)
          .single(),
      ),
    // Una versión no cambia.
    staleTime: Infinity,
  });

/** Reportes ya comprobados. Solo un resumen: nunca el contacto de quien lo envió. */
export const reportOptionsQuery = queryOptions({
  queryKey: ["panel", "reports", "for-news"],
  queryFn: async () => {
    const rows = await unwrap(
      getSupabase()
        .from("citizen_reports")
        .select("id,public_title,description,is_test,created_at")
        .in("status", ["verified", "published", "in_progress", "resolved"])
        .neq("kind", "correction")
        .order("created_at", { ascending: false })
        .limit(200),
    );
    return rows.map((row): [string, string] => [
      row.id,
      `${row.is_test ? "(prueba) " : ""}${(row.public_title ?? row.description).slice(0, 80)}`,
    ]);
  },
});
