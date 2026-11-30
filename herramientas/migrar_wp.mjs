// Convierte las entradas del WordPress antiguo (JSON de la API REST) en artículos del nuevo blog.
// Uso: node herramientas/migrar_wp.mjs ruta/al/bowen-wp-posts.json
// Todo entra como borrador: la clínica lo revisa y aprueba antes de publicar.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { limpiarHtml } from "../servidor/limpiar.js";
import { textoPlano } from "../servidor/texto.js";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const posts = JSON.parse(readFileSync(process.argv[2], "utf8"));

// Decisiones editoriales por entrada (tema y primera palabra clave); slug nuevo si el antiguo era malo.
const MAPA = {
  1472: { tema: "clinica", clave: "clínica dental Valencia", slug: "clinica-dental-marti-bowen-quienes-somos" },
  1467: { tema: "periodoncia", clave: "encías que sangran" },
  1395: { tema: "salud", clave: "segunda opinión dental" },
  1387: { tema: "prevencion", clave: "cada cuánto ir al dentista" },
  1372: { tema: "clinica", clave: "escáner dental digital" },
  1364: { tema: "clinica", clave: "equipo clínica dental", slug: "el-equipo" },
  81: { tema: "salud", clave: "cáncer oral" },
  76: { tema: "salud", clave: "tabaco y salud oral" },
  71: { tema: "ortodoncia", clave: "ortodoncia Invisalign" },
  63: { tema: "implantes", clave: "fases implantes dentales" },
  60: { tema: "salud", clave: "sensibilidad dental" },
  54: { tema: "salud", clave: "enfermedades bucales" },
  47: { tema: "salud", clave: "saliva y salud oral" },
  75: { tema: "salud", clave: "salud bucal y salud general" },
  34: { tema: "periodoncia", clave: "periodontitis y covid-19" },
  74: { tema: "implantes", clave: "dudas colocarse un implante", slug: "dudas-colocarse-un-implante" }
};

const sinEntidades = (t) => t.replace(/&nbsp;|&#160;/g, " ").replace(/&amp;/g, "&").replace(/&hellip;|&#8230;/g, "…").replace(/&#8217;/g, "’");

function convertir(html) {
  let h = sinEntidades(html)
    .replace(/<img\b[^>]*>/gi, "")
    .replace(/https?:\/\/chrome-extension:\/\/[a-z]+\//gi, "")
    .replace(/<b\b[^>]*>/gi, "<strong>").replace(/<\/b>/gi, "</strong>")
    .replace(/<\/?(div|span|figure|hr)\b[^>]*>/gi, " ")
    .replace(/<h[1-6]\b[^>]*>/gi, "<h2>").replace(/<\/h[1-6]>/gi, "</h2>");
  h = limpiarHtml(h);
  h = h.replace(/<(p|h2|li|strong|em)>\s*<\/\1>/g, "").replace(/<p>\s*<\/p>/g, "").replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();
  // Un párrafo que es solo un texto corto en negrita funciona como subtítulo.
  h = h.replace(/<p>\s*<strong>([^<]{3,90})<\/strong>\s*<\/p>/g, "<h2>$1</h2>");
  h = h.replace(/<h2>\s*([^<]*?)\s*<\/h2>/g, "<h2>$1</h2>").replace(/<p>\s+/g, "<p>").replace(/\s+<\/p>/g, "</p>");
  return h;
}

function entradilla(cuerpo) {
  const parrafo = (cuerpo.match(/<p>([\s\S]*?)<\/p>/g) || []).map(textoPlano).find((x) => x.length > 70) || textoPlano(cuerpo);
  const t = parrafo;
  const frases = t.match(/[^.!?]+[.!?]/g) || [t];
  let r = "";
  for (const f of frases) { if ((r + f).trim().length > 160) break; r = (r + f).trimStart(); }
  if (r.length < 60) r = t.slice(0, 157).replace(/\s+\S*$/, "") + "…";
  return r.trim();
}

const ahora = new Date().toISOString();
const informe = [];
mkdirSync(join(raiz, "contenido/blog"), { recursive: true });
for (const p of posts) {
  const m = MAPA[p.id];
  if (!m) throw new Error("Entrada sin mapear: " + p.id + " " + p.slug);
  let cuerpo = convertir(p.html);
  const marcas = [];
  // La landing dice que la clínica abrió en 2011 (aviso legal); el blog antiguo dice 2010.
  if (p.id === 1472) { cuerpo = cuerpo.replace(/\b2010\b/g, (x) => { marcas.push("año de apertura"); return "2010 [comprobar]"; }); }
  const titulo = sinEntidades(p.title);
  const slug = m.slug || p.slug;
  const id = `${p.date}-${p.id.toString(36).padStart(4, "0")}`;
  const a = {
    id, estado: "borrador", autor: "equipo", tema: m.tema, palabras_clave: [m.clave],
    portada: null, portada_origen: p.img || null,
    titulo, slug, entradilla: entradilla(cuerpo), alt_portada: "", cuerpo,
    revision: null, publicado: p.date, creado: ahora, actualizado: ahora,
    slugs_anteriores: [], ruta_antigua: `/${p.slug}/`,
    migrado_de: { wp_id: p.id, fecha_modificacion: p.mod }
  };
  writeFileSync(join(raiz, "contenido/blog", `${id}.json`), JSON.stringify(a, null, 2) + "\n");
  informe.push(`${id} | ${slug} | ${a.tema} | ${textoPlano(cuerpo).split(" ").length} palabras | h2: ${(cuerpo.match(/<h2>/g) || []).length} | portada original: ${p.img ? "sí" : "NO"} | ${marcas.join(",")}`);
}
console.log(informe.join("\n"));
