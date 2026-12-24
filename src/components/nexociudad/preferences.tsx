import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { MapPin, SlidersHorizontal } from "lucide-react";

import { ALL_DISTRICTS } from "@/lib/district-choice";
import {
  setLessMotion,
  setMenuCollapsed,
  useLessMotion,
  useMenuCollapsed,
} from "@/lib/preferences";
import { DistrictPicker, useCityDistrict } from "./shared";

export function Switch({
  label,
  hint,
  checked,
  onChange,
  className = "",
  disabled = false,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      className={`nc-switch ${className}`}
      onClick={() => onChange(!checked)}
    >
      <span>
        <strong>{label}</strong>
        <small>{hint}</small>
      </span>
      <i aria-hidden="true" />
    </button>
  );
}

/** Distrito elegido, a la vista en el encabezado. Al pulsarlo se abren las preferencias. */
export function Preferences() {
  const { district } = useCityDistrict();
  const collapsed = useMenuCollapsed();
  const lessMotion = useLessMotion();
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const all = district === ALL_DISTRICTS;
  return (
    <>
      <button
        type="button"
        className="nc-prefs-button"
        popoverTarget="nc-preferencias"
        aria-expanded={open}
        aria-controls="nc-preferencias"
      >
        <MapPin aria-hidden="true" />
        <span className="sr-only">Preferencias. Distrito: </span>
        <span>
          {all ? (
            <>
              Todos<b> los distritos</b>
            </>
          ) : (
            district
          )}
        </span>
        <SlidersHorizontal aria-hidden="true" />
      </button>
      <div
        ref={panel}
        id="nc-preferencias"
        popover="auto"
        role="dialog"
        aria-label="Preferencias"
        className="nc-prefs"
        onToggle={(event) => setOpen(event.newState === "open")}
      >
        <h2>Preferencias</h2>
        <DistrictPicker label="Tu distrito" />
        <Switch
          label="Menú compacto"
          hint="Deja solo los iconos"
          checked={collapsed}
          onChange={setMenuCollapsed}
          className="nc-switch--menu"
        />
        <Switch
          label="Menos movimiento"
          hint="Quita las animaciones"
          checked={lessMotion}
          onChange={setLessMotion}
        />
        <p>
          Se guardan solo en este navegador.{" "}
          <Link to="/privacidad" onClick={() => panel.current?.hidePopover()}>
            Privacidad
          </Link>
        </p>
      </div>
    </>
  );
}
