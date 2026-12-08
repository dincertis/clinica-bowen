// Bloqueo de buscadores mientras la web está en pruebas. Todo depende de INDEXAR (servidor/config.js).
// Lo usan las plantillas del blog, sitio.js (robots.txt) y herramientas/indexacion.mjs (páginas fijas y .htaccess).
import { DOMINIO, INDEXAR } from "./config.js";

// Marca que identifica la etiqueta añadida en las páginas fijas, para poder quitarla sin tocar
// las que ya tienen su propio noindex permanente (aviso legal, privacidad, cookies).
export const MARCA_META = "data-bloqueo-pruebas";

export function metaRobots(indexar = INDEXAR) {
  return indexar ? "" : `<meta name="robots" content="noindex, nofollow" ${MARCA_META}>`;
}

export function robotsTxt(indexar = INDEXAR) {
  if (!indexar) {
    // En pruebas: nada se rastrea y el sitemap no se anuncia.
    return "# Web en pruebas: no indexar. Ver «Día del lanzamiento» en el README.\nUser-agent: *\nDisallow: /\n";
  }
  return `User-agent: *\nAllow: /\nDisallow: /admin/\n\nSitemap: ${DOMINIO}/sitemap.xml\n`;
}

export const INICIO_HTACCESS = "# BEGIN bloqueo-indexacion-pruebas";
export const FIN_HTACCESS = "# END bloqueo-indexacion-pruebas";

// Bloque de .htaccess (Apache) que envía X-Robots-Tag en todas las respuestas, también PDF e imágenes.
// Requiere mod_headers; si el servidor no lo tiene, el <IfModule> evita un error 500 y la cabecera no sale.
export function bloqueHtaccess(indexar = INDEXAR) {
  if (indexar) return "";
  return [
    INICIO_HTACCESS,
    "# Web en pruebas: que ningún buscador la indexe. Se quita con herramientas/indexacion.mjs (ver README).",
    "<IfModule mod_headers.c>",
    '  Header always set X-Robots-Tag "noindex, nofollow"',
    "</IfModule>",
    FIN_HTACCESS
  ].join("\n");
}

// Pone o quita la meta de pruebas en una página fija, justo tras <meta charset>.
const reMeta = new RegExp(`\\s*<meta name="robots"[^>]*${MARCA_META}[^>]*>`, "g");
export function ajustarPagina(html, indexar = INDEXAR) {
  const limpio = html.replace(reMeta, "");
  if (indexar) return limpio;
  return limpio.replace(/<meta charset="utf-8">/i, (m) => `${m}\n${metaRobots(false)}`);
}

// Pone o quita el bloque de pruebas en .htaccess, sin tocar el resto de reglas.
const reBloque = new RegExp(`\\n?${INICIO_HTACCESS}[\\s\\S]*?${FIN_HTACCESS}\\n?`, "g");
export function ajustarHtaccess(texto, indexar = INDEXAR) {
  const limpio = texto.replace(reBloque, "\n").replace(/^\n+/, "");
  const bloque = bloqueHtaccess(indexar);
  return bloque ? `${bloque}\n${limpio ? "\n" + limpio : ""}` : limpio;
}
