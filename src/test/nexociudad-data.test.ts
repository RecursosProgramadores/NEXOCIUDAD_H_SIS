import { describe, expect, it } from "vitest";

import { categories, districts, filterPostsByDistrict, posts } from "@/lib/nexociudad-data";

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

  it("provides an example post for each category", () => {
    expect(categories.every((category) => posts.some((post) => post.category === category.slug))).toBe(true);
  });

  it("filters sample posts to the selected district", () => {
    const amarilisPosts = filterPostsByDistrict(posts, "Amarilis");
    expect(amarilisPosts.length).toBeGreaterThan(0);
    expect(amarilisPosts.every((post) => post.district === "Amarilis")).toBe(true);
  });
});