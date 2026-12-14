// Tarjeta para compartir (Open Graph): que esté completa, con URLs absolutas y en el dominio que toca según INDEXAR.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { DOMINIO, DOMINIO_PRUEBAS } from "../servidor/config.js";
import { ajustarCompartir, ajustarPagina, dominioPublico } from "../servidor/indexacion.js";

const web = new URL("../web/", import.meta.url);
const meta = (html, clave) => html.match(new RegExp(`<meta (?:property|name)="${clave}" content="([^"]*)">`))?.[1];

test("la imagen de la tarjeta existe, mide 1200x630 y pesa menos de 300 KB", () => {
  const ruta = new URL("img/compartir.jpg", web);
  const jpg = readFileSync(ruta);
  assert.ok(statSync(ruta).size < 300 * 1024, "WhatsApp no muestra imágenes pesadas");
  // Busca el marcador SOF0/SOF2 del JPEG para leer alto y ancho.
  let i = 2;
  while (i < jpg.length && !(jpg[i] === 0xff && (jpg[i + 1] === 0xc0 || jpg[i + 1] === 0xc2))) i += 2 + jpg.readUInt16BE(i + 2);
  assert.equal(jpg.readUInt16BE(i + 7), 1200);
  assert.equal(jpg.readUInt16BE(i + 5), 630);
});

test("las páginas públicas llevan la tarjeta completa, con el dominio de pruebas", () => {
  const conTarjeta = readdirSync(web).filter((n) => n.endsWith(".html") && readFileSync(new URL(n, web), "utf8").includes('property="og:title"'));
  for (const n of ["index.html", "implantologia-avanzada.html", "periodoncia-avanzada.html", "endodoncia-avanzada.html", "cirugia-laser.html", "oclusion.html", "rehabilitaciones-complejas.html", "eva-marti-bowen.html"]) {
    assert.ok(conTarjeta.includes(n), `${n} sin tarjeta`);
  }
  for (const n of conTarjeta) {
    const h = readFileSync(new URL(n, web), "utf8");
    for (const c of ["og:type", "og:site_name", "og:title", "og:description", "og:image:width", "og:image:height", "og:image:alt", "twitter:card"]) assert.ok(meta(h, c), `${n}: falta ${c}`);
    assert.equal(meta(h, "og:locale"), "es_ES");
    assert.equal(meta(h, "og:image"), `${dominioPublico()}/img/compartir.jpg`, n);
    assert.equal(meta(h, "og:url"), `${dominioPublico()}/${n === "index.html" ? "" : n}`, n);
    assert.equal(meta(h, "og:title"), h.match(/<title>([^<]*)<\/title>/)[1], `${n}: og:title distinto del <title>`);
  }
});

test("al lanzar, las URLs de la tarjeta pasan al dominio definitivo (y se puede volver atrás)", () => {
  const h = `<meta property="og:url" content="${DOMINIO_PRUEBAS}/oclusion.html"><meta property="og:image" content="${DOMINIO_PRUEBAS}/img/compartir.jpg"><meta name="twitter:image" content="${DOMINIO_PRUEBAS}/img/compartir.jpg"><a href="${DOMINIO_PRUEBAS}/">`;
  const lanzada = ajustarCompartir(h, true);
  assert.ok(!/content="https:\/\/nueva\./.test(lanzada), "quedan URLs de la tarjeta en nueva.");
  assert.ok(lanzada.includes(`content="${DOMINIO}/img/compartir.jpg"`));
  assert.ok(lanzada.includes(`href="${DOMINIO_PRUEBAS}/"`), "solo toca las metas de la tarjeta");
  assert.equal(ajustarCompartir(lanzada, false), h);
  const pagina = readFileSync(new URL("index.html", web), "utf8");
  assert.ok(!ajustarPagina(pagina, true).includes(DOMINIO_PRUEBAS), "index.html lanzada no debe nombrar nueva.");
});

test("en pruebas, robots.txt deja leer la tarjeta a las redes sociales pero bloquea a los buscadores", async () => {
  const { robotsTxt } = await import("../servidor/indexacion.js");
  const r = robotsTxt(false);
  assert.match(r, /User-agent: facebookexternalhit\n[\s\S]*?Allow: \//);
  assert.match(r, /User-agent: \*\nDisallow: \/\n/);
  assert.ok(!/Googlebot|Bingbot/i.test(r));
});
