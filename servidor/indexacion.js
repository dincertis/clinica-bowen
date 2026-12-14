// Bloqueo de buscadores mientras la web está en pruebas. Todo depende de INDEXAR (servidor/config.js).
// Lo usan las plantillas del blog, sitio.js (robots.txt) y herramientas/indexacion.mjs (páginas fijas y .htaccess).
import { DOMINIO, DOMINIO_PRUEBAS, INDEXAR } from "./config.js";

// Marca que identifica la etiqueta añadida en las páginas fijas, para poder quitarla sin tocar
// las que ya tienen su propio noindex permanente (aviso legal, privacidad, cookies).
export const MARCA_META = "data-bloqueo-pruebas";

export function metaRobots(indexar = INDEXAR) {
  return indexar ? "" : `<meta name="robots" content="noindex, nofollow" ${MARCA_META}>`;
}

const PREVISUALIZADORES = ["facebookexternalhit", "Facebot", "WhatsApp", "Twitterbot", "LinkedInBot"];

export function robotsTxt(indexar = INDEXAR) {
  if (!indexar) {
    // En pruebas: ningún buscador rastrea y el sitemap no se anuncia. Solo se deja pasar a los lectores
    // de vista previa de redes sociales, para que la tarjeta para compartir funcione (no indexan nada).
    return [
      "# Web en pruebas: no indexar. Ver «Día del lanzamiento» en el README.",
      "# Vista previa al compartir en WhatsApp, Facebook, LinkedIn y X:",
      ...PREVISUALIZADORES.map((b) => `User-agent: ${b}`),
      "Allow: /",
      "",
      "User-agent: *",
      "Disallow: /",
      ""
    ].join("\n");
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

// Dominio de las tarjetas para compartir (Open Graph): el de pruebas hasta el lanzamiento, el definitivo después.
export function dominioPublico(indexar = INDEXAR) {
  return indexar ? DOMINIO : DOMINIO_PRUEBAS;
}

// Cambia el dominio de og:url, og:image y twitter:image al que toca según INDEXAR.
const escaparRe = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const reCompartir = new RegExp(
  `(<meta (?:property="og:(?:url|image)"|name="twitter:image") content=")(?:${escaparRe(DOMINIO_PRUEBAS)}|${escaparRe(DOMINIO)})`,
  "g"
);
export function ajustarCompartir(html, indexar = INDEXAR) {
  return html.replace(reCompartir, (_, inicio) => inicio + dominioPublico(indexar));
}

// Pone o quita la meta de pruebas en una página fija, justo tras <meta charset>.
const reMeta = new RegExp(`\\s*<meta name="robots"[^>]*${MARCA_META}[^>]*>`, "g");
export function ajustarPagina(html, indexar = INDEXAR) {
  const limpio = ajustarCompartir(html, indexar).replace(reMeta, "");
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
