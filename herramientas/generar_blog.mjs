// Regenera web/blog/, sitemap y redirecciones desde contenido/blog/*.json.
// Uso: node herramientas/generar_blog.mjs
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { generarSitio } from "../servidor/sitio.js";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const dir = join(raiz, "contenido/blog");
const articulos = readdirSync(dir).filter((n) => n.endsWith(".json")).map((n) => JSON.parse(readFileSync(join(dir, n), "utf8")));
for (const { ruta, contenido } of generarSitio(articulos)) {
  const destino = join(raiz, ruta);
  mkdirSync(dirname(destino), { recursive: true });
  writeFileSync(destino, contenido);
}
console.log(`Generado: ${articulos.filter((a) => a.estado === "publicado").length} artículos publicados de ${articulos.length}.`);
