# Lista de entrega

Una entrega sale de un commit concreto. Si algo no se cumple, no se publica.

## 1. Antes de pedir la unión

- [ ] `git status` no muestra archivos sin explicar.
- [ ] `bun install --frozen-lockfile` funciona en una carpeta limpia.
- [ ] `bun run verificar` termina sin errores.
- [ ] Los registros de la instalación y de cada comprobación están guardados.
- [ ] `bun run auditar` termina en «Sin problemas» contra la compilación.
- [ ] `bun audit` revisado: no hay avisos nuevos sin explicar.
- [ ] `src/routeTree.gen.ts` y `bun.lock` están al día.
- [ ] `src/test/architecture.test.ts` pasa: sin imports en círculo y sin código del panel en la web pública.
- [ ] No hay secretos, compilados ni originales de imagen.
- [ ] `CHANGELOG.md` actualizado.
- [ ] El manifiesto anota commit, rama, variables, resultados y riesgos.

## 2. Dominio y servicios

- [ ] El dominio está comprado y la persona propietaria tiene acceso al registrador.
- [ ] El DNS público responde y apunta a Vercel.
- [ ] HTTPS es válido, y `http://` y `www` llevan a la dirección oficial.
- [ ] Las variables de `.env.example` que hacen falta están en Vercel.
- [ ] El dominio está en las funciones `report-image` y `report-image-link`.
- [ ] El dominio está en la configuración de acceso de Supabase.
- [ ] Las migraciones aplicadas coinciden con las guardadas.
- [ ] La revisión de seguridad de Supabase no muestra avisos nuevos.

## 3. Vista previa

- [ ] «Validar» está en verde en el pull request.
- [ ] El registro de Vercel muestra Bun 1.5.0 y Node.js 22, también al compilar.
- [ ] Inicio, una categoría, una ficha, mapa y agenda abren en el teléfono.
- [ ] En Obras funcionan los filtros, la ficha y el punto en el mapa.
- [ ] Al recargar varias veces la portada, Obras, Electricidad, el mapa y `/buscar?q=huanuco`, el orden no cambia.
- [ ] Un enlace con filtros abre igual en otro teléfono, y Atrás vuelve a la página anterior.
- [ ] El buscador encuentra una noticia, un lugar y un trámite publicados.
- [ ] Una dirección inventada devuelve 404.
- [ ] Las fechas de la agenda y de los avisos coinciden con la hora de Perú.
- [ ] Un reporte de prueba con foto llega al panel y se retira después.
- [ ] Entrar al panel funciona, y cada rol ve solo sus módulos.
- [ ] Con una cuenta de prueba por rol, la base también rechaza lo que ese rol no puede hacer.
- [ ] En el panel, un borrador de prueba se crea, se edita, pasa a revisión y se archiva, y su historial lo muestra.
- [ ] Abrir una dirección del panel sin sesión lleva al acceso, y después de entrar vuelve a ella.

## 4. Publicar

- [ ] Autorización expresa de la persona propietaria.
- [ ] Unir a `main` con un commit de unión y crear la etiqueta de la entrega.
- [ ] `node scripts/auditar-web.mjs https://nexociudad.com`.

## Si algo falla

| Qué falla           | Qué hacer                                                                       |
| ------------------- | ------------------------------------------------------------------------------- |
| La compilación      | Nada que deshacer: Vercel mantiene la versión anterior                          |
| La web ya publicada | En Vercel, _Deployments → versión anterior → Promote to Production_             |
| El código de `main` | `git revert` del commit de unión y nuevo pull request. Nunca `reset` ni _force_ |
| Una migración       | Una migración nueva que la corrija. Volver el código atrás no deshace la base   |
| Una clave filtrada  | Cambiarla primero en su servicio; después, limpiar                              |
| Se pierde el equipo | Restaurar la copia y comprobar las huellas                                      |
