import { describe, expect, it } from "vitest";

import { categories, districts, normalizeText } from "@/lib/nexociudad-data";

describe("Temas y distritos", () => {
  it("incluye las 16 categorías y los tres distritos", () => {
    expect(categories).toHaveLength(16);
    expect(districts).toEqual(["Huánuco", "Amarilis", "Pillco Marca"]);
  });

  it("compara textos sin tildes ni mayúsculas", () => {
    expect(normalizeText(" TRÁNSITO ")).toBe("transito");
  });
});
