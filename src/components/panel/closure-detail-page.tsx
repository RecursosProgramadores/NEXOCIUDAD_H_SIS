import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, CircleCheck, RotateCw } from "lucide-react";
import { toast } from "sonner";

import { PageTitle } from "@/components/nexociudad/shared";
import { Button } from "@/components/ui/button";
import { useNow } from "@/hooks/use-now";
import { closureQuery, liftClosure, renewClosure } from "@/lib/panel/closures";
import { formatDateTime, formatDuration, reviewAction } from "@/lib/panel/format";
import { historyQuery } from "@/lib/panel/reports";

import { effectiveClosureStatus } from "./closures-page";
import { DecisionDialog, decisionFrom, HoursField, type DecisionCopy } from "./decision-dialog";
import { Fact, QueryState, StatusBadge, TestBadge } from "./panel-states";
import { ReviewHistory, useTeamName } from "./review-history";

const copies: Record<"renew" | "lift", DecisionCopy & { done: string }> = {
  renew: {
    title: "Renovar cierre",
    description:
      "Suma horas al vencimiento actual, o cuenta desde ahora si ya venció. Volverá a ser público.",
    confirm: "Renovar cierre",
    done: "Cierre renovado",
  },
  lift: {
    title: "Levantar cierre",
    description: "No se puede deshacer. La vía dejará de figurar como cerrada para el público.",
    confirm: "Levantar cierre",
    destructive: true,
    done: "Cierre levantado",
  },
};

export function ClosureDetailPage({ id }: { id: string }) {
  const queryClient = useQueryClient();
  const closure = useQuery(closureQuery(id));
  const { data: history } = useQuery(historyQuery({ closureId: id }));
  const teamName = useTeamName();
  const now = useNow();
  const [action, setAction] = useState<"renew" | "lift" | null>(null);

  async function confirm(values: FormData) {
    if (!action) return;
    try {
      if (action === "renew") {
        await renewClosure(id, Number(values.get("hours")), decisionFrom(values));
      } else {
        await liftClosure(id, decisionFrom(values));
      }
      toast.success(copies[action].done);
    } finally {
      void queryClient.invalidateQueries({ queryKey: ["panel"] });
    }
  }

  const last = history?.[0];
  const approval = history?.filter((row) => row.action === "approve").at(-1);

  return (
    <div className="nc-page nc-panel-page">
      <Link to="/panel/cierres" className="nc-panel-back">
        <ArrowLeft aria-hidden="true" />
        Volver a cierres
      </Link>
      <QueryState query={closure}>
        {(data) => {
          const left = Date.parse(data.expires_at) - now;
          const isPublic = data.status === "active" && left > 0;
          return (
            <>
              <PageTitle
                title={data.street}
                action={
                  <span className="nc-panel-badges">
                    {data.reports.some((report) => report.is_test) && <TestBadge />}
                    <StatusBadge {...effectiveClosureStatus(data, now)} />
                  </span>
                }
              />
              <div className="nc-panel-columns">
                <div>
                  <section className="nc-panel-card">
                    <h2>Cierre</h2>
                    <p className="nc-panel-text">{data.reason}</p>
                    <dl className="nc-panel-facts">
                      <Fact label="Visible al público">{isPublic ? "Sí" : "No"}</Fact>
                      <Fact label="Distrito">{data.district.name}</Fact>
                      <Fact label="Inicio">{formatDateTime(data.starts_at)}</Fact>
                      <Fact label="Vence">
                        {formatDateTime(data.expires_at)}
                        {isPublic && ` (quedan ${formatDuration(left)})`}
                      </Fact>
                      <Fact label="Ubicación">
                        {data.latitude !== null && data.longitude !== null
                          ? `${data.latitude.toFixed(5)}, ${data.longitude.toFixed(5)}`
                          : "Sin punto en el mapa"}
                      </Fact>
                      <Fact label="Origen">
                        {data.origin === "official_source"
                          ? (data.source?.name ?? "Fuente oficial")
                          : "Reporte ciudadano"}
                      </Fact>
                      <Fact label="Aprobado por">
                        {approval ? teamName(approval.reviewer_id) : "Sin registro"}
                      </Fact>
                      <Fact label="Última revisión">
                        {last
                          ? `${reviewAction[last.action]} · ${teamName(last.reviewer_id)} · ${formatDateTime(last.created_at)}`
                          : "Sin registro"}
                      </Fact>
                    </dl>
                    {data.reports.map((report) => (
                      <Link
                        key={report.id}
                        to="/panel/comunidad/$id"
                        params={{ id: report.id }}
                        className="nc-panel-link"
                      >
                        Ver el reporte de origen
                      </Link>
                    ))}
                  </section>
                  <ReviewHistory closureId={id} />
                </div>
                <section className="nc-panel-card nc-panel-actions" aria-label="Acciones">
                  <h2>Acciones</h2>
                  {data.status === "lifted" ? (
                    <p className="nc-panel-help">
                      Este cierre ya fue levantado. Si la vía vuelve a cerrarse, hace falta un
                      reporte nuevo.
                    </p>
                  ) : (
                    <>
                      <Button type="button" onClick={() => setAction("renew")}>
                        <RotateCw />
                        Renovar
                      </Button>
                      {data.status === "active" && (
                        <Button
                          type="button"
                          variant="outline"
                          className="nc-panel-reject"
                          onClick={() => setAction("lift")}
                        >
                          <CircleCheck />
                          Levantar cierre
                        </Button>
                      )}
                    </>
                  )}
                </section>
              </div>
            </>
          );
        }}
      </QueryState>
      {action && (
        <DecisionDialog copy={copies[action]} onClose={() => setAction(null)} onConfirm={confirm}>
          {action === "renew" && <HoursField />}
        </DecisionDialog>
      )}
    </div>
  );
}
