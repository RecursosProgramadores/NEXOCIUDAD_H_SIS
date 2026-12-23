import "@testing-library/jest-dom/vitest";
import { configure } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// La primera página tarda más de un segundo en dibujarse si toda la batería corre a la vez.
configure({ asyncUtilTimeout: 4000 });
vi.setConfig({ testTimeout: 15_000 });

// El distrito elegido se guarda en el navegador y no debe pasar de una prueba a otra.
afterEach(() => window.localStorage.clear());

Object.defineProperty(window, "scrollTo", {
  writable: true,
  value: () => {},
});

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
  }),
});

// Las pruebas nunca deben llegar a la base real, aunque exista un .env.local con su conexión.
import.meta.env["VITE_SUPABASE_URL"] = "";
import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] = "";
globalThis.fetch = () => Promise.reject(new Error("Las pruebas no pueden usar la red."));
