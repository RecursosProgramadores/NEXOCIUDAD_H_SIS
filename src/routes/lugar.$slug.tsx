import { createFileRoute } from "@tanstack/react-router";
import { DetailPage } from "@/components/nexociudad/detail-page";
import { detailHead, loadCityItem } from "@/lib/city-detail";

export const Route = createFileRoute("/lugar/$slug")({
  loader: ({ params }) => loadCityItem("place", params.slug),
  head: ({ loaderData }) => detailHead(loaderData),
  component: PlaceRoute,
});

function PlaceRoute() {
  const item = Route.useLoaderData();
  return <DetailPage key={item.ref} item={item} />;
}
