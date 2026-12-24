import { useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ExternalLink, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { errorMessage } from "@/lib/panel/errors";
import { formatDate, type Tone } from "@/lib/panel/format";
import { hasRole, type EditorialStatus } from "@/lib/panel/permissions";
import {
  addMedia,
  addSource,
  isEditorialImage,
  placeMediaQuery,
  groupOwner,
  newsOwner,
  placeOwner,
  placeNotesQuery,
  placeSourcesQuery,
  removeSource,
  reviewMedia,
  saveNotes,
  updateMedia,
  uploadEditorialImage,
  type MediaOwner,
  type MediaStatus,
  type PlaceMedia,
} from "@/lib/panel/tourism";
import { DEFAULT_LICENSE } from "@/lib/panel/image-details";
import { IMAGE_TYPES } from "@/lib/report-images";
import { formatFullDate, youtubeThumbnail } from "@/lib/tourism";

import { useAccess } from "./access";
import { ErrorText, QueryState, StatusBadge } from "./panel-states";
import { useTeamName } from "./review-history";

const mediaStatus: Record<MediaStatus, { label: string; tone: Tone }> = {
  pending: { label: "Pendiente de revisión", tone: "waiting" },
  approved: { label: "Aprobado", tone: "good" },
  rejected: { label: "Descartado", tone: "off" },
};

/** Fotos, videos, fuentes y pendientes. Se guardan aparte de la ficha. */
export function PlaceExtras({ placeId, status }: { placeId: string; status: EditorialStatus }) {
  const { roles } = useAccess();
  const verifies = hasRole(roles, "admin", "verifier");
  const edits =
    verifies || (hasRole(roles, "editor") && (status === "draft" || status === "in_review"));
  return (
    <>
      <MediaCard owner={placeOwner(placeId)} edits={edits} verifies={verifies} />
      <div className="nc-panel-pair">
        <SourcesCard placeId={placeId} edits={edits} />
        <NotesCard placeId={placeId} edits={hasRole(roles, "admin", "editor", "verifier")} />
      </div>
    </>
  );
}

/** Galería del evento cultural: fotos con licencia y videos de YouTube solo enlazados. */
export function CultureExtras({ groupId, status }: { groupId: string; status: EditorialStatus }) {
  const { roles } = useAccess();
  const verifies = hasRole(roles, "admin", "verifier");
  const edits =
    verifies || (hasRole(roles, "editor") && (status === "draft" || status === "in_review"));
  return <MediaCard owner={groupOwner(groupId)} edits={edits} verifies={verifies} />;
}

/** Fotos de un establecimiento de salud. La primera aprobada sale en el directorio. */
export function FacilityPhotos({ placeId, status }: { placeId: string; status: EditorialStatus }) {
  const { roles } = useAccess();
  const verifies = hasRole(roles, "admin", "verifier");
  const edits =
    verifies || (hasRole(roles, "editor") && (status === "draft" || status === "in_review"));
  return <MediaCard owner={placeOwner(placeId)} edits={edits} verifies={verifies} />;
}

/** Fotos autorizadas y videos enlazados de una noticia. La primera aprobada es la principal. */
export function NewsMedia({ id, status }: { id: string; status: EditorialStatus }) {
  const { roles } = useAccess();
  const verifies = hasRole(roles, "admin", "verifier");
  const edits =
    verifies || (hasRole(roles, "editor") && (status === "draft" || status === "in_review"));
  return <MediaCard owner={newsOwner(id)} edits={edits} verifies={verifies} />;
}

function useSaved(message: string, done?: () => void) {
  const queryClient = useQueryClient();
  return {
    onSuccess: async () => {
      toast.success(message);
      done?.();
      await queryClient.invalidateQueries({ queryKey: ["panel"] });
    },
  };
}

type Rights = { edits: boolean; verifies: boolean };

export function MediaCard({ owner, edits, verifies }: { owner: MediaOwner } & Rights) {
  const media = useQuery(placeMediaQuery(owner));
  const { userId } = useAccess();
  const [adding, setAdding] = useState<"image" | "video" | null>(null);
  const add = useMutation({
    mutationFn: ({ kind, form }: { kind: "image" | "video"; form: FormData }) =>
      addMedia(owner, userId, kind, form),
    ...useSaved("Agregado. Falta revisarlo", () => setAdding(null)),
  });
  return (
    <section className="nc-panel-card" aria-labelledby="fotos-videos">
      <h2 id="fotos-videos">Fotos y videos</h2>
      <p className="nc-panel-help">
        Solo se publica lo aprobado. Usa fotos propias, cedidas o con licencia libre; nunca de otra
        web sin permiso, ni de menores sin autorización. Los videos se enlazan desde YouTube, no se
        descargan.
      </p>
      <QueryState query={media} rows={2}>
        {(rows) =>
          rows.length ? (
            <ul className="nc-panel-photos">
              {rows.map((item) => (
                <MediaItem
                  key={item.id}
                  owner={owner}
                  item={item}
                  edits={edits}
                  verifies={verifies}
                />
              ))}
            </ul>
          ) : (
            <p className="nc-panel-help">Esta ficha no tiene fotos ni videos.</p>
          )
        }
      </QueryState>
      {edits && adding && (
        <MediaForm
          key={adding}
          kind={adding}
          error={add.error}
          saving={add.isPending}
          onCancel={() => setAdding(null)}
          onSubmit={(form) => add.mutate({ kind: adding, form })}
        />
      )}
      {edits && !adding && (
        <div className="nc-panel-form-actions nc-panel-add">
          <Button type="button" variant="outline" onClick={() => setAdding("image")}>
            <Plus />
            Agregar foto
          </Button>
          <Button type="button" variant="outline" onClick={() => setAdding("video")}>
            <Plus />
            Agregar video
          </Button>
        </div>
      )}
    </section>
  );
}

function MediaItem({
  owner,
  item,
  edits,
  verifies,
}: { owner: MediaOwner; item: PlaceMedia } & Rights) {
  const teamName = useTeamName();
  const [editing, setEditing] = useState(false);
  const [broken, setBroken] = useState(false);
  const isVideo = item.kind === "video";
  const review = useMutation({
    mutationFn: (status: MediaStatus) => reviewMedia(owner, item.id, status),
    ...useSaved("Revisión guardada"),
  });
  const update = useMutation({
    mutationFn: (form: FormData) => updateMedia(owner, item, form),
    ...useSaved("Guardado. Hay que revisarlo de nuevo", () => setEditing(false)),
  });
  if (editing)
    return (
      <li className="nc-panel-media-edit">
        <MediaForm
          kind={isVideo ? "video" : "image"}
          item={item}
          error={update.error}
          saving={update.isPending}
          onCancel={() => setEditing(false)}
          onSubmit={(form) => update.mutate(form)}
        />
      </li>
    );
  const step = (status: MediaStatus, label: string, icon: ReactNode) =>
    verifies &&
    item.status !== status && (
      <Button
        type="button"
        variant="outline"
        disabled={review.isPending || (status === "approved" && broken)}
        onClick={() => review.mutate(status)}
      >
        {icon}
        {label}
      </Button>
    );
  return (
    <li>
      {broken ? (
        <p className="nc-panel-media-broken">
          {isVideo ? "El video no está disponible." : "La imagen no carga."}
        </p>
      ) : (
        <img
          className="nc-panel-media-thumb"
          src={isVideo && item.youtube_id ? youtubeThumbnail(item.youtube_id) : item.url}
          alt={item.alt_text ?? `Miniatura: ${item.title}`}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setBroken(true)}
          // YouTube devuelve una imagen gris de 120 px cuando el video no existe.
          onLoad={(event) => setBroken(isVideo && event.currentTarget.naturalWidth === 120)}
        />
      )}
      <div>
        <p className="nc-panel-media-title">
          <strong>{item.title}</strong>
          <StatusBadge {...mediaStatus[item.status as MediaStatus]} />
        </p>
        <p className="nc-panel-help">
          {isVideo ? "Video" : "Foto"} · {isVideo ? "Canal" : "Autoría"}: {item.author ?? "falta"}
          {item.license && item.license !== DEFAULT_LICENSE && ` · ${item.license}`}
          {item.is_official && " · Cuenta oficial"} · Agregado el {formatDate(item.created_at)}
          {item.reviewed_at &&
            ` · Revisado por ${teamName(item.reviewed_by)} el ${formatDate(item.reviewed_at)}`}
        </p>
        <div className="nc-panel-form-actions">
          {step("approved", "Aprobar", <Check />)}
          {step("rejected", "Descartar", <X />)}
          {edits && (
            <Button type="button" variant="ghost" onClick={() => setEditing(true)}>
              <Pencil />
              Editar
            </Button>
          )}
          <Button asChild variant="ghost">
            <a href={item.source_url ?? item.url} target="_blank" rel="noopener noreferrer">
              <ExternalLink />
              Ver el origen
            </a>
          </Button>
        </div>
        {review.error && <ErrorText>{errorMessage(review.error)}</ErrorText>}
      </div>
    </li>
  );
}

function MediaForm({
  kind,
  item,
  error,
  saving,
  onSubmit,
  onCancel,
}: {
  kind: "image" | "video";
  item?: PlaceMedia;
  error: Error | null;
  saving: boolean;
  onSubmit: (form: FormData) => void;
  onCancel: () => void;
}) {
  const isVideo = kind === "video";
  const [uploaded, setUploaded] = useState<string>();
  const upload = useMutation({ mutationFn: uploadEditorialImage, onSuccess: setUploaded });
  // Una foto subida ya tiene su enlace: no hace falta enseñarlo.
  const ownPhoto = uploaded ?? (item && isEditorialImage(item.url) ? item.url : undefined);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit(new FormData(event.currentTarget));
  }
  return (
    <form
      className="nc-panel-form nc-panel-subform"
      onSubmit={submit}
      aria-label={`${item ? "Editar" : "Agregar"} ${isVideo ? "video" : "foto"}`}
    >
      {!isVideo && (
        <label className="nc-form-field">
          <span>Subir una foto propia o autorizada</span>
          <input
            type="file"
            accept={IMAGE_TYPES}
            disabled={upload.isPending}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) upload.mutate(file);
            }}
          />
          <small role="status">
            {upload.isPending
              ? "Convirtiendo y subiendo…"
              : uploaded
                ? "Foto lista. Pon el título y el autor, y guarda."
                : "JPG, PNG o WebP, hasta 5 MB. Se guarda en WebP. También puedes pegar un enlace."}
          </small>
        </label>
      )}
      {upload.error && <ErrorText>{errorMessage(upload.error)}</ErrorText>}
      {ownPhoto ? (
        <input type="hidden" name="url" value={ownPhoto} />
      ) : (
        <TextField
          name="url"
          label={isVideo ? "Enlace o identificador de YouTube" : "O pega el enlace de la imagen"}
          value={item?.url}
          required
        />
      )}
      <TextField name="title" label="Título" value={item?.title} required min={2} max={200} />
      <TextField
        name="author"
        label={isVideo ? "Canal" : "Autor de la foto"}
        value={item?.author}
        required
        min={2}
        max={200}
      />
      {isVideo ? (
        <label className="nc-panel-check">
          <input type="checkbox" name="is_official" defaultChecked={item?.is_official ?? false} />
          <span>
            Es oficial: de una institución, de quien organiza o de quien administra el lugar
          </span>
        </label>
      ) : (
        <p className="nc-panel-help">
          Al guardar confirmas que la foto es propia o que tienes permiso para usarla.
        </p>
      )}
      {error && <ErrorText>{errorMessage(error)}</ErrorText>}
      <div className="nc-panel-form-actions">
        <Button type="submit" disabled={saving || upload.isPending}>
          <Save />
          {saving ? "Guardando…" : "Guardar"}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}

function TextField({
  name,
  label,
  value,
  required = false,
  min,
  max,
  help,
}: {
  name: string;
  label: string;
  value?: string | null | undefined;
  required?: boolean;
  min?: number;
  max?: number;
  help?: string;
}) {
  return (
    <label className="nc-form-field">
      <span>
        {label} {required && <b>*</b>}
      </span>
      <input
        name={name}
        defaultValue={value ?? ""}
        required={required}
        minLength={min}
        maxLength={max}
      />
      {help && <small>{help}</small>}
    </label>
  );
}

function SourcesCard({ placeId, edits }: { placeId: string; edits: boolean }) {
  const sources = useQuery(placeSourcesQuery(placeId));
  const { userId } = useAccess();
  const [adding, setAdding] = useState(false);
  const add = useMutation({
    mutationFn: (form: FormData) => addSource(placeId, userId, form),
    ...useSaved("Fuente agregada", () => setAdding(false)),
  });
  const remove = useMutation({ mutationFn: removeSource, ...useSaved("Fuente quitada") });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    add.mutate(new FormData(event.currentTarget));
  }
  return (
    <section className="nc-panel-card" aria-labelledby="fuentes-ficha">
      <h2 id="fuentes-ficha">Fuentes consultadas</h2>
      <QueryState query={sources} rows={2}>
        {(rows) => (
          <ul className="nc-panel-sources">
            {rows.map((source) => (
              <li key={source.id}>
                <div>
                  <a href={source.url} target="_blank" rel="noopener noreferrer">
                    {source.title}
                  </a>
                  <small>
                    {source.is_official ? "Fuente oficial" : "Referencia, no oficial"} · Consultada
                    el {formatFullDate(source.checked_on)}
                  </small>
                </div>
                {edits && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Quitar la fuente ${source.title}`}
                    disabled={remove.isPending}
                    onClick={() => remove.mutate(source.id)}
                  >
                    <Trash2 />
                  </Button>
                )}
              </li>
            ))}
            {rows.length === 0 && <li>Aún no hay fuentes.</li>}
          </ul>
        )}
      </QueryState>
      {remove.error && <ErrorText>{errorMessage(remove.error)}</ErrorText>}
      {edits && adding && (
        <form
          className="nc-panel-form nc-panel-subform"
          aria-label="Agregar fuente"
          onSubmit={submit}
        >
          <TextField name="title" label="Nombre" required min={3} max={200} />
          <TextField name="url" label="Enlace" required max={600} />
          <label className="nc-panel-check">
            <input type="checkbox" name="is_official" />
            <span>Es una fuente oficial</span>
          </label>
          {add.error && <ErrorText>{errorMessage(add.error)}</ErrorText>}
          <div className="nc-panel-form-actions">
            <Button type="submit" disabled={add.isPending}>
              Guardar
            </Button>
            <Button type="button" variant="ghost" onClick={() => setAdding(false)}>
              Cancelar
            </Button>
          </div>
        </form>
      )}
      {edits && !adding && (
        <Button type="button" variant="outline" onClick={() => setAdding(true)}>
          <Plus />
          Agregar fuente
        </Button>
      )}
    </section>
  );
}

function NotesCard({ placeId, edits }: { placeId: string; edits: boolean }) {
  const notes = useQuery(placeNotesQuery(placeId));
  const save = useMutation({
    mutationFn: (text: string) => saveNotes(placeId, text),
    ...useSaved("Pendientes guardados"),
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    save.mutate(String(new FormData(event.currentTarget).get("notes") ?? ""));
  }
  return (
    <section className="nc-panel-card" aria-labelledby="pendientes-ficha">
      <h2 id="pendientes-ficha">Datos pendientes</h2>
      <p className="nc-panel-help">Nota interna. Nunca se muestra al público.</p>
      <QueryState query={notes} rows={2}>
        {(text) => (
          <form key={text} className="nc-panel-form" onSubmit={submit}>
            <Textarea
              name="notes"
              aria-labelledby="pendientes-ficha"
              rows={7}
              maxLength={3000}
              defaultValue={text}
              readOnly={!edits}
            />
            {save.error && <ErrorText>{errorMessage(save.error)}</ErrorText>}
            {edits && (
              <Button type="submit" variant="outline" disabled={save.isPending}>
                <Save />
                Guardar pendientes
              </Button>
            )}
          </form>
        )}
      </QueryState>
    </section>
  );
}
