import { createFileRoute } from "@tanstack/react-router";
import { DetailPage } from "@/components/nexociudad/detail-page";
import { detailHead, loadCityItem } from "@/lib/city-detail";

export const Route = createFileRoute("/servicio/$slug")({
  loader: ({ params }) => loadCityItem("service", params.slug),
  head: ({ loaderData }) => detailHead(loaderData),
  component: ServiceRoute,
});

function ServiceRoute() {
  const item = Route.useLoaderData();
  return <DetailPage key={item.ref} item={item} />;
}
