// Ubicación de quien reporta: opcional y privada.
import { ArrowRight, Check, MapPin } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import type { ParticipationInput } from "@/lib/community";

export type Location = NonNullable<ParticipationInput["location"]>;

export function LocationField({
  location,
  onChange,
}: {
  location: Location | undefined;
  onChange: (location: Location | undefined) => void;
}) {
  const [status, setStatus] = useState<"idle" | "locating" | "failed">("idle");

  function toggle() {
    if (location) {
      onChange(undefined);
      return;
    }
    if (!("geolocation" in navigator)) {
      setStatus("failed");
      return;
    }
    setStatus("locating");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setStatus("idle");
        onChange({ latitude: coords.latitude, longitude: coords.longitude });
      },
      () => setStatus("failed"),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  return (
    <div className="nc-form-field nc-form-field--full">
      <span>
        Ubicación <small>OPCIONAL</small>
      </span>
      <Button
        type="button"
        variant="outline"
        className="nc-location-button"
        disabled={status === "locating"}
        onClick={toggle}
      >
        <MapPin />
        {location
          ? "Ubicación agregada. Pulsa para quitarla"
          : status === "locating"
            ? "Buscando tu ubicación…"
            : "Agregar mi ubicación actual"}
        <span>{location ? <Check /> : <ArrowRight />}</span>
      </Button>
      <small className="nc-location-help" role="status">
        {status === "failed"
          ? "No pudimos obtener tu ubicación. Puedes enviarlo solo con la referencia."
          : "Úsala solo si estás en el lugar del hecho. La ve el equipo, no el público."}
      </small>
    </div>
  );
}
