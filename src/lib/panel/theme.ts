import { flushSync } from "react-dom";

import { prefersLessMotion, setPanelTheme, type PanelTheme } from "@/lib/preferences";

/**
 * Cambia el modo del panel. Donde el navegador lo permite, el nuevo se abre en círculo desde el
 * control pulsado; con «menos movimiento», el cambio es inmediato.
 */
export function changeTheme(theme: PanelTheme, from?: Element) {
  const root = document.documentElement;
  const before = root.dataset["theme"];
  const apply = () => flushSync(() => setPanelTheme(theme));
  if (typeof document.startViewTransition !== "function" || prefersLessMotion()) {
    apply();
    return;
  }
  const box = from?.getBoundingClientRect();
  const x = box ? box.left + box.width / 2 : window.innerWidth / 2;
  const y = box ? box.top + box.height / 2 : 0;
  const radius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y),
  );
  const transition = document.startViewTransition(apply);
  transition.ready
    .then(() => {
      // De «Oscuro» a «Según el equipo» puede no cambiar nada a la vista.
      if (root.dataset["theme"] === before) return;
      root.animate(
        { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        {
          duration: 520,
          easing: "cubic-bezier(.4, 0, .2, 1)",
          pseudoElement: "::view-transition-new(root)",
        },
      );
    })
    // Si se interrumpe, el modo ya quedó aplicado.
    .catch(() => {});
}
