# Rules for this repository

- **Git history.** Do not rewrite commits that are already pushed: no force push, rebase, amend or
  squash. Work on a branch and keep it in a working state; `main` is what gets published.
- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`. The schema changes in
  Supabase, only with the owner's explicit authorization.
- **Generated files.** Do not edit a file whose header says it is automatically generated.
- **Secrets.** Do not put secret values in the repo or in `VITE_` variables, which are public. The
  Supabase `service_role` key never goes in browser code.

## Project architecture
- Keep the public city experience organized as TanStack file routes with a shared NexoCiudad interface and content read from Supabase (layers and rules in `ARCHITECTURE.md`); this keeps navigation and category presentation consistent while allowing public pages to remain independently shareable.
