// Avisos antes de escribir: a quién llamar primero.
import { ShieldAlert, TriangleAlert } from "lucide-react";

import { POWER_WARNING, reportChannel } from "@/lib/power";
import { topicHelp } from "@/lib/security";
import { powerTopics } from "./topics";

/** NexoCiudad no atiende averías: primero, el canal que sí las recibe. */
export function PowerNotice({ topic }: { topic: string }) {
  const channel = reportChannel(powerTopics[topic] ?? "");
  return (
    <div className="nc-tour-notice nc-form-field--full" role="status">
      <TriangleAlert aria-hidden="true" />
      <span>
        Avisa primero a{" "}
        <a href={channel.url} target="_blank" rel="noreferrer">
          {channel.name}
          <span className="sr-only"> (en otra pestaña)</span>
        </a>{" "}
        o llama al <a href={`tel:${channel.phone.replace(/\s/g, "")}`}>{channel.phone}</a>.
        NexoCiudad no atiende averías: lo que envíes aquí es solo una referencia. {POWER_WARNING}
      </span>
    </div>
  );
}

/** Antes de escribir: a quién llamar y qué no hay que contar. */
export function SecurityNotice({ topic }: { topic: string }) {
  const help = topicHelp(topic);
  return (
    <div className="nc-tour-notice nc-form-field--full nc-security-form-notice" role="status">
      <ShieldAlert aria-hidden="true" />
      <span>
        Si está pasando ahora, llama al <a href={`tel:${help.number}`}>{help.number}</a> (
        {help.text}). Este envío es privado y nadie lo atiende al momento.
        {topic === "desapariciones" &&
          " Denuncia primero en una comisaría: no hay que esperar 24 horas."}{" "}
        No escribas nombres, placas, teléfonos ni documentos, y no acuses a nadie. No reemplaza una
        denuncia.
      </span>
    </div>
  );
}
