// Lógica de la API del editor. Recibe un repositorio con la forma de crearGithub(),
// así las Functions quedan en una línea y esto se prueba sin Cloudflare.
import { ErrorHttp, ErrorConflicto } from "./respuestas.js";
import { DOMINIO } from "./config.js";
import { slugify } from "./texto.js";
import { limpiarHtml } from "./limpiar.js";
import { generarSitio, relacionados } from "./sitio.js";
import { renderArticulo, urlArticulo } from "./plantillas.js";
import { erroresPublicacion, huella, revisado } from "../web/admin/seo.js";

const DIR = "contenido/blog";
const ID = /^\d{4}-\d{2}-\d{2}-[a-z0-9]{4}$/;
const PAGINA_ARTICULO = /^web\/blog\/[^/]+\/index\.html$/;

const rutaDe = (id) => `${DIR}/${id}.json`;

export function comprobarId(id) {
  if (!ID.test(String(id))) throw new ErrorHttp(400, "Identificador de artículo no válido.");
}

async function leerTodos(repo) {
  const nombres = (await repo.listar(DIR)).filter((n) => n.endsWith(".json"));
  return Promise.all(nombres.map(async (n) => {
    try {
      return JSON.parse((await repo.leer(`${DIR}/${n}`)).contenido);
    } catch {
      return { id: n.slice(0, -5), estado: "dañado" }; // un archivo roto no debe tumbar la lista
    }
  }));
}

const limpio = (a) => ({ ...a, cuerpo: limpiarHtml(a.cuerpo) });

export async function listarArticulos(repo) {
  return (await leerTodos(repo))
    .map((a) => ({ id: a.id, estado: a.estado, titulo: a.titulo || (a.estado === "dañado" ? `(archivo dañado: ${a.id})` : "(sin título)"), actualizado: a.actualizado }))
    .sort((a, b) => (b.actualizado || "").localeCompare(a.actualizado || "") || b.id.localeCompare(a.id));
}

export async function leerArticulo(repo, id) {
  comprobarId(id);
  const r = await repo.leer(rutaDe(id));
  if (!r) throw new ErrorHttp(404, "No existe ese artículo.");
  try {
    return { articulo: JSON.parse(r.contenido), sha: r.sha };
  } catch {
    throw new ErrorHttp(422, `El archivo ${rutaDe(id)} está dañado y hay que repararlo en GitHub.`);
  }
}

// Estados: borrador -> revision (pide revisión) -> publicado. Los cambia solo el servidor.
export async function guardarArticulo(repo, { articulo, sha }, ahora) {
  comprobarId(articulo?.id);
  const actualArchivo = await repo.leer(rutaDe(articulo.id));
  if ((actualArchivo?.sha ?? null) !== (sha ?? null)) throw new ErrorConflicto();
  const anterior = actualArchivo ? JSON.parse(actualArchivo.contenido) : null;
  const otros = (await leerTodos(repo)).filter((a) => a.id !== articulo.id);

  const nuevo = limpio({
    ...articulo,
    estado: anterior?.estado ?? "borrador",
    publicado: anterior?.publicado ?? null,
    revision: anterior?.revision ?? null,
    creado: anterior?.creado ?? ahora,
    actualizado: ahora,
    slugs_anteriores: [...(anterior?.slugs_anteriores || [])]
  });
  if (nuevo.slug || nuevo.titulo) nuevo.slug = slugify(nuevo.slug || nuevo.titulo, otros.map((a) => a.slug));
  const viejo = anterior?.slug;
  if (anterior?.estado === "publicado" && viejo && viejo !== nuevo.slug && !nuevo.slugs_anteriores.includes(viejo)) nuevo.slugs_anteriores.push(viejo);
  // Si el texto cambia después de revisarlo, vuelve a ser borrador: hace falta otra revisión.
  if (nuevo.revision && !revisado(nuevo) && nuevo.estado === "revision") nuevo.estado = "borrador";
  const nuevoSha = await repo.guardar(rutaDe(nuevo.id), JSON.stringify(nuevo, null, 2) + "\n", sha ?? null, `Blog: guarda "${nuevo.titulo || nuevo.id}"`);
  return { articulo: nuevo, sha: nuevoSha };
}

export async function borrarArticulo(repo, id) {
  const { articulo } = await leerArticulo(repo, id);
  if (articulo.estado === "publicado") throw new ErrorHttp(409, "Despublica el artículo antes de borrarlo.");
  const imagenes = await repo.rutas(`web/blog/img/${id}/`);
  await repo.commit([rutaDe(id), ...imagenes].map((ruta) => ({ ruta, borrar: true })), `Blog: borra "${articulo.titulo || id}"`);
  return { ok: true };
}

// Pedir revisión: pasa a "revision" (lo ve quien revisa). No publica nada.
export async function pedirRevision(repo, id, correo, ahora) {
  const { articulo, sha } = await leerArticulo(repo, id);
  if (articulo.estado === "publicado") throw new ErrorHttp(409, "Este artículo ya está publicado.");
  const errores = erroresPublicacion({ ...articulo, revision: { huella: huella(articulo) } });
  if (errores.length) throw new ErrorHttp(400, "Todavía no se puede enviar a revisión.", { errores });
  const nuevo = { ...articulo, estado: "revision", solicitud: { por: correo, fecha: ahora }, actualizado: ahora };
  const nuevoSha = await repo.guardar(rutaDe(id), JSON.stringify(nuevo, null, 2) + "\n", sha, `Blog: pide revisión de "${nuevo.titulo}"`);
  return { articulo: nuevo, sha: nuevoSha };
}

// Aprobar: solo quien está en REVISORES. Anota quién y cuándo, y la huella de lo aprobado.
export async function aprobar(repo, id, correo, revisores, ahora) {
  if (!revisores.includes(String(correo).toLowerCase())) throw new ErrorHttp(403, "Solo la persona que revisa en la clínica puede aprobar un artículo.");
  const { articulo, sha } = await leerArticulo(repo, id);
  const nuevo = { ...articulo, revision: { por: correo, fecha: ahora, huella: huella(articulo) }, actualizado: ahora };
  const nuevoSha = await repo.guardar(rutaDe(id), JSON.stringify(nuevo, null, 2) + "\n", sha, `Blog: aprueba "${nuevo.titulo}"`);
  return { articulo: nuevo, sha: nuevoSha };
}

async function regenerar(repo, id, cambiar, mensaje) {
  const todos = await leerTodos(repo);
  // Sin sus datos, las páginas de un artículo dañado se borrarían al regenerar.
  const danado = todos.find((a) => a.estado === "dañado");
  if (danado) throw new ErrorHttp(422, `No se puede publicar: el archivo ${rutaDe(danado.id)} está dañado y hay que repararlo en GitHub.`);
  const i = todos.findIndex((a) => a.id === id);
  if (i < 0) throw new ErrorHttp(404, "No existe ese artículo.");
  todos[i] = cambiar(todos[i]);
  const archivos = generarSitio(todos);
  const nuevas = new Set(archivos.map((a) => a.ruta));
  const sobran = (await repo.rutas("web/blog/")).filter((r) => PAGINA_ARTICULO.test(r) && !nuevas.has(r));
  await repo.commit([
    { ruta: rutaDe(id), contenido: JSON.stringify(todos[i], null, 2) + "\n" },
    ...archivos,
    ...sobran.map((ruta) => ({ ruta, borrar: true }))
  ], mensaje(todos[i]));
  return todos[i];
}

export async function publicar(repo, id, ahora) {
  comprobarId(id);
  const { articulo } = await leerArticulo(repo, id);
  const errores = erroresPublicacion(articulo);
  if (errores.length) throw new ErrorHttp(400, "Todavía no se puede publicar.", { errores });
  const a = await regenerar(repo, id,
    (x) => ({ ...x, estado: "publicado", publicado: x.publicado || ahora.slice(0, 10), actualizado: ahora }),
    (x) => `Blog: publica "${x.titulo}"`);
  return { url: DOMINIO + urlArticulo(a) };
}

export async function despublicar(repo, id, ahora) {
  comprobarId(id);
  await regenerar(repo, id, (x) => ({ ...x, estado: "borrador", actualizado: ahora }), (x) => `Blog: despublica "${x.titulo}"`);
  return { ok: true };
}

export async function vistaPrevia(repo, articulo) {
  const publicados = (await leerTodos(repo)).filter((a) => a.estado === "publicado");
  const a = limpio({ ...articulo, publicado: articulo.publicado || new Date().toISOString().slice(0, 10) });
  return renderArticulo(a, relacionados(a, publicados).map(limpio));
}
