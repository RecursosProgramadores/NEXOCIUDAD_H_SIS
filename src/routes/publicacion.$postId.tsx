import { createFileRoute } from "@tanstack/react-router";
import { DetailPage } from "@/components/nexociudad/detail-page";
import { loadCityItem, detailHead } from "@/lib/city-detail";

export const Route = createFileRoute("/publicacion/$postId")({
  loader: ({ params }) => loadCityItem("publication", params.postId),
  head: ({ loaderData }) => detailHead(loaderData),
  component: PublicationRoute,
});

function PublicationRoute() {
  const item = Route.useLoaderData();
  return <DetailPage key={item.ref} item={item} />;
}
