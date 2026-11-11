import { describe, expect, it } from "vitest";

import { categories, districts, posts } from "@/lib/nexociudad-data";

describe("NexoCiudad public demonstration content", () => {
  it("includes the 16 requested public categories", () => {
    expect(categories).toHaveLength(16);
  });

  it("starts with Huánuco and only the three requested districts", () => {
    expect(districts).toEqual(["Huánuco", "Amarilis", "Pillco Marca"]);
  });

  it("clearly identifies every sample post as illustrative demonstration content", () => {
    expect(posts.length).toBeGreaterThan(0);
    expect(posts.every((post) => /demostración|ejemplo|orientación/i.test(`${post.source} ${post.status}`))).toBe(true);
  });
});