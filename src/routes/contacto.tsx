import { createFileRoute } from "@tanstack/react-router";

import { ContactPage } from "@/components/nexociudad/contact-page";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/contacto")({
  head: () =>
    pageHead({
      title: "Contacto | NexoCiudad Huánuco",
      description:
        "Escribe al equipo de NexoCiudad: información, fuentes oficiales, alianzas, publicidad y soporte técnico.",
      path: "/contacto",
      crumbs: [{ name: "Contacto", path: "/contacto" }],
    }),
  component: ContactPage,
});
