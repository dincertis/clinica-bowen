import { test } from "node:test";
import assert from "node:assert/strict";
import { limpiarHtml } from "../servidor/limpiar.js";
import { guardarArticulo, pedirRevision, aprobar, publicar, despublicar, listarArticulos, leerArticulo, vistaPrevia } from "../servidor/api.js";
import { generarSitio } from "../servidor/sitio.js";
import { erroresPublicacion, revisado, huella } from "../web/admin/seo.js";
import { ErrorConflicto } from "../servidor/respuestas.js";

function repoFalso() {
  const archivos = new Map();
  let n = 0;
  return {
    archivos,
    async leer(r) { const f = archivos.get(r); return f ? { contenido: f.contenido, sha: f.sha } : null; },
    async listar(dir) { return [...archivos.keys()].filter((r) => r.startsWith(dir + "/")).map((r) => r.slice(dir.length + 1)); },
    async rutas(p) { return [...archivos.keys()].filter((r) => r.startsWith(p)); },
    async guardar(r, contenido, sha) {
      const actual = archivos.get(r);
      if ((actual?.sha ?? null) !== (sha ?? null)) throw new ErrorConflicto();
      const nuevo = "s" + ++n; archivos.set(r, { contenido, sha: nuevo }); return nuevo;
    },
    async commit(lista) { for (const a of lista) { if (a.borrar) archivos.delete(a.ruta); else archivos.set(a.ruta, { contenido: a.contenido, sha: "s" + ++n }); } }
  };
}

const base = (extra = {}) => ({
  id: "2026-11-25-abcd", autor: "eva", tema: "periodoncia", palabras_clave: ["encías que sangran"],
  titulo: "Encías que sangran: qué significa", slug: "", entradilla: "Si te sangran las encías al cepillarte no es normal. Te explicamos las causas más habituales y cuándo conviene ir al dentista.",
  alt_portada: "Sonrisa", portada: { ruta: "/blog/img/2026-11-25-abcd/portada.jpg" },
  cuerpo: "<h2>Encías que sangran</h2><p>Texto de prueba.</p>", ...extra
});

test("limpiarHtml quita scripts y atributos peligrosos", () => {
  const sucio = '<p onclick="x()">Hola<script>alert(1)</script></p><a href="javascript:alert(1)">mal</a><img src="http://x/y.jpg">';
  const limpio = limpiarHtml(sucio);
  assert.ok(!/script|onclick|javascript|<img/i.test(limpio));
  assert.ok(limpio.includes("Hola"));
});

test("flujo: no se publica sin revisión; solo revisores aprueban; editar invalida", async () => {
  const repo = repoFalso();
  const t0 = "2026-11-25T10:00:00.000Z";
  let { articulo, sha } = await guardarArticulo(repo, { articulo: base(), sha: null }, t0);
  assert.equal(articulo.slug, "encias-que-sangran-que-significa");
  await assert.rejects(() => publicar(repo, articulo.id, t0), /Todavía no se puede publicar/);
  ({ articulo, sha } = await pedirRevision(repo, articulo.id, "estefania@x.es", t0));
  assert.equal(articulo.estado, "revision");
  await assert.rejects(() => aprobar(repo, articulo.id, "estefania@x.es", ["horte@x.es"], t0), /revisa/);
  ({ articulo, sha } = await aprobar(repo, articulo.id, "horte@x.es", ["horte@x.es"], t0));
  assert.ok(revisado(articulo));
  // Editar después de aprobar invalida la revisión y devuelve a borrador.
  ({ articulo, sha } = await guardarArticulo(repo, { articulo: { ...articulo, cuerpo: articulo.cuerpo + "<p>Más.</p>" }, sha }, t0));
  assert.ok(!revisado(articulo));
  assert.equal(articulo.estado, "borrador");
  await assert.rejects(() => publicar(repo, articulo.id, t0), /Todavía no/);
  ({ articulo } = await pedirRevision(repo, articulo.id, "estefania@x.es", t0));
  ({ articulo } = await aprobar(repo, articulo.id, "horte@x.es", ["horte@x.es"], t0));
  const r = await publicar(repo, articulo.id, "2026-11-26T09:00:00.000Z");
  assert.match(r.url, /\/blog\/encias-que-sangran-que-significa\/$/);
  assert.ok(repo.archivos.has("web/blog/encias-que-sangran-que-significa/index.html"));
  assert.ok(repo.archivos.has("web/blog/index.html") && repo.archivos.has("web/sitemap.xml"));
  await despublicar(repo, articulo.id, "2026-11-27T09:00:00.000Z");
  assert.ok(!repo.archivos.has("web/blog/encias-que-sangran-que-significa/index.html"));
  assert.equal((await leerArticulo(repo, articulo.id)).articulo.estado, "borrador");
});

test("las marcas [comprobar] impiden publicar", () => {
  const a = base({ cuerpo: "<h2>x</h2><p>El 40 % [comprobar]</p>" });
  a.revision = { huella: huella(a) };
  assert.ok(erroresPublicacion(a).some((e) => /\[comprobar\]/.test(e)));
});

test("conflicto de versión", async () => {
  const repo = repoFalso();
  const { sha } = await guardarArticulo(repo, { articulo: base(), sha: null }, "t");
  await guardarArticulo(repo, { articulo: base({ titulo: "Otro título distinto" }), sha }, "t");
  await assert.rejects(() => guardarArticulo(repo, { articulo: base(), sha }, "t"), ErrorConflicto);
});

test("sitio: redirecciones del WordPress y de slugs antiguos", () => {
  const a = { ...base({ slug: "nuevo" }), estado: "publicado", publicado: "2026-11-01", ruta_antigua: "/viejo-wp/", slugs_anteriores: ["anterior"] };
  const arch = Object.fromEntries(generarSitio([a]).map((f) => [f.ruta, f.contenido]));
  assert.match(arch["web/_redirects"], /\/viejo-wp\/ \/blog\/nuevo\/ 301/);
  assert.match(arch["web/_redirects"], /\/blog\/anterior\/ \/blog\/nuevo\/ 301/);
  assert.match(arch["web/blog/nuevo/index.html"], /application\/ld\+json/);
  assert.match(arch["web/blog/indice.json"], /"slug":"nuevo"/);
});

test("lista y vista previa", async () => {
  const repo = repoFalso();
  await guardarArticulo(repo, { articulo: base(), sha: null }, "2026-11-25T10:00:00.000Z");
  assert.equal((await listarArticulos(repo)).length, 1);
  assert.match(await vistaPrevia(repo, base({ slug: "x" })), /<h1>Encías que sangran/);
});

test("indexación: en pruebas todo bloqueado; al lanzar se quita sin dejar rastro", async () => {
  const { INDEXAR } = await import("../servidor/config.js");
  const { robotsTxt, metaRobots, ajustarPagina, ajustarHtaccess } = await import("../servidor/indexacion.js");
  assert.equal(INDEXAR, false, "mientras la web esté en pruebas INDEXAR debe ser false");
  const robots = generarSitio([]).find((a) => a.ruta === "web/robots.txt").contenido;
  assert.match(robots, /Disallow: \/\n/);
  assert.ok(!/Sitemap:/i.test(robots), "en pruebas no se anuncia el sitemap");
  assert.ok(generarSitio([]).find((a) => a.ruta === "web/blog/index.html").contenido.includes('content="noindex, nofollow"'));
  assert.match(robotsTxt(true), /Allow: \/\n[\s\S]*Sitemap: https:\/\/clinicadentalmartibowen\.com\/sitemap\.xml/);
  assert.equal(metaRobots(true), "");

  const original = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>x</title><meta name="robots" content="noindex"></head></html>';
  const bloqueada = ajustarPagina(original, false);
  assert.ok(bloqueada.includes('content="noindex, nofollow"'));
  assert.equal(ajustarPagina(bloqueada, false), bloqueada, "aplicar dos veces no duplica");
  assert.equal(ajustarPagina(bloqueada, true), original, "al lanzar se quita y se respeta el noindex propio");

  const reglas = "RewriteEngine On\n";
  const conBloque = ajustarHtaccess(reglas, false);
  assert.match(conBloque, /X-Robots-Tag "noindex, nofollow"/);
  assert.equal(ajustarHtaccess(conBloque, false), conBloque);
  assert.equal(ajustarHtaccess(conBloque, true), reglas);
});
