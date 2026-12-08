// Aplica el interruptor INDEXAR (servidor/config.js) a toda la web:
//  - páginas fijas web/*.html: añade o quita la meta robots de pruebas (solo la marcada; respeta los noindex propios);
//  - web/.htaccess: añade o quita la cabecera X-Robots-Tag (Apache);
//  - blog, robots.txt y sitemap: los regenera con herramientas/generar_blog.mjs.
// Uso: node herramientas/indexacion.mjs            (aplica)
//      node herramientas/indexacion.mjs --comprobar (solo dice si todo cuadra; sale con error si no)
import { readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { INDEXAR } from "../servidor/config.js";
import { ajustarPagina, ajustarHtaccess, robotsTxt } from "../servidor/indexacion.js";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const web = join(raiz, "web");
const comprobar = process.argv.includes("--comprobar");
const pendientes = [];

function aplicar(ruta, nuevo) {
  const actual = existsSync(ruta) ? readFileSync(ruta, "utf8") : "";
  if (actual === nuevo) return;
  pendientes.push(ruta.slice(raiz.length + 1));
  if (!comprobar) writeFileSync(ruta, nuevo);
}

for (const nombre of readdirSync(web).filter((n) => n.endsWith(".html"))) {
  const ruta = join(web, nombre);
  aplicar(ruta, ajustarPagina(readFileSync(ruta, "utf8")));
}
const htaccess = join(web, ".htaccess");
aplicar(htaccess, ajustarHtaccess(existsSync(htaccess) ? readFileSync(htaccess, "utf8") : ""));

if (comprobar) {
  // El blog y robots.txt los genera generar_blog.mjs; aquí basta con mirar robots.txt.
  if (readFileSync(join(web, "robots.txt"), "utf8") !== robotsTxt()) pendientes.push("web/robots.txt");
  const estado = INDEXAR ? "INDEXAR = true (web abierta a buscadores)" : "INDEXAR = false (web bloqueada a buscadores)";
  if (pendientes.length) {
    console.error(`${estado}, pero no cuadran: ${pendientes.join(", ")}. Ejecuta: node herramientas/indexacion.mjs`);
    process.exit(1);
  }
  console.log(`${estado}: todo cuadra.`);
} else {
  await import("./generar_blog.mjs");
  console.log(`${INDEXAR ? "Bloqueo QUITADO: la web se puede indexar." : "Bloqueo PUESTO: la web no se indexará."} Archivos cambiados: ${pendientes.join(", ") || "ninguno"} (+ blog y robots.txt regenerados).`);
}
