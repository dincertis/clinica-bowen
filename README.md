# Web de la Clínica Dental Martí Bowen

Web estática (carpeta `web/`) con blog propio y editor en `/admin/`. Guía del blog: [docs/blog-guia.md](docs/blog-guia.md).

- Pruebas: `node --test pruebas/*.test.mjs`
- Regenerar el blog desde `contenido/blog/`: `node herramientas/generar_blog.mjs`

## Web en pruebas: bloqueada a los buscadores

Mientras la web se prueba en **nueva.clinicadentalmartibowen.com** (servidor actual de la clínica, subida por FTP), ningún buscador debe indexarla, para que no compita con la web actual ni aparezca a medio hacer en Google.

Todo depende de un único interruptor, `INDEXAR` en [`servidor/config.js`](servidor/config.js). Con `INDEXAR = false`:

| Capa | Qué hace | Dónde |
|---|---|---|
| Meta robots | `<meta name="robots" content="noindex, nofollow">` en todas las páginas | Páginas fijas `web/*.html` (la pone `herramientas/indexacion.mjs`) y páginas del blog (las genera `servidor/plantillas.js`) |
| robots.txt | `Disallow: /` y **sin** línea `Sitemap:`; el sitemap se sigue generando pero no se anuncia. Solo pueden entrar los lectores de vista previa de redes (Facebook, WhatsApp, LinkedIn, X) para la tarjeta para compartir; no indexan nada | `web/robots.txt`, generado por `servidor/sitio.js` |
| Cabecera HTTP | `X-Robots-Tag: noindex, nofollow` en todas las respuestas (también imágenes y PDF) | `web/.htaccess` |

La lógica está en [`servidor/indexacion.js`](servidor/indexacion.js). El editor del blog usa el mismo interruptor al publicar, así que un artículo publicado durante las pruebas también sale bloqueado.

**Sobre la cabecera en `.htaccess`:** solo funciona si el servidor es **Apache** (o LiteSpeed) con `mod_headers` activo y permite `.htaccess` (`AllowOverride`). Va dentro de `<IfModule mod_headers.c>`, así que si falta el módulo no rompe la web: simplemente no se envía. En Nginx o IIS se ignora. Es una capa extra; la meta robots y el robots.txt funcionan en cualquier servidor. Para ver si llega:

```
curl -sI https://nueva.clinicadentalmartibowen.com/ | grep -i x-robots-tag
```

**Al subir por FTP:** `.htaccess` empieza por punto y muchos clientes FTP lo ocultan. Comprueba que se ha subido (en FileZilla: *Servidor → Forzar mostrar archivos ocultos*).

**Si aun así Google la encuentra:** el `Disallow: /` impide que Google rastree las páginas y, por tanto, que lea su `noindex`. Si alguien enlaza la dirección de pruebas, Google podría listar la URL sin contenido. Es poco probable en un subdominio nuevo sin enlaces; si pasara, se pide la retirada en Search Console (*Retiradas*). Lo más seguro de todo sería proteger el subdominio con contraseña desde el panel del hosting.

## Sección de equipo: foto interactiva

En la portada, la foto de equipo va de lado a lado. Al pasar el ratón por una persona se ilumina su contorno y sale su nombre; al pulsar (o tocar, en móvil) se abre su ficha.

- **Textos y titulaciones:** solo en las fichas (`<dialog class="ficha">`) de `web/index.html`. El recuadro de la foto y la lista de móvil los leen de ahí.
- **Retratos de las fichas:** `web/img/equipo/<persona>-ficha.webp` (900×1350, vertical).
- **Cambiar la foto de equipo** (la actual es un montaje provisional): ajusta en [`herramientas/equipo/equipo.json`](herramientas/equipo/equipo.json) la caja y los puntos de cada persona (coordenadas sobre la foto a 1600 px de ancho) y ejecuta

  ```
  pip install onnxruntime opencv-python-headless pillow numpy
  python3 herramientas/equipo/recortar.py ruta/a/la-foto.png
  ```

  La primera vez descarga ~1,3 GB de modelos. Recorta las siluetas, guarda las imágenes y reescribe el bloque `equipo:escena` de la portada. Mira `revision-equipo.jpg` (no se sube) para comprobar las siluetas. Si la foto nueva se llama igual, los visitantes pueden ver la antigua en caché unas horas.

## Tarjeta para compartir (WhatsApp, Facebook)

Al pegar un enlace de la web en WhatsApp, Facebook, LinkedIn o X sale una vista previa con imagen, título y descripción. La dan las metas Open Graph (`og:*`) y `twitter:*` del `<head>`:

- **Páginas con tarjeta:** `index.html`, las seis de tratamientos avanzados, `eva-marti-bowen.html` y el blog (lo genera `servidor/plantillas.js`; un artículo con portada usa su portada). Título y descripción son el `<title>` y la `meta description` de cada página: si cambias uno, cambia también `og:title` / `og:description`. Las páginas legales no la llevan.
- **Imagen:** [`web/img/compartir.jpg`](web/img/compartir.jpg), 1200×630, ~77 KB (WhatsApp no la muestra si pesa mucho; mantenla por debajo de 300 KB). Se genera desde [`herramientas/tarjeta-compartir/tarjeta.html`](herramientas/tarjeta-compartir/tarjeta.html) (logo, foto del Hero y textos) con `node herramientas/tarjeta-compartir/generar.cjs`. Si cambias la imagen, cambia también su nombre (p. ej. `compartir-2.jpg`) en todas las páginas: Facebook y WhatsApp guardan la vieja en caché.
- **Dominio:** `og:url`, `og:image` y `twitter:image` tienen que ser absolutas. No se cambian a mano: dependen del mismo interruptor `INDEXAR`. Con `INDEXAR = false` apuntan a `DOMINIO_PRUEBAS` (`https://nueva.clinicadentalmartibowen.com`) y con `true` a `DOMINIO`, ambos en [`servidor/config.js`](servidor/config.js). `node herramientas/indexacion.mjs` las reescribe en las páginas fijas y regenera el blog. Si el subdominio de pruebas cambia, cambia `DOMINIO_PRUEBAS` y ejecuta ese comando.
- **Probarla:** con la web subida, pega la URL en el [Depurador de Facebook](https://developers.facebook.com/tools/debug/) y pulsa *Volver a extraer* (también refresca la caché que usa WhatsApp). En WhatsApp, envíate el enlace en un chat contigo mismo; si ya lo habías enviado antes, añade `?v=2` al final para saltarte la caché.

## Día del lanzamiento: quitar el bloqueo

Hazlo **antes** de subir la web a `clinicadentalmartibowen.com`, nunca después.

1. En [`servidor/config.js`](servidor/config.js), cambia `export const INDEXAR = false;` por `export const INDEXAR = true;`.
2. Comprueba que `DOMINIO` en ese mismo archivo es el definitivo (`https://clinicadentalmartibowen.com`).
3. En la carpeta del repositorio, ejecuta:
   ```
   node herramientas/indexacion.mjs
   ```
   Quita la meta robots de pruebas de todas las páginas (respeta el `noindex` propio del aviso legal, privacidad y cookies), quita el bloque de `web/.htaccess` y regenera el blog, el `robots.txt` (vuelve a `Allow: /`, `Disallow: /admin/` y anuncia el sitemap) y el sitemap.
   También pasa las URLs de la tarjeta para compartir (`og:url`, `og:image`, `twitter:image`) de `nueva.clinicadentalmartibowen.com` a `clinicadentalmartibowen.com`. Para confirmarlo: `grep -rl "nueva.clinicadentalmartibowen" web/` no debe devolver nada.
4. Verifica que todo cuadra y que las pruebas pasan:
   ```
   node herramientas/indexacion.mjs --comprobar
   node --test pruebas/*.test.mjs
   ```
   La primera debe decir «INDEXAR = true (web abierta a buscadores): todo cuadra». La prueba de indexación fallará a propósito porque exige `INDEXAR = false` durante las pruebas: en ese mismo cambio, borra la línea `assert.equal(INDEXAR, false, ...)` de `pruebas/blog.test.mjs`.
5. Haz commit y sube **todo** `web/` por FTP, incluidos `robots.txt` y `.htaccess` (si `.htaccess` ha quedado vacío, súbelo igual para sustituir el antiguo, o bórralo del servidor).
6. Comprueba en la web publicada:
   ```
   curl -s https://clinicadentalmartibowen.com/robots.txt
   curl -sI https://clinicadentalmartibowen.com/ | grep -i x-robots-tag   # no debe salir nada
   curl -s https://clinicadentalmartibowen.com/ | grep -i 'name="robots"'   # no debe salir nada
   ```
7. Pasa `https://clinicadentalmartibowen.com/` por el [Depurador de Facebook](https://developers.facebook.com/tools/debug/) y pulsa *Volver a extraer*, para que Facebook y WhatsApp olviden la vista previa de la web antigua.
8. En Google Search Console: envía `https://clinicadentalmartibowen.com/sitemap.xml` y pide la indexación de la portada.
9. Si el subdominio `nueva.` sigue activo después del lanzamiento, bórralo o redirígelo (301) al dominio principal para que no quede una copia.
