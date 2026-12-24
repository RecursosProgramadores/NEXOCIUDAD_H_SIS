import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, LockKeyhole } from "lucide-react";

import { BrandName, NexoMark } from "@/components/nexociudad/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { errorMessage } from "@/lib/panel/errors";
import { signIn } from "@/lib/panel/session";

import { ErrorText } from "./panel-states";

export function LoginPage({ onSignedIn }: { onSignedIn: () => Promise<unknown> }) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError("");
    try {
      await signIn(String(form.get("email")).trim(), String(form.get("password")));
      await onSignedIn();
    } catch (caught) {
      setError(errorMessage(caught));
      setPending(false);
    }
  }

  return (
    <main className="nc-app-shell nc-panel nc-panel-login">
      <form method="post" onSubmit={submit} aria-describedby="nc-login-ayuda">
        <span className="nc-brand">
          <span className="nc-brand-mark">
            <NexoMark />
          </span>
          <BrandName />
        </span>
        <span className="nc-panel-place">Panel del equipo</span>
        <h1>Inicia sesión</h1>
        <label className="nc-form-field">
          <span>Correo</span>
          <Input
            name="email"
            type="email"
            autoComplete="username"
            required
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "nc-login-error" : undefined}
          />
        </label>
        <label className="nc-form-field">
          <span>Contraseña</span>
          <Input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "nc-login-error" : undefined}
          />
        </label>
        {error && <ErrorText id="nc-login-error">{error}</ErrorText>}
        <Button type="submit" disabled={pending}>
          <LockKeyhole />
          {pending ? "Entrando…" : "Entrar"}
        </Button>
        <p id="nc-login-ayuda" className="nc-panel-help">
          Solo para el equipo. Si no puedes entrar, pide ayuda a un administrador.
        </p>
        <Link to="/" className="nc-text-link">
          Ir a la web pública <ArrowRight aria-hidden="true" />
        </Link>
      </form>
    </main>
  );
}
