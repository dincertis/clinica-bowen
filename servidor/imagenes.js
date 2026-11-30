// Guardado de imágenes en web/blog/img/<id>/. El navegador las manda ya reducidas.
import { ErrorHttp } from "./respuestas.js";
import { slugify } from "./texto.js";
import { aBase64 } from "./github.js";
import { comprobarId } from "./api.js";
import { descargarFoto } from "./unsplash.js";

const MAXIMO = 1.5 * 1024 * 1024;
const ANCHOS = { portada: 2000, cuerpo: 1600 };

async function guardar(repo, id, nombre, base64) {
  const dir = `web/blog/img/${id}/`;
  const usados = (await repo.rutas(dir)).map((r) => r.slice(dir.length).replace(/\.jpg$/, ""));
  const archivo = slugify(nombre.replace(/\.[a-z0-9]+$/i, "") || "imagen", usados) || "imagen";
  await repo.commit([{ ruta: `${dir}${archivo}.jpg`, base64 }], `Blog: imagen ${archivo}.jpg`);
  return `/blog/img/${id}/${archivo}.jpg`;
}

export async function subirImagen(repo, { id, nombre, base64 }) {
  comprobarId(id);
  const cabecera = atob(String(base64 ?? "").slice(0, 8));
  if (cabecera.charCodeAt(0) !== 0xff || cabecera.charCodeAt(1) !== 0xd8) throw new ErrorHttp(400, "La imagen tiene que ser JPEG.");
  if ((base64.length * 3) / 4 > MAXIMO) throw new ErrorHttp(400, "La imagen pesa demasiado (máximo 1,5 MB).");
  return { ruta: await guardar(repo, id, String(nombre || "imagen"), base64) };
}

export async function elegirUnsplash(repo, { id, foto, uso }, env, fetchFn = globalThis.fetch) {
  comprobarId(id);
  const { bytes, credito, alt } = await descargarFoto(foto, ANCHOS[uso] || ANCHOS.cuerpo, env, fetchFn);
  return { ruta: await guardar(repo, id, `unsplash-${foto}`, aBase64(bytes)), credito, alt };
}
