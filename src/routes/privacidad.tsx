import { createFileRoute } from "@tanstack/react-router";
import { PrivacyPage } from "@/components/nexociudad/pages";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/privacidad")({
  head: () =>
    pageHead({
      title: "Privacidad y datos | NexoCiudad Huánuco",
      description:
        "Qué datos guarda NexoCiudad, para qué, por cuánto tiempo y cómo pedir que se borren.",
      path: "/privacidad",
      crumbs: [{ name: "Privacidad", path: "/privacidad" }],
    }),
  component: () => <PrivacyPage />,
});
