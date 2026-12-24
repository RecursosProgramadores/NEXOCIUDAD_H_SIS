// Obras como dominio: lo que se pide a la base, cómo se convierte y que la dirección antigua siga valiendo.
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { toWork, workColumns, workFields } from "@/domains/works/data";
import * as rules from "@/domains/works/rules";
import * as works from "@/lib/works";

const read = (row: object) => {
  const own = z.object(workFields).parse(row);
  return toWork({
    ...own,
    institution: "Entidad Ficticia",
    affected_area: null,
    occurred_at: null,
    checked_at: null,
    documents: ["Acta | https://www.gob.pe/ficticio", "sin enlace"],
  });
};

describe("dominio de Obras", () => {
  it("pide a la base las mismas columnas, en el mismo orden", () => {
    expect(workColumns).toBe(
      "work_type,work_state,investment_code,executing_unit,work_site,due_on,amount,amount_kind,contractor,progress,progress_on,beneficiaries",
    );
  });

  it("una publicación sin tipo de obra no es una obra", () => {
    expect(read({})).toBeUndefined();
    expect(read({ work_state: "ejecucion", amount: 10 })).toBeUndefined();
  });

  it("un avance sin fecha no se muestra, y un cero sí es un dato", () => {
    expect(read({ work_type: "puentes", progress: 40 })?.progress).toBeNull();
    expect(
      read({ work_type: "puentes", progress: 0, progress_on: "2026-12-01" })?.progress,
    ).toEqual({ value: 0, on: "2026-12-01" });
    expect(read({ work_type: "puentes", amount: 0 })?.amount).toEqual({ value: 0, label: "Monto" });
  });

  it("descarta el documento mal escrito y rechaza un estado que no existe", () => {
    expect(read({ work_type: "puentes" })?.documents).toEqual([
      { title: "Acta", url: "https://www.gob.pe/ficticio" },
    ]);
    expect(() => read({ work_type: "puentes", work_state: "inventado" })).toThrow();
  });

  it("`lib/works` ofrece lo mismo que antes, sin copiarlo", () => {
    expect(works).toMatchObject(rules);
    expect(Object.keys(works).sort()).toEqual([...Object.keys(rules), "readDocuments"].sort());
  });
});
