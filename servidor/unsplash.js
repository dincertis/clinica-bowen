// Búsqueda y descarga en Unsplash. Las condiciones de su API piden avisar de cada
// descarga (download_location) y dar crédito al autor con enlace.
import { ErrorHttp } from "./respuestas.js";

const API = "https://api.unsplash.com";
const REFERENCIA = "utm_source=clinica_bowen&utm_medium=referral";
const cabeceras = (env) => ({ Authorization: `Client-ID ${env.UNSPLASH_ACCESS_KEY}`, "Accept-Version": "v1" });

async function pedir(url, env, fetchFn) {
  const r = await fetchFn(url, { headers: cabeceras(env) });
  if (r.status === 401) throw new ErrorHttp(424, "La clave de Unsplash no es válida. Revisa UNSPLASH_ACCESS_KEY en Cloudflare (es la Access Key, no la Secret Key).");
  if (r.status === 403) throw new ErrorHttp(424, "Se ha superado el límite de búsquedas de Unsplash por esta hora. Inténtalo más tarde.");
  if (!r.ok) throw new ErrorHttp(424, `Unsplash ha respondido ${r.status}.`);
  return r.json();
}

const conReferencia = (url) => url + (url.includes("?") ? "&" : "?") + REFERENCIA;

export async function buscarFotos(consulta, env, fetchFn = globalThis.fetch) {
  const q = new URLSearchParams({ query: consulta, per_page: "12", orientation: "landscape", lang: "es" });
  const d = await pedir(`${API}/search/photos?${q}`, env, fetchFn);
  return d.results.map((f) => ({ id: f.id, miniatura: f.urls.small, autor: f.user.name, autor_url: f.user.links.html, descripcion: f.alt_description || f.description || "" }));
}

export async function descargarFoto(fotoId, ancho, env, fetchFn = globalThis.fetch) {
  if (!/^[\w-]+$/.test(fotoId)) throw new ErrorHttp(400, "Foto no válida.");
  const f = await pedir(`${API}/photos/${fotoId}`, env, fetchFn);
  await pedir(f.links.download_location, env, fetchFn);
  const imagen = await fetchFn(`${f.urls.raw}&w=${ancho}&q=70&fm=jpg&fit=max`);
  if (!imagen.ok) throw new ErrorHttp(424, "No se ha podido descargar la foto de Unsplash.");
  return {
    bytes: new Uint8Array(await imagen.arrayBuffer()),
    credito: { nombre: f.user.name, url: conReferencia(f.user.links.html) },
    alt: f.alt_description || f.description || ""
  };
}
