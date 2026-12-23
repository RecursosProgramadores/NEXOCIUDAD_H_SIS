// Foto, titular y dato de cada distrito en la portada del inicio.
import amarilisLarge from "@/assets/portadas/amarilis-1600.webp";
import amarilisSmall from "@/assets/portadas/amarilis-800.webp";
import cityLarge from "@/assets/portadas/ciudad-1600.webp";
import citySmall from "@/assets/portadas/ciudad-800.webp";
import huanucoLarge from "@/assets/portadas/huanuco-1600.webp";
import huanucoSmall from "@/assets/portadas/huanuco-800.webp";
import pillcoLarge from "@/assets/portadas/pillco-marca-1600.webp";
import pillcoSmall from "@/assets/portadas/pillco-marca-800.webp";
import { ALL_DISTRICTS } from "@/lib/district-choice";

export type Scene = {
  large: string;
  small: string;
  /** Qué parte de la foto no puede quedar cortada. */
  focus: string;
  /** Dato del lugar. Capitales según las leyes 23419 y 27258. */
  fact?: string;
  title: [string, string];
};

const city: Scene = {
  large: cityLarge,
  small: citySmall,
  focus: "48% 78%",
  title: ["Una Huánuco más informada,", "más conectada."],
};
const scenes: Record<string, Scene> = {
  Huánuco: {
    large: huanucoLarge,
    small: huanucoSmall,
    focus: "20% 62%",
    fact: "Capital de la provincia y de la región",
    title: ["Huánuco más informada,", "más conectada."],
  },
  Amarilis: {
    large: amarilisLarge,
    small: amarilisSmall,
    focus: "50% 60%",
    fact: "Distrito con capital en Paucarbamba",
    title: ["Amarilis más informado,", "más conectado."],
  },
  "Pillco Marca": {
    large: pillcoLarge,
    small: pillcoSmall,
    focus: "24% 58%",
    fact: "Distrito con capital en Cayhuayna",
    title: ["Pillco Marca más informado,", "más conectado."],
  },
};

/** Un distrito nuevo sin foto propia usa la vista de la ciudad, nunca la de otro distrito. */
export const sceneFor = (district: string): Scene =>
  scenes[district] ??
  (district === ALL_DISTRICTS
    ? city
    : { ...city, title: [`${district} más informado,`, "más conectado."] });
