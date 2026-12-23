import { createFileRoute } from "@tanstack/react-router";
import { FollowUpPage } from "@/components/nexociudad/follow-up-page";

export const Route = createFileRoute("/seguimiento")({
  head: () => ({
    meta: [
      { title: "Seguimiento de tu participación | NexoCiudad Huánuco" },
      { name: "description", content: "Consulta el estado de lo que enviaste a NexoCiudad." },
      { name: "robots", content: "noindex" },
      // El código va en el enlace: que no viaje a los sitios que se abran desde aquí.
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  component: () => <FollowUpPage />,
});
