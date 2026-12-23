import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { toast } from "sonner";

import { PageTitle } from "@/components/nexociudad/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { errorMessage } from "@/lib/panel/errors";
import { roleNames } from "@/lib/panel/permissions";
import { updateDisplayName, updatePassword } from "@/lib/panel/session";

import { useAccess } from "./access";
import { ErrorText, Fact } from "./panel-states";

export function ProfilePage({ onSignOut }: { onSignOut: () => void }) {
  const access = useAccess();
  const queryClient = useQueryClient();
  const [mismatch, setMismatch] = useState(false);
  const rename = useMutation({
    mutationFn: (name: string) => updateDisplayName(access.userId, name),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["panel"] });
      toast.success("Nombre actualizado");
    },
  });
  const changePassword = useMutation({
    mutationFn: updatePassword,
    onSuccess: () => toast.success("Contraseña actualizada"),
  });

  function submitName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    rename.mutate(String(new FormData(event.currentTarget).get("name")));
  }
  function submitPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const password = String(values.get("password"));
    const differs = password !== values.get("repeat");
    setMismatch(differs);
    if (!differs) changePassword.mutate(password, { onSuccess: () => form.reset() });
  }

  const passwordError = mismatch
    ? "Las contraseñas no coinciden."
    : changePassword.error && errorMessage(changePassword.error);

  return (
    <div className="nc-page nc-panel-page">
      <PageTitle
        title="Mi perfil"
        action={
          <Button type="button" variant="outline" onClick={onSignOut}>
            <LogOut />
            Cerrar sesión
          </Button>
        }
      />
      <section className="nc-panel-card">
        <dl className="nc-panel-facts">
          <Fact label="Correo">{access.email}</Fact>
          <Fact label="Roles">
            {access.roles.map((role) => roleNames[role]).join(", ") || "Sin rol"}
          </Fact>
        </dl>
      </section>
      <form className="nc-panel-card nc-panel-form" onSubmit={submitName}>
        <h2>Nombre visible</h2>
        <label className="nc-form-field">
          <span>Así te verá el equipo en el historial</span>
          <Input
            name="name"
            defaultValue={access.displayName}
            required
            maxLength={80}
            aria-describedby={rename.error ? "nc-nombre-error" : undefined}
          />
        </label>
        {rename.error && <ErrorText id="nc-nombre-error">{errorMessage(rename.error)}</ErrorText>}
        <Button type="submit" disabled={rename.isPending}>
          Guardar nombre
        </Button>
      </form>
      <form className="nc-panel-card nc-panel-form" onSubmit={submitPassword}>
        <h2>Contraseña</h2>
        <input type="hidden" name="username" autoComplete="username" value={access.email} />
        <label className="nc-form-field">
          <span>Contraseña nueva (mínimo 10 caracteres)</span>
          <Input
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={10}
          />
        </label>
        <label className="nc-form-field">
          <span>Repite la contraseña</span>
          <Input
            name="repeat"
            type="password"
            autoComplete="new-password"
            required
            aria-invalid={mismatch}
            aria-describedby={passwordError ? "nc-clave-error" : undefined}
          />
        </label>
        {passwordError && <ErrorText id="nc-clave-error">{passwordError}</ErrorText>}
        <Button type="submit" disabled={changePassword.isPending}>
          Cambiar contraseña
        </Button>
      </form>
    </div>
  );
}
