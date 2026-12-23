import { useEffect, useRef, useState } from "react";

import { ImageProblem, prepareImage, type ReportImage } from "@/lib/report-images";

/** Fotos elegidas en el formulario, con los avisos de las que no se pudieron agregar. */
export function useReportImages() {
  const [images, setImages] = useState<ReportImage[]>([]);
  const [problems, setProblems] = useState<string[]>([]);
  const [preparing, setPreparing] = useState(false);
  const latest = useRef(images);

  function update(next: ReportImage[]) {
    latest.current = next;
    setImages(next);
  }

  useEffect(
    () => () => {
      for (const image of latest.current) URL.revokeObjectURL(image.preview);
    },
    [],
  );

  async function add(files: File[]) {
    setPreparing(true);
    const found: string[] = [];
    // De una en una: varias fotos grandes a la vez pueden agotar la memoria de un teléfono.
    for (const file of files) {
      try {
        update([...latest.current, await prepareImage(file, latest.current)]);
      } catch (caught) {
        const reason =
          caught instanceof ImageProblem ? caught.message : "no se pudo preparar. Prueba con otra.";
        found.push(`«${file.name}» ${reason}`);
      }
    }
    setProblems(found);
    setPreparing(false);
  }

  function remove(id: string) {
    const image = latest.current.find((item) => item.id === id);
    if (image) URL.revokeObjectURL(image.preview);
    update(latest.current.filter((item) => item.id !== id));
    setProblems([]);
  }

  function clear() {
    for (const image of latest.current) URL.revokeObjectURL(image.preview);
    update([]);
    setProblems([]);
  }

  return { images, problems, preparing, add, remove, clear };
}
