import { describe, expect, it } from "vitest";

import { categories, districts, filterPostsByDistrict, getPostDateKey, posts } from "@/lib/nexociudad-data";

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

  it("keeps the November demonstration event on its published local calendar date", () => {
    const event = posts.find((post) => post.category === "eventos");
    expect(event).toBeDefined();
    if (!event) return;
    expect(event.published).toBe("12 nov 2026");
    expect(getPostDateKey(event)).toBe("2026-11-12");
    expect(new Date(`${getPostDateKey(event)}T00:00:00Z`).getUTCDay()).toBe(4);
  });
});