# Cambios

## Sin publicar

Todo lo construido desde el commit `32f6cc8`.

### Web pública

- Portada, menús y pie nuevos con la identidad de la marca.
- Módulos con contenido real: Noticias, Alertas, Obras, Electricidad, Tránsito, Educación, Salud, Trámites, Comercio, Agenda, Cultura, Ruta de Negritos, Turismo, Empleos, Comunidad, Seguridad y Clima.
- Mapa real de Huánuco, Amarilis y Pillco Marca.
- Reportes con fotos y seguimiento con código, sin crear cuenta.
- Página de contacto y buscador sin distinguir tildes.
- Páginas inexistentes con 404 real, sitemap, metadatos y datos estructurados.

### Panel del equipo

- Acceso con seis roles, circuito de revisión, historial y auditoría.
- Menú por áreas con contadores reales y buscador de módulos.
- Usuarios, Configuración y modo oscuro.

### Base técnica

- Conexión con Supabase y permisos comprobados en la base.
- Pruebas automáticas y control de cada pull request.
- Bun 1.5.0 y Node.js 22 fijados.
- Guías de arquitectura, trabajo y entrega.
- Los módulos ya no se cargan en círculo y comparten sus tipos desde un solo archivo.
- La web pública ya no descarga el código del panel ni el cliente con sesión.
- La hora de Perú se calcula en un solo sitio, con pruebas de medianoche y vencimiento.
- Obras es el primer módulo con sus tipos, reglas y datos separados.
- Las consultas del contenido público, su conversión y la búsqueda van en archivos distintos, con pruebas de qué se pide a la base.
- Alertas, Obras, Electricidad y Educación comparten sus filtros, con pruebas de navegación.
- Los formularios del panel van en un archivo por módulo, con pruebas de lectura, creación, edición, revisión y estados.
- El editor y el formulario de reportes se dividen en piezas, con pruebas de lo que ve y hace cada rol y de la privacidad del envío.

### Corregido

- Los contenidos con la misma fecha o el mismo nombre ya no cambian de orden al recargar en Obras, Electricidad y el mapa.
- La portada muestra siempre las mismas obras cuando varias comparten fecha.
- Los resultados de búsqueda con la misma fecha o el mismo nombre ya no cambian de orden al recargar.

### Retirado

- Contenido de demostración y la foto `huanuco-city.jpg`, sustituida por las portadas nuevas.
