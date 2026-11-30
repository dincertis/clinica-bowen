# Blog de la Clínica Dental Bowen: guía

## Cómo funciona
- La web es estática (Cloudflare Pages). Los artículos viven como archivos JSON en `contenido/blog/` del repositorio de GitHub; publicar regenera `web/blog/`, el sitemap y las redirecciones, y Cloudflare lo despliega en 1–2 minutos.
- El editor está en `/admin/`, protegido por Cloudflare Access (código por correo). El servidor vuelve a comprobar la sesión y la lista de correos.
- Claude escribe borradores (opcional). Todo dato que no puede verificar lo marca con **[comprobar]** y no se puede publicar hasta quitar la marca.

## Flujo de un artículo
1. **Nuevo artículo** → tema, autor, palabras clave (la primera es la principal) → escribir o *Generar borrador con Claude*.
2. **Guardar borrador** (no se ve en la web).
3. **Pedir revisión** → el artículo pasa a «En revisión».
4. Quien revisa en la clínica (correos en `REVISORES`, p. ej. Eva y Horte) lo lee y pulsa **Aprobar texto**. Se anota quién y cuándo.
5. **Publicar**. Si se cambia una sola palabra después de aprobar, la aprobación deja de valer y hay que aprobar de nuevo.

Por qué: es publicidad de un centro sanitario; ningún texto sale sin que la clínica lo haya leído.

## Cambiar o quitar
- Cambiar un publicado: abrirlo, editar, guardar, aprobar y publicar otra vez (la dirección antigua redirige sola si cambia el slug).
- **Despublicar**: lo quita de la web y queda como borrador. **Borrar**: solo borradores.

## Puesta en marcha (una vez)
1. Repositorio privado en GitHub con esta carpeta; proyecto en Cloudflare Pages (directorio de salida `web`).
2. Cloudflare Access: aplicación sobre `/admin/*` y `/api/*` con los correos del equipo.
3. Secretos en Cloudflare Pages: `GITHUB_TOKEN` (token fino solo para este repositorio, Contents lectura/escritura; caduca al año), `ANTHROPIC_API_KEY`, `UNSPLASH_ACCESS_KEY`.
4. Variables: `GITHUB_REPO`, `GITHUB_RAMA`, `ACCESS_EQUIPO`, `ACCESS_AUD`, `CORREOS_PERMITIDOS`, `REVISORES`.
5. Cambiar `DOMINIO` en `servidor/config.js` al dominio definitivo.

## Desarrollo
- Pruebas: `node --test pruebas/*.test.mjs`
- Regenerar páginas desde el contenido: `node herramientas/generar_blog.mjs`
- En local: `npx wrangler@4 pages dev web --port 8788` con `.dev.vars` (`ENTORNO=local`, `GITHUB_RAMA` de pruebas, nunca `main`).
