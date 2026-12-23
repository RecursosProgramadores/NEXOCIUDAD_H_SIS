import { createFileRoute } from "@tanstack/react-router";

import { NegritosPage } from "@/components/nexociudad/negritos-page";
import { loadCityContent } from "@/lib/city-content";
import { loadCulture } from "@/lib/culture";
import { pageHead } from "@/lib/seo";

const title = "Ruta de los Negritos de Huánuco | NexoCiudad";
const description =
  "La danza de los Negritos de Huánuco, sus personajes y el directorio de cofradías y cuadrillas.";

export const Route = createFileRoute("/ruta-negritos")({
  loader: async ({ context }) => {
    const [content, culture] = await Promise.all([
      loadCityContent(context.queryClient),
      loadCulture(context.queryClient),
    ]);
    return { content, culture };
  },
  head: () =>
    pageHead({
      title,
      description,
      path: "/ruta-negritos",
      crumbs: [{ name: "Ruta de los Negritos", path: "/ruta-negritos" }],
    }),
  component: RutaNegritos,
});

function RutaNegritos() {
  const { content, culture } = Route.useLoaderData();
  return <NegritosPage initial={content} initialCulture={culture} />;
}
