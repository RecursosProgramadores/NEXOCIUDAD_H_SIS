# Trabajar en NexoCiudad

## Levantar el proyecto

Necesitas Node.js 22 y Bun 1.5.0, la versión fijada en `package.json`.

```sh
bun install --frozen-lockfile
cp .env.example .env.local   # completa las dos variables de Supabase
bun run dev --host 127.0.0.1 --port 8090
```

Sin variables, la web arranca con categorías y distritos de reserva y sin contenido. El panel necesita una cuenta creada en Supabase por administración.

Usa siempre `127.0.0.1`: el servidor de desarrollo no está pensado para abrirse a la red.

## Comprobar un cambio

| Comando             | Cuándo                                                           |
| ------------------- | ---------------------------------------------------------------- |
| `bun run typecheck` | Al terminar cada cambio                                          |
| `bun run lint`      | Al terminar cada cambio. Hay avisos conocidos, pero ningún error |
| `bun run test`      | Antes de pedir revisión                                          |
| `bun run verificar` | Antes de subir: junta lo anterior y compila                      |
| `bun run auditar`   | Con la web en marcha: enlaces, sitemap, metadatos y JSON-LD      |

Las pruebas no usan la base real. Lo que toca permisos, formularios o fotos se prueba además a mano, con datos marcados como prueba.

### Revisión a mano

1. Tamaños: 320, 390, 768, 1024, 1366 y 1920 px, sin desbordes ni botones encimados.
2. Teclado: todo se alcanza con Tab, Escape cierra y el foco vuelve a su sitio.
3. Panel en claro y en oscuro.
4. Una dirección inventada devuelve 404.
5. Sin conexión, la página avisa y no pierde lo escrito.
6. Cada rol ve solo lo suyo.

## Reglas

- Una rama por tarea y un pull request hacia `main`. Nunca directo a `main`: se sincroniza con Lovable y se publica.
- No reescribas historia ya subida: ni `rebase`, ni `amend`, ni `force push`.
- La base de datos no se cambia desde aquí. Lee `AGENTS.md`.
- Los componentes no llaman a Supabase: eso va en `src/lib`.
- Todo dato público lleva fuente y fecha. No se inventan datos ni se publica sin revisión.
- Ninguna clave secreta en el código ni en variables `VITE_`, que son públicas.
- Los formularios piden lo mínimo.

## Dónde va cada cosa

| Qué                               | Dónde                                      |
| --------------------------------- | ------------------------------------------ |
| Código y pruebas                  | `src/`; las pruebas, en `src/test/`        |
| Imágenes que usa la web           | `public/` o `src/assets/`, en WebP         |
| Originales de imagen y capturas   | Fuera del repositorio                      |
| Documentación para programar      | Raíz: `README`, `ARCHITECTURE` y esta guía |
| Informes, evidencias y SQL        | Documentación interna del proyecto         |
| Compilados, registros, temporales | En ningún sitio de Git                     |

## Commits

En español, en presente y con un solo propósito: `Añade el modo oscuro al panel`. No mezcles cambios de dependencias con cambios de código.
