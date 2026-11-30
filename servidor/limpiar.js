// Limpieza del HTML de los artículos con lista blanca. Sin DOM (corre en Workers y en Node),
// así que se recorre el texto por etiquetas y se reconstruye cada una desde cero.
import { escapar } from "./texto.js";

const PERMITIDAS = new Set(["p", "h2", "h3", "strong", "b", "em", "i", "ul", "ol", "li", "blockquote", "a", "img", "figure", "figcaption", "br"]);
const CAMBIOS = { h1: "h2", h4: "h3", h5: "h3", h6: "h3" };
const CON_CONTENIDO = new Set(["script", "style", "iframe", "object", "template", "noscript", "svg", "math"]);
const VACIAS = new Set(["img", "br"]);

const TOKEN = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b((?:[^>"']|"[^"]*"|'[^']*')*)>|[^<]+|</g;
const ATRIBUTO = /([^\s=/]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g;

const decodificar = (v) => v.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

function atributos(texto) {
  const r = {};
  for (const m of texto.matchAll(ATRIBUTO)) r[m[1].toLowerCase()] = decodificar(m[2] ?? m[3] ?? m[4] ?? "");
  return r;
}

function abrir(nombre, crudo) {
  const at = atributos(crudo);
  if (nombre === "a") {
    const href = (at.href || "").replace(/[\s\u0000-\u001f]/g, "");
    if (!/^(https?:|mailto:|\/|#)/i.test(href)) return null;
    const externo = /^https?:/i.test(href);
    return `<a href="${escapar(href)}"${externo ? ' rel="noopener" target="_blank"' : ""}>`;
  }
  if (nombre === "img") {
    const src = at.src || "";
    if (!src.startsWith("/blog/img/") || src.includes("..")) return null;
    return `<img src="${escapar(src)}"${"alt" in at ? ` alt="${escapar(at.alt)}"` : ""}>`;
  }
  return `<${nombre}>`;
}

export function limpiarHtml(html) {
  let salida = "";
  let saltarHasta = null;
  const enlacesAbiertos = [];
  for (const m of String(html ?? "").matchAll(TOKEN)) {
    const [todo, cierre, etiqueta, crudo] = m;
    const nombreOriginal = etiqueta?.toLowerCase();
    if (saltarHasta) {
      if (cierre && nombreOriginal === saltarHasta) saltarHasta = null;
      continue;
    }
    if (todo.startsWith("<!--")) continue;
    if (todo === "<") { salida += "&lt;"; continue; }
    if (!etiqueta) { salida += todo; continue; }
    if (CON_CONTENIDO.has(nombreOriginal)) { if (!cierre && !/\/\s*$/.test(crudo)) saltarHasta = nombreOriginal; continue; }
    const nombre = CAMBIOS[nombreOriginal] || nombreOriginal;
    if (!PERMITIDAS.has(nombre)) continue;
    if (cierre) {
      if (VACIAS.has(nombre)) continue;
      // Un <a> descartado deja su texto y no debe dejar un </a> huérfano.
      if (nombre === "a" && !enlacesAbiertos.pop()) continue;
      salida += `</${nombre}>`;
      continue;
    }
    const apertura = abrir(nombre, crudo);
    if (nombre === "a") enlacesAbiertos.push(Boolean(apertura));
    if (apertura) salida += apertura;
  }
  return salida;
}
