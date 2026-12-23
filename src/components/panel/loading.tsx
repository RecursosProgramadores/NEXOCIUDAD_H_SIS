import { Skeleton } from "@/components/ui/skeleton";

export function Loading({ rows = 5 }: { rows?: number }) {
  return (
    <div className="nc-panel-loading" role="status">
      <span className="sr-only">Cargando…</span>
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} className="h-11" />
      ))}
    </div>
  );
}
