import { useEffect } from "react";
import { Link, useRouterState } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import {
  isPrivatePath,
  measures,
  saveChoice,
  startAnalytics,
  track,
  trackLink,
  useChoice,
} from "@/lib/analytics";

/** Aviso de medición y registro de visitas. Sin identificadores configurados no hace nada. */
export function Measurement() {
  return measures() ? <Measuring /> : null;
}

function Measuring() {
  const choice = useChoice();
  const path = useRouterState({ select: (state) => state.resolvedLocation?.pathname ?? "" });
  const query = useRouterState({
    select: ({ resolvedLocation }) =>
      resolvedLocation?.pathname === "/buscar"
        ? String((resolvedLocation.search as { q?: unknown }).q ?? "").trim()
        : "",
  });

  useEffect(() => {
    if (choice !== "si" || !path) return;
    startAnalytics(path);
    // El título de la página nueva se escribe justo después de navegar.
    const timer = window.setTimeout(() => {
      track("page_view", { page_title: document.title });
      if (path === "/mapa") track("map_open");
      const alert = document.querySelector<HTMLElement>("[data-alert-level]");
      if (alert) track("alert_open", { level: alert.dataset["alertLevel"] ?? "" });
    });
    return () => window.clearTimeout(timer);
  }, [choice, path]);

  useEffect(() => {
    // Se cuenta que hubo una búsqueda, no lo que se escribió.
    if (query) track("search", { words: query.split(/\s+/).length });
  }, [query]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.("a[href]");
      if (link instanceof HTMLAnchorElement) trackLink(link);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  if (choice !== "" || !path || isPrivatePath(path)) return null;
  return (
    <section className="nc-measure nc-public" aria-label="Medición de visitas">
      <p>
        <strong>¿Nos dejas contar tu visita?</strong> Nos ayuda a saber qué páginas sirven más. No
        enviamos tus datos ni lo que escribes.{" "}
        <Link to="/privacidad" hash="medicion">
          Cómo funciona
        </Link>
      </p>
      <div>
        <Button type="button" variant="outline" onClick={() => saveChoice("no")}>
          Rechazar
        </Button>
        <Button type="button" variant="outline" onClick={() => saveChoice("si")}>
          Aceptar
        </Button>
      </div>
    </section>
  );
}

/** Para ver y cambiar la decisión desde Privacidad. */
export function MeasurementChoice() {
  const choice = useChoice();
  if (!measures()) return <p>Hoy NexoCiudad no usa ningún servicio de medición.</p>;
  return (
    <>
      <p role="status">
        {choice === "si"
          ? "Tu decisión: aceptaste la medición."
          : choice === "no"
            ? "Tu decisión: rechazaste la medición."
            : "Todavía no decidiste: no estamos midiendo tu visita."}
      </p>
      <div className="nc-measure-choice">
        {choice !== "no" && (
          <Button type="button" variant="outline" onClick={() => saveChoice("no")}>
            {choice === "si" ? "Dejar de medir mi visita" : "Rechazar"}
          </Button>
        )}
        {choice !== "si" && (
          <Button type="button" variant="outline" onClick={() => saveChoice("si")}>
            Aceptar la medición
          </Button>
        )}
      </div>
    </>
  );
}
