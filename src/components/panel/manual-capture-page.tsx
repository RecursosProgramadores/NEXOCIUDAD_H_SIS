import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Send } from "lucide-react";
import { toast } from "sonner";

import { PageTitle } from "@/components/nexociudad/shared";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { errorMessage, PanelError } from "@/lib/panel/errors";
import { hasRole } from "@/lib/panel/permissions";
import { catalogsQuery } from "@/lib/panel/reports";
import { parseLinks, registerCapture } from "@/lib/panel/source-review";
import { sourcesQuery, type SourceRow } from "@/lib/panel/sources";

import { useAccess } from "./access";
import { ErrorText, Notice, QueryState } from "./panel-states";

type Props = { sourceId?: string | undefined; onSaved: (proposalId: string) => void };

export function ManualCapturePage(props: Props) {
  const { roles } = useAccess();
  const sources = useQuery(sourcesQuery);
  return (
    <div className="nc-page nc-panel-page">
      <Link to="/panel/fuentes" className="nc-panel-back">
        <ArrowLeft aria-hidden="true" />
        Volver a fuentes
      </Link>
      {hasRole(roles, "admin", "source_operator") ? (
        <>
          <PageTitle
            title="Registrar captura"
            description="Copia lo que publicó la fuente. Pasa a revisión: no se publica."
          />
          <QueryState query={sources}>
            {(rows) => <CaptureForm {...props} sources={rows} />}
          </QueryState>
        </>
      ) : (
        <Notice
          tone="denied"
          heading="h1"
          title="Tu rol no puede registrar capturas"
          description="Pueden hacerlo operadores de fuentes y administradores."
        />
      )}
    </div>
  );
}

function CaptureForm({ sources, sourceId, onSaved }: Props & { sources: SourceRow[] }) {
  const queryClient = useQueryClient();
  const catalogs = useQuery(catalogsQuery);
  const enabled = sources.filter((source) => source.status === "enabled");
  const [chosen, setChosen] = useState(
    enabled.some(({ id }) => id === sourceId) ? (sourceId ?? "") : "",
  );
  const source = enabled.find(({ id }) => id === chosen);
  // Un reintento del mismo envío no crea otra captura.
  const [token] = useState(() => crypto.randomUUID());
  const save = useMutation({
    mutationFn: async (form: FormData) => {
      const { invalid } = parseLinks(String(form.get("links") ?? ""));
      if (invalid.length > 0) {
        throw new PanelError("validation", `Esto no es un enlace: ${invalid[0]}`);
      }
      return registerCapture(form, token);
    },
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["panel"] });
      if (result.duplicate) toast.info("Ya estaba registrado: esta es la captura anterior.");
      else toast.success("Captura guardada y enviada a revisión");
      if (result.proposal_id) onSaved(result.proposal_id);
    },
  });

  if (enabled.length === 0) {
    return (
      <Notice
        title="No hay fuentes habilitadas"
        description="Un administrador debe habilitar la fuente antes de registrar lo que publica."
      >
        <Button asChild variant="outline">
          <Link to="/panel/fuentes">Ver fuentes</Link>
        </Button>
      </Notice>
    );
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    save.mutate(new FormData(event.currentTarget));
  }

  return (
    <QueryState query={catalogs}>
      {({ categories, districts }) => (
        <form className="nc-panel-card nc-panel-form" onSubmit={submit}>
          <fieldset disabled={save.isPending}>
            <legend className="sr-only">Captura manual</legend>
            <h2>Original</h2>
            <label className="nc-form-field">
              <span>
                Fuente <b>*</b>
              </span>
              <select
                name="source_id"
                required
                value={chosen}
                onChange={(event) => setChosen(event.target.value)}
              >
                <option value="" disabled>
                  Elige una fuente
                </option>
                {enabled.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="nc-form-field">
              <span>
                Enlace a la publicación <b>*</b>
              </span>
              <input
                name="url"
                type="url"
                required
                maxLength={2000}
                placeholder="https://"
                pattern="https://.+"
                title="Debe empezar por https://"
              />
              <small>
                {source?.allowed_domain && `Tiene que ser de ${source.allowed_domain}. `}
                Usa el enlace de la publicación, no el de la página.
              </small>
            </label>
            <label className="nc-form-field">
              <span>
                Texto original <b>*</b>
              </span>
              <Textarea name="original_text" required maxLength={20_000} rows={8} />
              <small>
                Tal como lo publicó la fuente. Queda como evidencia interna y no se podrá cambiar.
              </small>
            </label>
            <label className="nc-form-field">
              <span>Cuándo lo publicó la fuente</span>
              <input name="occurred_at" type="datetime-local" />
              <small>Hora de Perú.</small>
            </label>
            <h2 className="nc-panel-form-section">Propuesta</h2>
            <label className="nc-form-field">
              <span>
                Título <b>*</b>
              </span>
              <input name="title" required minLength={5} maxLength={160} />
            </label>
            <label className="nc-form-field">
              <span>
                Resumen <b>*</b>
              </span>
              <Textarea name="summary" required minLength={10} maxLength={400} rows={3} />
              <small>Con tus palabras. Es lo que se leerá en la web si se aprueba.</small>
            </label>
            <label className="nc-form-field">
              <span>
                Categoría <b>*</b>
              </span>
              {/* La clave repone la sugerencia de cada fuente. */}
              <select
                key={`categoria-${chosen}`}
                name="category"
                required
                defaultValue={source?.categories[0]?.category.slug ?? ""}
              >
                <option value="" disabled>
                  Elige una opción
                </option>
                {categories.map((item) => (
                  <option key={item.id} value={item.slug}>
                    {item.short_title}
                  </option>
                ))}
              </select>
            </label>
            <label className="nc-form-field">
              <span>Distrito</span>
              <select
                key={`distrito-${chosen}`}
                name="district"
                defaultValue={source?.district?.slug ?? ""}
              >
                <option value="">Toda la ciudad</option>
                {districts.map((item) => (
                  <option key={item.id} value={item.slug}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <h2 className="nc-panel-form-section">Evidencia</h2>
            <label className="nc-form-field">
              <span>Enlaces</span>
              <Textarea name="links" rows={3} placeholder="Uno por línea, hasta 10" />
              <small>
                Incluye aquí el enlace de las fotos de la publicación. No se suben imágenes.
              </small>
            </label>
            <label className="nc-form-field">
              <span>Notas para quien revisa</span>
              <Textarea name="notes" rows={3} maxLength={2000} />
              <small>Qué comprobaste y cómo. No incluyas datos personales.</small>
            </label>
          </fieldset>
          {save.error && <ErrorText>{errorMessage(save.error)}</ErrorText>}
          <div className="nc-panel-form-actions">
            <Button type="submit" disabled={save.isPending}>
              <Send />
              {save.isPending ? "Guardando…" : "Enviar a revisión"}
            </Button>
          </div>
        </form>
      )}
    </QueryState>
  );
}
