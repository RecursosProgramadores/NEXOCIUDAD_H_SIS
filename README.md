# NexoCiudad

Información y participación ciudadana para Huánuco, Perú. Dominio previsto,
todavía sin comprar: `nexociudad.com`.

TanStack Start, React 19, Vite, Tailwind y Supabase. El proyecto nació en
[Lovable](https://lovable.dev/projects/08918874-3b5c-4e74-b9d1-ad48e08a0ddb) y sigue conectado: lo
que llega a `main` también se sincroniza allí. Lee `AGENTS.md` antes de cambiar la base.

## Trabajar en local

Necesitas Node.js 22 y [Bun](https://bun.sh) 1.5.0.

```sh
bun install --frozen-lockfile
cp .env.example .env.local   # completa las dos variables de Supabase
bun run dev --host 127.0.0.1 --port 8090
```

No quites `--host 127.0.0.1`: sin él, el servidor queda abierto a toda la red.

| Comando             | Qué hace                                                                        |
| ------------------- | ------------------------------------------------------------------------------- |
| `bun run dev`       | Servidor local. Siempre con `--host 127.0.0.1`                                  |
| `bun run verificar` | TypeScript, ESLint, Vitest y compilación. Lo mismo que exige el despliegue      |
| `bun run auditar`   | Enlaces, sitemap, metadatos y JSON-LD de una web en marcha (dirección opcional) |

Más en estas guías:

- [ARCHITECTURE.md](ARCHITECTURE.md): capas, módulos y qué no se toca a mano.
- [CONTRIBUTING.md](CONTRIBUTING.md): cómo trabajar y comprobar un cambio.
- [RELEASE-CHECKLIST.md](RELEASE-CHECKLIST.md): cómo entregar y cómo volver atrás.
- [CHANGELOG.md](CHANGELOG.md): qué ha cambiado.

## Variables

Están descritas en `.env.example`. Todas las `VITE_` son **públicas**: acaban en el navegador. La
clave `service_role` de Supabase no se usa aquí y nunca debe ponerse en ellas.

## Publicar

Nadie sube carpetas a mano: Git publica.

| Entorno    | De dónde sale                       | Se indexa | Medición                                |
| ---------- | ----------------------------------- | --------- | --------------------------------------- |
| Local      | `bun run dev`                       | No        | No                                      |
| Preview    | Cada rama o pull request, en Vercel | No        | No                                      |
| Producción | Solo `main`, cuando haya dominio    | Sí        | Si está configurada y la persona acepta |

1. Trabaja en una rama y abre un pull request hacia `main`.
2. GitHub Actions ejecuta `.github/workflows/validar.yml` y Vercel crea la vista previa.
3. Al unirlo a `main`, Vercel publica.

Si TypeScript, ESLint, una prueba o la compilación fallan, el despliegue se detiene y sigue en línea
la versión anterior: Vercel ejecuta `bun run verificar` (ver `vercel.json`).

No se suben `.env*`, `dist`, `.output` ni `.vercel`.
