# NexoCiudad public experience

> First stage only. For the current state see `ARCHITECTURE.md` and `CHANGELOG.md`.

- [x] Replace the starter screen with a responsive Huánuco homepage and shared navigation.
- [x] Add all 16 category pages, district filtering, search, publication details, and agenda.
- [x] Add a clearly illustrative map and report form (connected to Supabase on 2026-12-20).
- [x] Add Spanish page metadata, responsive navigation, and demonstration-content checks.
- [x] Run final preview diagnostics, route flow checks, and commit the changes.
- [x] Fix the monthly agenda event date rendering and month navigation without changing demo dates.
- [x] Make the mobile navigation keyboard-operable with Escape, focus management, and inert closed links.
- [x] Fix confirmed horizontal overflow at 320, 375, 390, 768, 1024, 1440, and 1920 px.
- [x] Route Services navigation to the existing service categories without duplicating categories.
- [x] Replace invalid agenda tabs, add skip link, pressed states, share feedback, photo size check, and accent-insensitive search.
- [ ] Review very small text sizes (7-9 px) and colour contrast; needs a design decision.
- [x] Return real HTTP 404 responses for unknown URLs, category slugs, and publication IDs; retain 200 for valid routes.
- [ ] Patch Vite 8.1.5 (GHSA-p4f5-76q4-ffq7); recorded as pending, needs approval to change dependencies. Until then run dev with `--host 127.0.0.1`.
- [x] Run relevant tests and real HTTP/responsive/keyboard verification; report remaining blockers and risks.