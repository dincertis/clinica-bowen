import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const web = new URL("../web/", import.meta.url);
const pagina = readFileSync(new URL("index.html", web), "utf8");
const seccion = pagina.slice(pagina.indexOf('<section id="equipo">'), pagina.indexOf('<section id="calidad"'));
const ids = (re) => [...seccion.matchAll(re)].map((m) => m[1]).sort();

test("equipo: cada persona de la foto tiene silueta y ficha", () => {
  const fichas = ids(/<dialog class="ficha" id="ficha-(\w+)"/g);
  assert.equal(fichas.length, 7);
  assert.deepEqual(ids(/<path class="eq-z" data-p="(\w+)"/g), fichas);
  assert.deepEqual(ids(/<img class="eq-sil" data-p="(\w+)"/g), fichas);
});

test("equipo: existen todas las imágenes", () => {
  for (const f of new Set(ids(/(img\/equipo\/[\w-]+\.webp)/g))) assert.ok(existsSync(new URL(f, web)), f);
});

test("equipo: cada ficha conserva su número de colegiado", () => {
  const col = Object.fromEntries([...seccion.matchAll(/id="ficha-(\w+)"[\s\S]*?Nº de colegiado ([\d/]+)/g)].map((m) => [m[1], m[2]]));
  assert.deepEqual(col, { eva: "46/2703", alvaro: "46/4560", fernando: "46/18050", hortensia: "46/3347", mgarcia: "46/2985", mgil: "46/127", sara: "46/1078" });
});
