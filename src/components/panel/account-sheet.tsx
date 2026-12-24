import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, UserRoundCheck, UserRoundX, X } from "lucide-react";
import { toast } from "sonner";

import { Switch } from "@/components/nexociudad/preferences";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { errorMessage } from "@/lib/panel/errors";
import { formatDate } from "@/lib/panel/format";
import { roleNames, type Role } from "@/lib/panel/permissions";
import { initials, roleAbout, roleList } from "@/lib/panel/roles";
import { grantRole, revokeRole, updateAccount, type Account } from "@/lib/panel/settings";

import { useAccess } from "./access";
import { DecisionDialog, type DecisionCopy } from "./decision-dialog";
import { ErrorText, StatusBadge } from "./panel-states";
import { RoleModules } from "./role-modules";

type Pending = { copy: DecisionCopy; run: () => Promise<void> };

function CopyId({ id }: { id: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      onClick={() => {
        navigator.clipboard.writeText(id).then(
          () => setCopied(true),
          () => toast.error("No se pudo copiar. Selecciona el identificador a mano."),
        );
      }}
    >
      {copied ? <Check /> : <Copy />}
      {copied ? "Copiado" : "Copiar"}
    </Button>
  );
}

/** Todo lo de una cuenta en un solo sitio: nombre, roles y acceso. */
export function AccountSheet({ account, onClose }: { account: Account; onClose: () => void }) {
  const { userId } = useAccess();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState<Pending | null>(null);
  const [open, setOpen] = useState(true);
  // Se monta ya abierta, sin un botón enlazado: hay que recordar adónde volver.
  const [opener] = useState(() => document.activeElement);
  const isSelf = account.id === userId;
  const active = account.status === "active";
  const name = account.display_name;

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["panel"] });
  const rename = useMutation({
    mutationFn: (value: string) => updateAccount(account.id, { display_name: value }),
    onSuccess: async () => {
      await refresh();
      toast.success("Nombre guardado");
    },
  });
  function submitName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get("display_name")).trim();
    if (value && value !== name) rename.mutate(value);
  }

  const askRole = (role: Role, give: boolean) =>
    setPending(
      give
        ? {
            copy: {
              title: `Dar el rol ${roleNames[role]}`,
              description: `${name} podrá usarlo de inmediato.${role === "admin" ? " Un administrador puede cambiarlo todo, incluidos los roles." : ""}`,
              confirm: "Dar rol",
            },
            run: () => grantRole(account.id, role, userId),
          }
        : {
            copy: {
              title: `Retirar el rol ${roleNames[role]}`,
              description: `${name} perderá ese acceso de inmediato.`,
              confirm: "Retirar rol",
              destructive: true,
            },
            run: () => revokeRole(account.id, role),
          },
    );
  const askAccess = () =>
    setPending({
      copy: {
        title: `${active ? "Suspender" : "Reactivar"} a ${name}`,
        description: active
          ? "Perderá el acceso de inmediato. Conserva sus roles por si la reactivas."
          : "Recuperará los roles que tenía.",
        confirm: active ? "Suspender" : "Reactivar",
        destructive: active,
      },
      run: () => updateAccount(account.id, { status: active ? "suspended" : "active" }),
    });

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent
        className="nc-team-sheet nc-panel-dialog"
        // Llega al terminar de salir: así la ficha se desliza antes de desmontarse.
        onCloseAutoFocus={() => {
          if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
          onClose();
        }}
      >
        <header>
          <span className="nc-avatar" aria-hidden="true">
            {initials(name)}
          </span>
          <div>
            <SheetTitle>
              {name}
              {isSelf && <small> (tú)</small>}
            </SheetTitle>
            <SheetDescription>
              En el equipo desde el {formatDate(account.created_at)}
            </SheetDescription>
          </div>
          <SheetClose className="nc-pbutton nc-team-close" aria-label="Cerrar ficha">
            <X aria-hidden="true" />
          </SheetClose>
        </header>

        <div className="nc-team-body">
          <form onSubmit={submitName}>
            <label className="nc-form-field">
              <span>Nombre visible</span>
              <input
                key={name}
                name="display_name"
                required
                maxLength={80}
                defaultValue={name}
                aria-describedby={rename.error ? "nc-cuenta-error" : undefined}
              />
            </label>
            <Button type="submit" variant="outline" disabled={rename.isPending}>
              {rename.isPending ? "Guardando…" : "Guardar nombre"}
            </Button>
            {rename.error && (
              <ErrorText id="nc-cuenta-error">{errorMessage(rename.error)}</ErrorText>
            )}
          </form>

          <section aria-labelledby="nc-cuenta-roles">
            <h3 id="nc-cuenta-roles">Roles</h3>
            <ul className="nc-role-switches">
              {roleList.map((role) => {
                const { icon: Icon, does } = roleAbout[role];
                const has = account.roles.includes(role);
                // Retirarse el propio rol de administrador dejaría el panel sin gestión.
                const locked = isSelf && role === "admin" && has;
                return (
                  <li key={role}>
                    <Icon aria-hidden="true" />
                    <Switch
                      label={roleNames[role]}
                      hint={locked ? "No puedes retirarte este rol." : does}
                      checked={has}
                      disabled={locked}
                      onChange={(give) => askRole(role, give)}
                    />
                  </li>
                );
              })}
            </ul>
            {active ? (
              <RoleModules roles={account.roles} />
            ) : (
              <p className="nc-panel-help">
                Mientras esté suspendida no puede abrir ningún módulo.
              </p>
            )}
          </section>

          <section aria-labelledby="nc-cuenta-acceso">
            <h3 id="nc-cuenta-acceso">Acceso</h3>
            <div className="nc-team-access">
              <StatusBadge
                label={active ? "Activa" : "Suspendida"}
                tone={active ? "good" : "bad"}
              />
              {isSelf ? (
                <small>No puedes suspender tu propia cuenta.</small>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  className={active ? "nc-panel-reject" : ""}
                  onClick={askAccess}
                >
                  {active ? <UserRoundX /> : <UserRoundCheck />}
                  {active ? "Suspender cuenta" : "Reactivar cuenta"}
                </Button>
              )}
            </div>
            <div className="nc-team-id">
              <span>
                <small>Identificador en Supabase</small>
                <code>{account.id}</code>
              </span>
              <CopyId id={account.id} />
            </div>
          </section>
        </div>

        {pending && (
          <DecisionDialog
            copy={pending.copy}
            askReason={false}
            onClose={() => setPending(null)}
            onConfirm={async () => {
              await pending.run();
              await refresh();
              toast.success("Cambio guardado");
            }}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}
