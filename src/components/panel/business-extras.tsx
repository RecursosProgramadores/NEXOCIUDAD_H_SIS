import type { FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useSearch } from "@tanstack/react-router";
import { Eye, Megaphone, Save } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { formatDay } from "@/lib/calendar";
import { limaToday } from "@/lib/commerce";
import {
  commerceTotalsQuery,
  fetchBusinessContact,
  placePromotionsQuery,
  saveBusinessContact,
} from "@/lib/panel/commerce";
import { errorMessage } from "@/lib/panel/errors";
import { editorialStatus } from "@/lib/panel/format";
import { canOpen, hasRole, type EditorialStatus } from "@/lib/panel/permissions";
import { fetchContact } from "@/lib/panel/reports";

import { useAccess } from "./access";
import { ErrorText, QueryState, StatusBadge } from "./panel-states";

/** Todo lo de Comercio: fichas, espacios pagados, solicitudes de la web y totales. */
export function BusinessTabs({ current }: { current: "businesses" | "promotions" }) {
  const { roles } = useAccess();
  const readsRequests = hasRole(roles, "admin", "moderator", "verifier", "editor");
  const totals = useQuery(commerceTotalsQuery(readsRequests));
  const mark = (tab: typeof current) => (tab === current ? "page" : undefined);
  const stats: [string, number | null | undefined][] = [
    ["Negocios publicados", totals.data?.published],
    ["Negocios en revisión", totals.data?.review],
    ["Solicitudes pendientes", totals.data?.requests],
    ["Anuncios activos", totals.data?.sponsored],
    ["Vencen en 7 días", totals.data?.ending],
  ];
  return (
    <>
      <nav className="nc-panel-tabs" aria-label="Secciones de Comercio">
        <Link
          to="/panel/comercio"
          activeOptions={{ exact: true }}
          aria-current={mark("businesses")}
        >
          Negocios
        </Link>
        <Link to="/panel/comercio/promociones" aria-current={mark("promotions")}>
          Destacados y campañas
        </Link>
        {readsRequests && (
          <Link to="/panel/comunidad" search={{ tema: "aviso-negocio" }}>
            Solicitudes
          </Link>
        )}
      </nav>
      {totals.data && (
        <ul className="nc-panel-stats nc-panel-stats--status" aria-label="Totales de Comercio">
          {stats.map(
            ([label, value]) =>
              typeof value === "number" && (
                <li key={label} className="nc-panel-stat">
                  <span>{label}</span>
                  <strong>{value}</strong>
                </li>
              ),
          )}
        </ul>
      )}
    </>
  );
}

export function BusinessExtras({ placeId, status }: { placeId: string; status: EditorialStatus }) {
  const { roles } = useAccess();
  return (
    <div className="nc-panel-pair">
      <Promotions placeId={placeId} canAdd={hasRole(roles, "admin", "editor")} status={status} />
      {canOpen(roles, "contacts") && <Contact placeId={placeId} />}
    </div>
  );
}

function Promotions({
  placeId,
  canAdd,
  status,
}: {
  placeId: string;
  canAdd: boolean;
  status: EditorialStatus;
}) {
  const promotions = useQuery(placePromotionsQuery(placeId));
  const today = limaToday();
  return (
    <section className="nc-panel-card">
      <h2>Destacados y campañas</h2>
      <QueryState query={promotions} rows={2}>
        {(rows) =>
          rows.length ? (
            <ul className="nc-panel-record">
              {rows.map((row) => (
                <li key={row.id}>
                  <Link
                    to="/panel/comercio/promociones/$id"
                    params={{ id: row.id }}
                    className="nc-panel-link"
                  >
                    {row.title}
                  </Link>
                  <StatusBadge {...editorialStatus[row.status]} />
                  <span className="nc-panel-help">
                    Del {formatDay(row.starts_on)} al {formatDay(row.ends_on)}
                    {row.ends_on < today && ". Venció"}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="nc-panel-help">Este negocio no tiene espacios pagados.</p>
          )
        }
      </QueryState>
      {canAdd && status !== "archived" && (
        <Button asChild variant="outline">
          <Link
            to="/panel/comercio/promociones/$id"
            params={{ id: "nuevo" }}
            search={{ negocio: placeId }}
          >
            <Megaphone />
            Destacar este negocio
          </Link>
        </Button>
      )}
    </section>
  );
}

/** Persona con quien se trata. No se carga con la ficha y nunca es pública. */
function Contact({ placeId }: { placeId: string }) {
  // Al crear la ficha desde una solicitud, se puede traer el contacto que dejó.
  const { solicitud } = useSearch({ strict: false }) as { solicitud?: string };
  const contact = useMutation({
    mutationFn: async () => {
      const saved = await fetchBusinessContact(placeId);
      if (saved || !solicitud) return saved;
      const sent = await fetchContact(solicitud);
      return sent && { name: sent.name ?? "", phone: sent.phone ?? "" };
    },
    gcTime: 0,
  });
  const save = useMutation({
    mutationFn: (form: FormData) =>
      saveBusinessContact(placeId, {
        name: String(form.get("name")).trim(),
        phone: String(form.get("phone")).trim(),
      }),
    onSuccess: () => toast.success("Contacto guardado"),
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    save.mutate(new FormData(event.currentTarget));
  }
  return (
    <section className="nc-panel-card">
      <h2>Contacto comercial</h2>
      <p className="nc-panel-help">Dato personal. Solo para el equipo: nunca sale en la web.</p>
      {contact.isSuccess ? (
        <form className="nc-panel-form" onSubmit={submit}>
          <label className="nc-form-field">
            <span>
              Nombre <b>*</b>
            </span>
            <input
              name="name"
              required
              minLength={2}
              maxLength={80}
              defaultValue={contact.data?.name}
            />
          </label>
          <label className="nc-form-field">
            <span>
              Teléfono <b>*</b>
            </span>
            <input
              name="phone"
              type="tel"
              required
              pattern="\+?[0-9 ]{6,20}"
              title="Solo números y espacios"
              defaultValue={contact.data?.phone}
            />
          </label>
          <Button type="submit" disabled={save.isPending}>
            <Save />
            Guardar contacto
          </Button>
        </form>
      ) : (
        <Button
          type="button"
          variant="outline"
          disabled={contact.isPending}
          onClick={() => contact.mutate()}
        >
          <Eye />
          Ver o registrar contacto
        </Button>
      )}
      {(contact.error ?? save.error) && (
        <ErrorText>{errorMessage(contact.error ?? save.error)}</ErrorText>
      )}
    </section>
  );
}
