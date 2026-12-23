import { createFileRoute } from "@tanstack/react-router";
import { ReportPage } from "@/components/nexociudad/report-page";
import { reportSearchSchema } from "@/lib/community";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/reportar")({
  validateSearch: reportSearchSchema,
  head: () =>
    pageHead({
      title: "Participa: reportes, ideas y avisos | NexoCiudad Huánuco",
      description:
        "Envía un reporte, una idea o un aviso de tu barrio. El equipo de NexoCiudad lo revisa antes de publicar.",
      path: "/reportar",
      crumbs: [{ name: "Reportar", path: "/reportar" }],
    }),
  component: ReportRoute,
});

function ReportRoute() {
  const search = Route.useSearch();
  return (
    <>
      {/* La clave reinicia el formulario si se llega con otro tipo desde un enlace. */}
      <ReportPage
        key={`${search.tipo}${search.tema}${search.contenido}${search.distrito}`}
        {...search}
      />
    </>
  );
}
