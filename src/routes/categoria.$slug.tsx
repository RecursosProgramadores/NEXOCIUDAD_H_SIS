import { createFileRoute, notFound } from "@tanstack/react-router";
import { AppShell } from "@/components/nexociudad/app-shell";
import { CategoryPage } from "@/components/nexociudad/pages";
import { getCategory } from "@/lib/nexociudad-data";

export const Route = createFileRoute("/categoria/$slug")({
  beforeLoad: ({ params }) => {
    if (!getCategory(params.slug)) throw notFound();
  },
  head: ({ params }) => {
    const category = getCategory(params.slug);
    const title = `${category?.title ?? "Categoría"} | NexoCiudad Huánuco`;
    const description = category?.description ?? "Explora información y servicios en NexoCiudad Huánuco.";
    return { meta: [
      { title }, { name: "description", content: description },
      { property: "og:title", content: title }, { property: "og:description", content: description },
      { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
    ] };
  },
  component: CategoryRoute,
});

function CategoryRoute() {
  const { slug } = Route.useParams();
  return <AppShell><CategoryPage slug={slug} /></AppShell>;
}