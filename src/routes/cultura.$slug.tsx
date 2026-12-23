import { createFileRoute, notFound } from "@tanstack/react-router";

import { CultureDetailPage } from "@/components/nexociudad/culture-detail-page";
import { loadCityContent } from "@/lib/city-content";
import { fetchCultureItem, loadCulture } from "@/lib/culture";
import { cultureCrumbs, pageHead } from "@/lib/seo";

export const Route = createFileRoute("/cultura/$slug")({
  // 404 si no existe o no está publicada. Un fallo de conexión no se disfraza de 404.
  loader: async ({ context, params }) => {
    const [item, content, culture] = await Promise.all([
      fetchCultureItem(params.slug),
      loadCityContent(context.queryClient),
      loadCulture(context.queryClient),
    ]);
    if (!item) throw notFound();
    return { item, content, culture };
  },
  head: ({ loaderData }) => {
    const item = loaderData?.item;
    if (!item) return {};
    return pageHead({
      title: `${item.name} | Eventos y cultura | NexoCiudad`,
      description: item.summary,
      path: `/cultura/${item.slug}`,
      type: "article",
      image: item.image,
      crumbs: cultureCrumbs(item),
    });
  },
  component: CultureRoute,
});

function CultureRoute() {
  const { item, content, culture } = Route.useLoaderData();
  return (
    <CultureDetailPage key={item.slug} item={item} initial={content} initialCulture={culture} />
  );
}
