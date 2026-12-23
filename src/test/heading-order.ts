import { screen } from "@testing-library/react";
import { expect } from "vitest";

const headings = () => [...document.querySelectorAll("h1, h2, h3, h4, h5, h6")];

/** Los saltos de nivel de la página, como «h1 Empleos → h3 Todavía no hay…». */
export function headingJumps(): string[] {
  const list = headings();
  return list.flatMap((heading, index) => {
    const before = list[index - 1];
    if (!before || Number(heading.tagName[1]) <= Number(before.tagName[1]) + 1) return [];
    return [before, heading]
      .map((item) => `${item.tagName.toLowerCase()} ${item.textContent}`)
      .join(" → ");
  });
}

/** El aviso de lista vacía está con su nivel, y ningún encabezado de la página se salta uno. */
export function expectEmptyNotice(name: string, level: 2 | 3) {
  const notice = screen.getByRole("heading", { name });
  expect(notice.closest(".nc-empty-state")).not.toBeNull();
  expect(notice.tagName).toBe(`H${level}`);
  expect(document.querySelectorAll("h1")).toHaveLength(1);
  expect(headingJumps()).toEqual([]);
}
