import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { z } from "zod";

import { RequireModule } from "@/components/panel/access";
import { DashboardPage } from "@/components/panel/dashboard-page";
import { dashboardPeriods } from "@/lib/panel/dashboard";

const searchSchema = z.object({
  dias: z
    .number()
    .refine((days) => (dashboardPeriods as readonly number[]).includes(days))
    .catch(7)
    .default(7),
});

export const Route = createFileRoute("/panel/")({
  validateSearch: searchSchema,
  search: { middlewares: [stripSearchParams({ dias: 7 })] },
  head: () => ({ meta: [{ title: "Resumen | Panel NexoCiudad" }] }),
  component: Resumen,
});

function Resumen() {
  const { dias } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module="dashboard">
      <DashboardPage days={dias} onChange={(days) => void navigate({ search: { dias: days } })} />
    </RequireModule>
  );
}
