/** El formulario avisa de que guardar una foto es confirmar que hay permiso para usarla. */
export const DEFAULT_LICENSE = "uso autorizado";

/** Descripción para lectores de pantalla a partir del título. La base pide de 5 a 200 letras. */
export const imageAlt = (title: string) =>
  (title.length < 5 ? `Foto de ${title}` : title).slice(0, 200);
