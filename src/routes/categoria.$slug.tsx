import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/nexociudad/app-shell";
import { CategoryPage } from "@/components/nexociudad/pages";
import { CityProvider } from "@/components/nexociudad/shared";
import { getCategory } from "@/lib/nexociudad-data";

export const Route = createFileRoute("/categoria/$slug")({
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
  return <CityProvider><AppShell><CategoryPage slug={slug} /></AppShell></CityProvider>;
}