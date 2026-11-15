import { createFileRoute, notFound } from "@tanstack/react-router";
import { AppShell } from "@/components/nexociudad/app-shell";
import { DetailPage } from "@/components/nexociudad/pages";
import { getPost, getPostCategory } from "@/lib/nexociudad-data";

export const Route = createFileRoute("/publicacion/$postId")({
  beforeLoad: ({ params }) => {
    if (!getPost(params.postId)) throw notFound();
  },
  head: ({ params }) => {
    const post = getPost(params.postId);
    const title = post ? `${post.title} | NexoCiudad` : "Publicación | NexoCiudad Huánuco";
    const description = post?.summary ?? "Información y comunidad para Huánuco.";
    return { meta: [
      { title }, { name: "description", content: description },
      { property: "og:title", content: title }, { property: "og:description", content: description },
      { property: "og:type", content: "article" }, { name: "twitter:card", content: "summary_large_image" },
    ] };
  },
  component: DetailRoute,
});

function DetailRoute() {
  const { postId } = Route.useParams();
  return <AppShell><DetailPage postId={postId} /></AppShell>;
}