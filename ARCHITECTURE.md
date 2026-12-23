# Arquitectura

Una sola aplicación con dos partes: la web pública, que se pinta en el servidor, y el panel del equipo, que vive solo en el navegador. Los datos están en Supabase.

## Capas

| Capa           | Dónde                       | Qué hace                                        | Qué no hace                      |
| -------------- | --------------------------- | ----------------------------------------------- | -------------------------------- |
| Rutas          | `src/routes/`               | Dirección, metadatos, carga inicial             | Reglas ni consultas              |
| Presentación   | `src/components/nexociudad` | Web pública                                     | Llamar a Supabase                |
| Presentación   | `src/components/panel`      | Panel                                           | Llamar a Supabase                |
| Base visual    | `src/components/ui`         | Componentes de Lovable y Radix                  | Conocer NexoCiudad               |
| Datos públicos | `src/lib/*.ts`              | Consultas, validación con zod y reglas públicas | Importar `components` ni `panel` |
| Datos internos | `src/lib/panel/`            | Consultas, permisos y acciones del panel        | Importar `components`            |
| Base de datos  | Supabase                    | RLS, funciones y auditoría. Es quien decide     |                                  |

La web pública nunca importa nada del panel. El panel sí puede reutilizar piezas públicas.

El router conoce todas las rutas, también las del panel. De cada una, el navegador descarga al empezar lo que está fuera de `component`, `errorComponent` y `notFoundComponent`. Por eso una ruta del panel solo puede usar ahí `filters.ts`, y pide la sesión con `import()`. Lo comprueba `src/test/architecture.test.ts`.

Esto ahorra descarga; no protege nada. Cualquiera puede pedir esos archivos: lo que protege los datos es RLS.

## Piezas clave

| Archivo                           | Por qué importa                                                                   |
| --------------------------------- | --------------------------------------------------------------------------------- |
| `src/server.ts`                   | Errores del servidor y `noindex` fuera del dominio oficial                        |
| `src/lib/nexociudad-api.ts`       | Lectura pública por REST. Valida cada respuesta                                   |
| `src/lib/supabase.ts`             | Cliente con sesión, solo para el panel                                            |
| `src/lib/city-content.ts`         | Entrada al contenido publicado: solo reexporta `lib/city/`                        |
| `src/lib/city-item.ts`            | Tipos de un contenido público. No ejecuta nada                                    |
| `src/lib/validity.ts`             | Qué sigue vigente. No importa nada al ejecutarse                                  |
| `src/lib/lima-time.ts`            | Hora de Perú. Ningún otro archivo la calcula                                      |
| `src/lib/panel/filters.ts`        | Filtros de los listados del panel. Es lo único del panel que carga la web pública |
| `src/lib/panel/entry.ts`          | Entrada al panel: comprueba la sesión. Se carga solo al abrirlo                   |
| `src/lib/panel/content.ts`        | Entrada al contenido editorial: solo reexporta `lib/panel/editorial/`             |
| `src/lib/panel/permissions.ts`    | Qué enseña el panel a cada rol. La seguridad real es RLS                          |
| `src/lib/panel/database.types.ts` | Tipos generados desde Supabase                                                    |

## Módulos

Todos leen datos reales de Supabase. Tabla principal de cada uno:

| Módulo                     | Código público                   | Tabla                                                        |
| -------------------------- | -------------------------------- | ------------------------------------------------------------ |
| Noticias                   | `news.ts`                        | `publications`                                               |
| Alertas                    | `alerts.ts`                      | `publications`                                               |
| Obras                      | `domains/works/`                 | `publications`                                               |
| Electricidad               | `power.ts`                       | `publications`                                               |
| Tránsito                   | `traffic.ts`                     | `publications`, `services`, `places`, `road_closures`        |
| Educación                  | `education.ts`                   | `publications`, `places`                                     |
| Salud                      | `health.ts`                      | `events` (campañas), `places` (centros)                      |
| Trámites                   | `procedures.ts`                  | `services`, `places` (instituciones)                         |
| Comercio                   | `commerce.ts`                    | `places`, `business_promotions`, `business_contacts`         |
| Agenda                     | `agenda.ts`, `calendar.ts`       | `events`                                                     |
| Cultura y Ruta de Negritos | `culture.ts`, `negritos-cast.ts` | `cultural_groups`, `events`                                  |
| Turismo                    | `tourism.ts`                     | `places` y sus tablas `place_*`                              |
| Empleos                    | `jobs.ts`                        | `job_opportunities`, `job_reports`                           |
| Comunidad y reportes       | `community.ts`                   | `citizen_reports` y sus tablas de contacto, fotos y mensajes |
| Seguridad                  | `security.ts`                    | `citizen_reports`, `publications`                            |
| Contacto                   | `contact.ts`                     | `contact_messages`                                           |
| Fuentes                    | solo panel                       | `sources`, `source_captures`, `ai_proposals`                 |

### Qué es real y qué no

- **De reserva:** `nexociudad-data.ts` guarda distritos y categorías. Solo se usa si faltan las variables de Supabase. Si la base falla, la web muestra el error y nunca lo sustituye.
- **Fijo en el código:** guías y teléfonos nacionales de Salud y Seguridad, con su fuente.
- **Servicios externos:** Open-Meteo para el clima y OpenStreetMap para el mapa.
- **Simulado:** solo dentro de las pruebas.

## Qué no se toca a mano

| Archivo                            | Cómo se actualiza                                 |
| ---------------------------------- | ------------------------------------------------- |
| `src/routeTree.gen.ts`             | `bun run dev` o `bun run build`. Se guarda en Git |
| `bun.lock`                         | `bun install`. Se guarda en Git                   |
| `src/lib/panel/database.types.ts`  | Se generan de nuevo tras cambiar la base          |
| `supabase/migrations/`, `drizzle/` | Los gestiona Lovable. Aquí no existen             |
| Bloque LOVABLE de `AGENTS.md`      | Lovable                                           |
| `.output/`, `dist/`                | Salida de la compilación. Nunca van a Git         |

## Hacia dónde va

La meta es que cada módulo tenga sus límites, sin mover todo de golpe.

```
src/
  routes/  components/  hooks/  styles/  test/   (como hoy)
  domains/<módulo>/
    types.ts     tipos y esquemas zod
    rules.ts     reglas puras, sin red
    data.ts      consultas y acciones
  infrastructure/
    supabase/  analytics/  map/
  lib/
    permissions/  formatting/  validation/  errors/
```

Obras es el primero que ya vive así, en `src/domains/works`. `src/lib/works.ts` solo lo reexporta: el código nuevo puede importar de cualquiera de los dos, pero un dominio nunca importa el archivo antiguo.

Reglas de dependencia: `routes → components → domains → infrastructure`. Un dominio no importa a otro; lo común va en `lib`.

Ningún módulo se importa en círculo al ejecutarse: lo comprueba `src/test/architecture.test.ts`. Los imports de tipos no cuentan, porque desaparecen al compilar.

### Contenido público

`src/lib/city-content.ts` es la entrada; el código está en `src/lib/city/`:

| Archivo                                                                              | Qué hace                                      |
| ------------------------------------------------------------------------------------ | --------------------------------------------- |
| `queries.ts`                                                                         | Qué se pide a Supabase y cada cuánto          |
| `publication.ts`, `event.ts`, `service.ts`, `place.ts`, `closure.ts`, `community.ts` | Valida cada fila y la convierte en `CityItem` |
| `rows.ts`                                                                            | Piezas comunes de esas filas                  |
| `labels.ts`                                                                          | Nombres que se muestran                       |
| `search.ts`                                                                          | Buscar y filtrar lo ya cargado                |

**Orden.** La base ordena publicaciones y participaciones por fecha de publicación, eventos y cierres por inicio, y servicios y lugares por nombre. Lo que empata llega en cualquier orden. En Obras, Electricidad, el mapa y las novedades de la portada lo resuelve `steadyOrder` (`src/lib/city/steady-order.ts`): entre empatados decide la dirección de la ficha (`slug`; en los cierres, `id`), porque es única y no cambia. No indica importancia y no mueve nada que no empate. Las demás listas aún no lo usan. Lo comprueba `src/test/stable-order.test.tsx`.

`src/test/city-queries.test.ts` fija los filtros de cada consulta: sin ellos se vería un borrador.

### Contenido del panel

`src/lib/panel/content.ts` es la entrada; el código está en `src/lib/panel/editorial/`:

| Archivo                                               | Qué hace                                                          |
| ----------------------------------------------------- | ----------------------------------------------------------------- |
| Uno por módulo: `works.ts`, `alerts.ts`, `health.ts`… | Campos del formulario y qué se completa o se comprueba al guardar |
| `registry.ts`                                         | Une todos los tipos de contenido                                  |
| `fields.ts`, `checks.ts`                              | Campos y comprobaciones comunes                                   |
| `form.ts`                                             | Pasa del formulario a los valores, y al revés                     |
| `queries.ts`                                          | Listado, ficha, historial y opciones                              |
| `save.ts`                                             | Crear, guardar, copiar y cambiar de estado                        |

Un tipo nuevo necesita su archivo y su línea en `registry.ts`. Quién puede hacer cada cosa lo decide RLS. `src/test/panel-content.test.ts` fija qué se pide y qué se envía en cada operación.

### Editor y formulario de reportes

| Página                                     | Piezas                                                                                     |
| ------------------------------------------ | ------------------------------------------------------------------------------------------ |
| `components/panel/content-editor-page.tsx` | `components/panel/editor/`: formulario, campos, circuito editorial, control y seguimientos |
| `components/nexociudad/report-page.tsx`    | `components/nexociudad/report/`: textos, campos, avisos, ubicación, fotos y confirmación   |

El envío de un reporte y sus fotos sigue en la página: es lo que decide qué datos salen. Qué cambio de estado puede hacer cada persona está en `lib/panel/permissions.ts`; `editor/transitions.ts` solo lo ajusta a cada tipo de contenido.

`src/test/panel-roles.test.tsx` comprueba qué módulos abre cada rol y qué puede hacer en el editor y en los reportes. Mira lo que enseña la interfaz, no RLS: eso exige una cuenta de prueba por rol.

### Filtros

Alertas, Obras, Electricidad y Educación comparten `src/lib/filters.ts` (reglas) y `src/components/nexociudad/filters.tsx` (buscador, selector, día, «Más filtros» y «Quitar filtros»). Cada página decide qué filtra. Lo elegido va en la dirección, sin sumar pasos al botón Atrás; lo que se escribe en el buscador, no. `src/test/filters.test.tsx` lo comprueba con la ruta real.

### Fechas

La base guarda momentos exactos. El día y la hora que ve una persona son siempre los de Perú y salen de `src/lib/lima-time.ts`, sea cual sea la zona horaria del servidor o del navegador. `src/test/lima-time.test.ts` comprueba la medianoche y que nadie repita el cálculo.

### Orden de migración

| Entrega | Qué                                                         | Estado |
| ------- | ----------------------------------------------------------- | ------ |
| 1       | Romper el círculo entre seis módulos (`validity.ts`)        | Hecha  |
| 2       | Tipos comunes en `city-item.ts`                             | Hecha  |
| 3       | Panel fuera de lo que descarga la web pública               | Hecha  |
| 4       | Fechas de Perú en un solo sitio (`lima-time.ts`)            | Hecha  |
| 5       | Obras como primer dominio separado (`domains/works/`)       | Hecha  |
| 6       | Partir `city-content.ts` por responsabilidades (`lib/city`) | Hecha  |
| 7       | Filtros comunes de Alertas, Obras, Electricidad y Educación | Hecha  |
| 8       | Partir `panel/content.ts` por tipo de contenido             | Hecha  |
| 9       | Partir reportes y editor, y reforzar permisos               | Hecha  |

Cada paso va en su propia entrega, no cambia comportamiento y deja el archivo antiguo reexportando hasta que nadie lo use.
