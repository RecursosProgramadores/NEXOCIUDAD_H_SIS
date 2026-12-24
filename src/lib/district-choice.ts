// Distrito elegido por la persona. Se recuerda solo en su navegador; nunca se envía a la base.
import { useSyncExternalStore } from "react";

export const ALL_DISTRICTS = "Todos";
const KEY = "nexociudad:distrito";
const listeners = new Set<() => void>();
// Respaldo si el navegador no permite guardar (por ejemplo, almacenamiento bloqueado).
let memory = ALL_DISTRICTS;

function read(): string {
  try {
    return window.localStorage.getItem(KEY) ?? ALL_DISTRICTS;
  } catch {
    return memory;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function saveDistrict(name: string) {
  memory = name;
  try {
    window.localStorage.setItem(KEY, name);
  } catch {
    // Vale mientras la página siga abierta.
  }
  listeners.forEach((listener) => listener());
}

/** El servidor dibuja «Todos»; el navegador aplica la elección guardada al cargar. */
export function useSavedDistrict() {
  return useSyncExternalStore(subscribe, read, () => ALL_DISTRICTS);
}
