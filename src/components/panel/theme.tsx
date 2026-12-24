import { Moon, Sun } from "lucide-react";

import { changeTheme } from "@/lib/panel/theme";
import { usePanelDark, usePanelTheme, type PanelTheme } from "@/lib/preferences";

/** Botón de la cabecera y del menú del teléfono. */
export function ThemeToggle() {
  const dark = usePanelDark();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Modo oscuro"
      className="nc-pbutton nc-ptheme"
      data-hint={dark ? "Pasar a claro" : "Pasar a oscuro"}
      onClick={(event) => changeTheme(dark ? "claro" : "oscuro", event.currentTarget)}
    >
      <Sun aria-hidden="true" />
      <Moon aria-hidden="true" />
    </button>
  );
}

const options: { value: PanelTheme; label: string; looks: string[] }[] = [
  { value: "claro", label: "Claro", looks: ["light"] },
  { value: "oscuro", label: "Oscuro", looks: ["dark"] },
  { value: "sistema", label: "Según el equipo", looks: ["light", "dark"] },
];

/** Los tres modos, con una muestra de cómo queda el panel. */
export function ThemePicker() {
  const theme = usePanelTheme();
  return (
    <fieldset className="nc-themes">
      <legend className="sr-only">Modo del panel</legend>
      {options.map(({ value, label, looks }) => (
        <label key={value}>
          <input
            type="radio"
            name="tema"
            value={value}
            checked={theme === value}
            onChange={(event) =>
              changeTheme(value, event.currentTarget.parentElement ?? event.currentTarget)
            }
          />
          <span className="nc-theme-sample" aria-hidden="true">
            {looks.map((look) => (
              <i key={look} className={`nc-theme-${look}`}>
                <b />
                <em />
                <em />
              </i>
            ))}
          </span>
          <span>{label}</span>
        </label>
      ))}
    </fieldset>
  );
}
