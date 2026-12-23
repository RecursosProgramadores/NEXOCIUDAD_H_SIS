import { createFileRoute } from "@tanstack/react-router";
import { DetailPage } from "@/components/nexociudad/detail-page";
import { detailHead, loadCityItem } from "@/lib/city-detail";

export const Route = createFileRoute("/comunidad/$slug")({
  loader: ({ params }) => loadCityItem("community", params.slug),
  head: ({ loaderData }) => detailHead(loaderData),
  component: ParticipationRoute,
});

function ParticipationRoute() {
  const item = Route.useLoaderData();
  return <DetailPage key={item.ref} item={item} />;
}
