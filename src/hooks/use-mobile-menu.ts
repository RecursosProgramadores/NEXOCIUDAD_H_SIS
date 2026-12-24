import { useEffect, useRef, useState } from "react";

/**
 * Menú lateral en móvil: el foco entra al abrir y vuelve al botón al cerrar. Escape lo cierra, y
 * también se cierra si la ventana crece, porque en escritorio la barra siempre está visible.
 */
export function useMobileMenu() {
  const [open, setOpen] = useState(false);
  const openButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const returnTo = openButton.current;
    const desktop = window.matchMedia("(min-width: 681px)");
    const close = () => setOpen(false);
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    closeButton.current?.focus();
    document.addEventListener("keydown", closeOnEscape);
    desktop.addEventListener("change", close);
    return () => {
      document.removeEventListener("keydown", closeOnEscape);
      desktop.removeEventListener("change", close);
      returnTo?.focus();
    };
  }, [open]);

  return { open, setOpen, openButton, closeButton };
}
