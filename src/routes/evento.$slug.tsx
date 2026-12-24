import { createFileRoute } from "@tanstack/react-router";
import { DetailPage } from "@/components/nexociudad/detail-page";
import { detailHead, loadCityItem } from "@/lib/city-detail";

export const Route = createFileRoute("/evento/$slug")({
  loader: ({ params }) => loadCityItem("event", params.slug),
  head: ({ loaderData }) => detailHead(loaderData),
  component: EventRoute,
});

function EventRoute() {
  const item = Route.useLoaderData();
  return <DetailPage key={item.ref} item={item} />;
}
