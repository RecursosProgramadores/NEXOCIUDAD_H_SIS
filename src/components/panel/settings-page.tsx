import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Inbox, Mail, MessageCircle, ScanSearch, TrendingUp } from "lucide-react";
import { toast } from "sonner";

import { Switch } from "@/components/nexociudad/preferences";
import { CategoryIcon, PageTitle } from "@/components/nexociudad/shared";
import { measures } from "@/lib/analytics";
import { contactChannels, contactFormReady } from "@/lib/contact";
import { errorMessage } from "@/lib/panel/errors";
import { categorySettingsQuery, updateCategory, type CategorySetting } from "@/lib/panel/settings";
import { setLessMotion, useLessMotion } from "@/lib/preferences";

import { ErrorText, QueryState, StatusBadge } from "./panel-states";
import { priorityNames } from "./reports-table";
import { ThemePicker } from "./theme";

export function SettingsPage() {
  return (
    <div className="nc-page nc-panel-page">
      <PageTitle title="Configuración" description="Tu panel, la web y los reportes." />
      <div className="nc-settings-top">
        <Appearance />
        <WebStatus />
      </div>
      <CategorySettings />
    </div>
  );
}

function Appearance() {
  const lessMotion = useLessMotion();
  return (
    <section className="nc-panel-card" aria-labelledby="nc-apariencia">
      <h2 id="nc-apariencia">Apariencia</h2>
      <ThemePicker />
      <Switch
        label="Menos movimiento"
        hint="Quita las animaciones"
        checked={lessMotion}
        onChange={setLessMotion}
      />
      <p className="nc-panel-help">Se guarda solo en este navegador.</p>
    </section>
  );
}

/** Lo que depende de variables del sitio. Dice si está puesto, nunca su valor. */
function WebStatus() {
  const { email, whatsapp } = contactChannels();
  const items = [
    { label: "Formulario de contacto", icon: Inbox, ready: contactFormReady() },
    { label: "Correo público", icon: Mail, ready: Boolean(email) },
    { label: "Botón de WhatsApp", icon: MessageCircle, ready: Boolean(whatsapp) },
    { label: "Medición de visitas", icon: TrendingUp, ready: measures() },
    {
      label: "Google Search Console",
      icon: ScanSearch,
      ready: Boolean(import.meta.env["VITE_GOOGLE_SITE_VERIFICATION"]),
    },
  ];
  return (
    <section className="nc-panel-card" aria-labelledby="nc-estado-web">
      <h2 id="nc-estado-web">Conexiones de la web</h2>
      <ul className="nc-web-status">
        {items.map(({ label, icon: Icon, ready }) => (
          <li key={label}>
            <Icon aria-hidden="true" />
            {label}
            <StatusBadge
              label={ready ? "Activo" : "Sin configurar"}
              tone={ready ? "good" : "off"}
            />
          </li>
        ))}
      </ul>
      <p className="nc-panel-help">Se activan al publicar el sitio, no desde aquí.</p>
    </section>
  );
}

type Change = { row: CategorySetting; values: Parameters<typeof updateCategory>[1] };

function CategorySettings() {
  const queryClient = useQueryClient();
  const categories = useQuery(categorySettingsQuery);
  const { queryKey } = categorySettingsQuery;
  const patch = (id: string, values: Change["values"]) =>
    queryClient.setQueryData(queryKey, (rows) =>
      rows?.map((row) => (row.id === id ? { ...row, ...values } : row)),
    );
  const update = useMutation({
    mutationFn: ({ row, values }: Change) => updateCategory(row.id, values),
    // El control responde al momento; si la base lo rechaza, vuelve a su sitio.
    onMutate: async ({ row, values }) => {
      await queryClient.cancelQueries({ queryKey });
      patch(row.id, values);
    },
    onError: (_error, { row }) => {
      patch(row.id, { accepts_reports: row.accepts_reports, report_priority: row.report_priority });
    },
    onSuccess: (_data, { row, values }) => {
      const before =
        values.report_priority === undefined
          ? { accepts_reports: row.accepts_reports }
          : { report_priority: row.report_priority };
      toast.success(`${row.title}: cambio guardado`, {
        action: {
          label: "Deshacer",
          onClick: () => update.mutate({ row: { ...row, ...values }, values: before }),
        },
      });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["panel"] }),
  });
  const save = (row: CategorySetting, values: Change["values"]) => update.mutate({ row, values });

  return (
    <section aria-labelledby="nc-reportes-categoria">
      <h2 id="nc-reportes-categoria" className="nc-panel-heading">
        Reportes por categoría
      </h2>
      <QueryState query={categories}>
        {(rows) => (
          <>
            <p className="nc-panel-help">
              {rows.filter((row) => row.accepts_reports).length} de {rows.length} categorías reciben
              reportes. La prioridad decide cuáles van primero en la bandeja.
            </p>
            {update.error && <ErrorText>{errorMessage(update.error)}</ErrorText>}
            <div className="nc-cats">
              {[...new Set(rows.map((row) => row.group_name))].map((group) => (
                <section key={group} className="nc-panel-card" aria-label={group}>
                  <h3>{group}</h3>
                  <ul>
                    {rows
                      .filter((row) => row.group_name === group)
                      .map((row) => (
                        <Category
                          key={row.id}
                          row={row}
                          disabled={update.isPending}
                          onSave={(values) => save(row, values)}
                        />
                      ))}
                  </ul>
                </section>
              ))}
            </div>
          </>
        )}
      </QueryState>
    </section>
  );
}

function Category({
  row,
  disabled,
  onSave,
}: {
  row: CategorySetting;
  disabled: boolean;
  onSave: (values: Change["values"]) => void;
}) {
  return (
    <li className={row.accepts_reports ? "is-on" : ""}>
      <span className="nc-cat-icon">
        <CategoryIcon name={row.icon} />
      </span>
      <Switch
        label={row.title}
        hint={`${row.accepts_reports ? "Recibe reportes" : "No recibe reportes"}${row.is_active ? "" : " · oculta en la web"}`}
        checked={row.accepts_reports}
        onChange={(accepts_reports) => !disabled && onSave({ accepts_reports })}
      />
      {row.accepts_reports && (
        <fieldset className="nc-segments">
          <legend>
            Prioridad<span className="sr-only"> de {row.title}</span>
          </legend>
          {Object.entries(priorityNames).map(([value, label]) => (
            <label key={value} className={value === "1" ? "is-high" : ""}>
              <input
                type="radio"
                name={`prioridad-${row.id}`}
                value={value}
                checked={String(row.report_priority) === value}
                onChange={() => !disabled && onSave({ report_priority: Number(value) })}
              />
              <span>{label}</span>
            </label>
          ))}
        </fieldset>
      )}
    </li>
  );
}
