import type { ReactNode } from "react";
import {
  CircleAlert,
  CircleCheck,
  CircleDashed,
  CircleSlash,
  Clock,
  FlaskConical,
  Inbox,
  LockKeyhole,
  RotateCw,
  WifiOff,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { errorMessage, PanelError } from "@/lib/panel/errors";
import type { Tone } from "@/lib/panel/format";
import { PAGE_SIZE } from "@/lib/panel/reports";

const toneIcons = {
  waiting: Clock,
  active: CircleDashed,
  good: CircleCheck,
  bad: CircleAlert,
  off: CircleSlash,
};

/** Estado con icono y texto: el color solo acompaña. */
export function StatusBadge({ label, tone }: { label: string; tone: Tone }) {
  const Icon = toneIcons[tone];
  return (
    <span className={`nc-panel-badge is-${tone}`}>
      <Icon aria-hidden="true" />
      {label}
    </span>
  );
}

export function TestBadge() {
  return (
    <span className="nc-panel-test">
      <FlaskConical aria-hidden="true" />
      Prueba
    </span>
  );
}

/** Error de una operación, con icono además del color. */
export function ErrorText({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} className="nc-panel-error" role="alert">
      <CircleAlert aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

const noticeIcons = { empty: Inbox, denied: LockKeyhole, error: CircleAlert, offline: WifiOff };

export function Notice({
  tone = "empty",
  heading: Heading = "h2",
  title,
  description,
  children,
}: {
  tone?: keyof typeof noticeIcons;
  heading?: "h1" | "h2";
  title: string;
  description: string;
  children?: ReactNode;
}) {
  const Icon = noticeIcons[tone];
  return (
    <div
      className={`nc-empty-state nc-panel-notice is-${tone}`}
      role={tone === "error" ? "alert" : undefined}
    >
      <span>
        <Icon aria-hidden="true" />
      </span>
      <Heading>{title}</Heading>
      <p>{description}</p>
      {children}
    </div>
  );
}

export function ErrorNotice({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const offline = error instanceof PanelError && error.kind === "network";
  return (
    <Notice
      tone={offline ? "offline" : "error"}
      title="No pudimos cargar estos datos"
      description={errorMessage(error)}
    >
      <Button type="button" variant="outline" onClick={onRetry}>
        <RotateCw />
        Reintentar
      </Button>
    </Notice>
  );
}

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

type QueryView<T> = {
  data: T | undefined;
  error: Error | null;
  refetch: () => unknown;
};

/** Carga, error o contenido. Si falla una actualización, conserva lo último y lo avisa. */
export function QueryState<T>({
  query,
  rows,
  children,
}: {
  query: QueryView<T>;
  rows?: number;
  children: (data: T) => ReactNode;
}) {
  if (query.data === undefined) {
    if (query.error) {
      return <ErrorNotice error={query.error} onRetry={() => void query.refetch()} />;
    }
    return <Loading {...(rows ? { rows } : {})} />;
  }
  return (
    <>
      {query.error && (
        <p className="nc-panel-stale" role="status">
          <WifiOff aria-hidden="true" />
          Mostramos los últimos datos cargados. {errorMessage(query.error)}
          <Button type="button" variant="link" size="sm" onClick={() => void query.refetch()}>
            Reintentar
          </Button>
        </p>
      )}
      {children(query.data)}
    </>
  );
}

export function Pager({
  page,
  total,
  onChange,
}: {
  page: number;
  total: number;
  onChange: (page: number) => void;
}) {
  const last = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (total <= PAGE_SIZE && page === 1) return null;
  return (
    <nav className="nc-panel-pager" aria-label="Páginas">
      <Button
        type="button"
        variant="outline"
        disabled={page <= 1}
        onClick={() => onChange(Math.min(page - 1, last))}
      >
        Anterior
      </Button>
      <span aria-live="polite">
        Página {page} de {last}
      </span>
      <Button
        type="button"
        variant="outline"
        disabled={page >= last}
        onClick={() => onChange(page + 1)}
      >
        Siguiente
      </Button>
    </nav>
  );
}

/** Dato con su etiqueta, para las fichas de detalle. */
export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
