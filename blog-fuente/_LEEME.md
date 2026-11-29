# Cómo publicar un artículo

El repositorio es público: no guardes aquí nada que no quieras que se vea.

1. Crea `blog-fuente/mi-url-permanente.md`. El nombre del archivo es la URL: `/blog/mi-url-permanente/`. Solo minúsculas, números y guiones, sin fechas. No lo cambies después de publicar.
2. Cabecera del archivo:

       ---
       titulo: Título visible del artículo (H1)
       acento: palabras del título que van en cursiva (opcional)
       metaTitle: Unos 60 caracteres
       metaDescription: Unos 155 caracteres
       fecha: 2027-01-31
       actualizado: 2027-02-15 (opcional, solo si cambias el texto)
       portadaAlt: Descripción de la imagen de portada (opcional)
       ---

3. Texto debajo: `##` y `###` para subtítulos, `-` o `1.` para listas, `[texto](/servicios/)` para enlaces, `**negrita**`, `*cursiva*`. Cada bloque separado por una línea en blanco. No uses `#`: el H1 es el título.
4. Incluye 1 o 2 enlaces a `/servicios/` o `/contacto/`.
5. Portada: guarda la imagen como `blog/img/mi-url-permanente.jpg` (o `.webp`, `.png`), de 1200×630 (la misma sirve de vista previa al compartir el enlace). Sin imagen queda un hueco azul marino.
6. Genera: `node scripts/blog.mjs`. Crea las páginas y actualiza el listado, `sitemap.xml` y `llms.txt`.
7. Revisa en la vista previa y haz commit. Publicar sigue siendo un paso aparte.

Un archivo que empieza por `_` no se genera (sirve para borradores).
