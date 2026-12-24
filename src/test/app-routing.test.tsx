import { QueryClient } from "@tanstack/react-query";
import { createRouter, isNotFound, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";
import { Route as categoryRoute } from "@/routes/categoria.$slug";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });

  it("categoría: 404 si no existe, y deja pasar la que sí", async () => {
    const loader = categoryRoute.options.loader as unknown as (context: object) => Promise<{
      category: { slug: string };
    }>;
    const context = { queryClient: new QueryClient() };
    const missing = await loader({ context, params: { slug: "no-existe" } }).catch(
      (error: unknown) => error,
    );
    expect(isNotFound(missing)).toBe(true);
    const found = await loader({ context, params: { slug: "agua" } });
    expect(found.category.slug).toBe("agua");
  });
});
