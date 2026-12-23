import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Archive, Check, Mail, Undo2 } from "lucide-react";
import { toast } from "sonner";

import { PageTitle } from "@/components/nexociudad/shared";
import { Button } from "@/components/ui/button";
import { contactTopics, type ContactTopic } from "@/lib/contact";
import { errorMessage } from "@/lib/panel/errors";
import { formatDateTime } from "@/lib/panel/format";
import {
  messagesQuery,
  messageStatus,
  messageStatuses,
  setMessageStatus,
  type MessageFilters,
  type MessageStatus,
} from "@/lib/panel/messages";

import { Notice, Pager, QueryState, StatusBadge } from "./panel-states";

const empty: Record<MessageStatus, { title: string; description: string }> = {
  new: {
    title: "No hay mensajes por atender",
    description: "Lo que envíen desde la página de contacto aparecerá aquí.",
  },
  answered: { title: "No hay mensajes atendidos", description: "Aquí quedan durante 90 días." },
  archived: { title: "No hay mensajes archivados", description: "Aquí quedan durante 90 días." },
};

export function MessagesPage({
  filters,
  onChange,
}: {
  filters: MessageFilters;
  onChange: (filters: MessageFilters) => void;
}) {
  const messages = useQuery(messagesQuery(filters));
  return (
    <div className="nc-page nc-panel-page">
      <PageTitle
        title="Mensajes"
        description="Llegan desde la página de contacto. Son privados y se borran 90 días después de atenderlos o archivarlos."
      />
      <nav className="nc-panel-tabs" aria-label="Estado de los mensajes">
        {messageStatuses.map((estado) => (
          <Link
            key={estado}
            to="/panel/mensajes"
            search={{ estado, pagina: 1 }}
            activeOptions={{ exact: true }}
          >
            {messageStatus[estado].plural}
          </Link>
        ))}
      </nav>
      <QueryState query={messages}>
        {({ rows, total }) => (
          <>
            <p className="nc-panel-help" role="status">
              {total === 1 ? "1 mensaje" : `${total} mensajes`}
            </p>
            {rows.length === 0 && <Notice {...empty[filters.estado]} />}
            {rows.map((row) => (
              <Message key={row.id} row={row} />
            ))}
            <Pager
              page={filters.pagina}
              total={total}
              onChange={(pagina) => onChange({ ...filters, pagina })}
            />
          </>
        )}
      </QueryState>
    </div>
  );
}

type Row = Awaited<
  ReturnType<NonNullable<ReturnType<typeof messagesQuery>["queryFn"]>>
>["rows"][number];

const done: Record<MessageStatus, string> = {
  new: "El mensaje vuelve a estar por atender",
  answered: "Mensaje atendido",
  archived: "Mensaje archivado",
};

function Message({ row }: { row: Row }) {
  const queryClient = useQueryClient();
  const status = row.status as MessageStatus;
  const topic = contactTopics[row.topic as ContactTopic] ?? row.topic;
  const change = useMutation({
    mutationFn: (to: MessageStatus) => setMessageStatus(row.id, status, to),
    onSuccess: (_, to) => toast.success(done[to]),
    onError: (error) => toast.error(errorMessage(error)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["panel", "messages"] }),
  });
  const title = `mensaje-${row.id}`;
  return (
    <article className="nc-panel-card nc-panel-message" aria-labelledby={title}>
      <header>
        <h2 id={title}>{topic}</h2>
        <StatusBadge {...messageStatus[status]} />
      </header>
      <p className="nc-panel-help">
        <strong>{row.name}</strong> · {row.email} ·{" "}
        <time dateTime={row.created_at}>{formatDateTime(row.created_at)}</time>
      </p>
      <p className="nc-panel-text">{row.message}</p>
      <div>
        <Button asChild>
          <a
            href={`mailto:${encodeURIComponent(row.email).replace("%40", "@")}?subject=${encodeURIComponent(`NexoCiudad: ${topic}`)}`}
          >
            <Mail aria-hidden="true" />
            Responder por correo
          </a>
        </Button>
        {status === "new" ? (
          <>
            <Button
              type="button"
              variant="outline"
              disabled={change.isPending}
              onClick={() => change.mutate("answered")}
            >
              <Check aria-hidden="true" />
              Marcar como atendido
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={change.isPending}
              onClick={() => change.mutate("archived")}
            >
              <Archive aria-hidden="true" />
              Archivar
            </Button>
          </>
        ) : (
          <Button
            type="button"
            variant="outline"
            disabled={change.isPending}
            onClick={() => change.mutate("new")}
          >
            <Undo2 aria-hidden="true" />
            Volver a nuevos
          </Button>
        )}
      </div>
    </article>
  );
}
