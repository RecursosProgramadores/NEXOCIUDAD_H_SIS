import { createFileRoute } from "@tanstack/react-router";
import { DetailPage } from "@/components/nexociudad/detail-page";
import { detailHead, loadCityItem } from "@/lib/city-detail";

export const Route = createFileRoute("/cierre/$id")({
  loader: ({ params }) => loadCityItem("closure", params.id),
  head: ({ loaderData }) => detailHead(loaderData),
  component: ClosureRoute,
});

function ClosureRoute() {
  const item = Route.useLoaderData();
  return <DetailPage key={item.ref} item={item} />;
}
