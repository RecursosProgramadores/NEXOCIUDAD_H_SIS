import { createFileRoute } from "@tanstack/react-router";
import { ExplorePage } from "@/components/nexociudad/explore-page";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/explorar")({
  head: () =>
    pageHead({
      title: "Explorar categorías | NexoCiudad Huánuco",
      description: "Explora las 16 categorías de información, servicios y comunidad en Huánuco.",
      path: "/explorar",
      crumbs: [{ name: "Explorar", path: "/explorar" }],
    }),
  component: () => <ExplorePage />,
});
