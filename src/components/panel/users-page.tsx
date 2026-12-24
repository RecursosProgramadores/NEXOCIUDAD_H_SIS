import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Search, Settings2, UserPlus } from "lucide-react";

import { PageTitle } from "@/components/nexociudad/shared";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatDate } from "@/lib/panel/format";
import { roleNames } from "@/lib/panel/permissions";
import { initials, roleAbout, roleList } from "@/lib/panel/roles";
import { accountsConsoleUrl, accountsQuery, type Account } from "@/lib/panel/settings";

import { useAccess } from "./access";
import { AccountSheet } from "./account-sheet";
import { Notice, QueryState, StatusBadge } from "./panel-states";
import { RoleModules } from "./role-modules";

const filters = {
  todas: { label: "Todas", test: () => true },
  activas: { label: "Activas", test: ({ status }: Account) => status === "active" },
  "sin-rol": { label: "Sin rol", test: ({ roles }: Account) => roles.length === 0 },
  suspendidas: { label: "Suspendidas", test: ({ status }: Account) => status !== "active" },
};
type Filter = keyof typeof filters;

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();

function AddAccount() {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button">
          <UserPlus />
          Añadir a alguien
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={8} className="nc-ptodo" aria-label="Añadir a alguien">
        <h2>Añadir a alguien</h2>
        <ol className="nc-team-steps">
          <li>Crea su cuenta en Supabase, con «Add user».</li>
          <li>Aparecerá en esta lista, sin rol.</li>
          <li>Pulsa «Gestionar» y dale un rol.</li>
        </ol>
        <a href={accountsConsoleUrl()} target="_blank" rel="noreferrer">
          <ExternalLink aria-hidden="true" />
          Abrir Supabase
          <span className="sr-only"> (pestaña nueva)</span>
        </a>
      </PopoverContent>
    </Popover>
  );
}

function Team({ accounts }: { accounts: Account[] }) {
  const { userId } = useAccess();
  const [filter, setFilter] = useState<Filter>("todas");
  const [text, setText] = useState("");
  const [openId, setOpenId] = useState("");
  const query = plain(text);
  const shown = accounts.filter(
    (account) =>
      filters[filter].test(account) &&
      (plain(account.display_name).includes(query) || account.id.startsWith(query)),
  );
  const open = accounts.find(({ id }) => id === openId);
  return (
    <>
      <h2 className="sr-only">Cuentas del equipo</h2>
      <div className="nc-team-tools">
        <div className="nc-chips" role="group" aria-label="Filtrar cuentas">
          {(Object.keys(filters) as Filter[]).map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={filter === id}
              onClick={() => setFilter(id)}
            >
              {filters[id].label} <b>{accounts.filter(filters[id].test).length}</b>
            </button>
          ))}
        </div>
        <label className="nc-team-search">
          <Search aria-hidden="true" />
          <span className="sr-only">Buscar por nombre o identificador</span>
          <input
            type="search"
            placeholder="Buscar por nombre"
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </label>
      </div>
      <p className="sr-only" role="status">
        {shown.length === 1 ? "1 cuenta" : `${shown.length} cuentas`}
      </p>
      {shown.length === 0 ? (
        <Notice title="Ninguna cuenta coincide" description="Prueba con otro filtro o nombre." />
      ) : (
        <ul className="nc-team">
          {shown.map((account) => (
            <li key={account.id} className={account.status === "active" ? "" : "is-off"}>
              <span className="nc-avatar" aria-hidden="true">
                {initials(account.display_name)}
              </span>
              <div className="nc-team-who">
                <h3>
                  {account.display_name}
                  {account.id === userId && <em>Tú</em>}
                </h3>
                <small>
                  Desde el {formatDate(account.created_at)} ·{" "}
                  <span>ID {account.id.slice(0, 8)}</span>
                </small>
              </div>
              <div className="nc-team-roles">
                {account.roles.length === 0 && <StatusBadge label="Sin rol" tone="waiting" />}
                {account.roles.map((role) => {
                  const { icon: Icon } = roleAbout[role];
                  return (
                    <span key={role} className="nc-role">
                      <Icon aria-hidden="true" />
                      {roleNames[role]}
                    </span>
                  );
                })}
              </div>
              <StatusBadge
                label={account.status === "active" ? "Activa" : "Suspendida"}
                tone={account.status === "active" ? "good" : "bad"}
              />
              <Button
                type="button"
                variant="outline"
                aria-label={`Gestionar a ${account.display_name}, ID ${account.id.slice(0, 8)}`}
                onClick={() => setOpenId(account.id)}
              >
                <Settings2 />
                Gestionar
              </Button>
            </li>
          ))}
        </ul>
      )}
      <h2 className="nc-panel-heading">Qué puede hacer cada rol</h2>
      <ul className="nc-roles">
        {roleList.map((role) => {
          const { icon: Icon, does } = roleAbout[role];
          const people = accounts.filter(({ roles }) => roles.includes(role)).length;
          return (
            <li key={role}>
              <Icon aria-hidden="true" />
              <h3>{roleNames[role]}</h3>
              <small>
                {people === 1 ? "1 cuenta" : people ? `${people} cuentas` : "Nadie aún"}
              </small>
              <p>{does}</p>
              <RoleModules roles={[role]} />
            </li>
          );
        })}
      </ul>
      {open && <AccountSheet account={open} onClose={() => setOpenId("")} />}
    </>
  );
}

export function UsersPage() {
  const accounts = useQuery(accountsQuery);
  return (
    <div className="nc-page nc-panel-page">
      <PageTitle
        title="Usuarios y roles"
        description="Quién entra al panel y qué puede hacer."
        action={<AddAccount />}
      />
      <QueryState query={accounts}>{(rows) => <Team accounts={rows} />}</QueryState>
    </div>
  );
}
