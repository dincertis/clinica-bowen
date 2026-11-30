// Lectura y escritura en el repositorio de GitHub, que hace de base de datos del blog.
import { ErrorHttp, ErrorConflicto } from "./respuestas.js";

export function aBase64(texto) {
  const bytes = typeof texto === "string" ? new TextEncoder().encode(texto) : texto;
  let binario = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binario += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binario);
}

export function deBase64(b64) {
  const binario = atob(b64.replace(/\s/g, ""));
  return new TextDecoder().decode(Uint8Array.from(binario, (c) => c.charCodeAt(0)));
}

const codificarRuta = (ruta) => ruta.split("/").map(encodeURIComponent).join("/");

export function crearGithub(env, fetchFn = globalThis.fetch) {
  const api = `https://api.github.com/repos/${env.GITHUB_REPO}`;
  const rama = env.GITHUB_RAMA || "main";

  async function llamar(metodo, ruta, cuerpo) {
    return fetchFn(api + ruta, {
      method: metodo,
      headers: {
        Authorization: `Bearer ${env.GITHUB_TOKEN}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "bowen-blog",
        "Content-Type": "application/json"
      },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined
    });
  }

  async function exigir(respuesta, que) {
    if (respuesta.ok) return respuesta.json();
    const detalle = await respuesta.text().catch(() => "");
    throw new ErrorHttp(424, `GitHub ha respondido ${respuesta.status} al ${que}. ${detalle.slice(0, 200)}`);
  }

  async function leer(ruta) {
    const r = await llamar("GET", `/contents/${codificarRuta(ruta)}?ref=${rama}`);
    if (r.status === 404) return null;
    const d = await exigir(r, "leer " + ruta);
    return { contenido: deBase64(d.content), sha: d.sha };
  }

  async function listar(dir) {
    const r = await llamar("GET", `/contents/${codificarRuta(dir)}?ref=${rama}`);
    if (r.status === 404) return [];
    return (await exigir(r, "listar " + dir)).filter((e) => e.type === "file").map((e) => e.name);
  }

  async function rutas(prefijo) {
    const d = await exigir(await llamar("GET", `/git/trees/${rama}?recursive=1`), "leer el árbol");
    return d.tree.filter((e) => e.type === "blob" && e.path.startsWith(prefijo)).map((e) => e.path);
  }

  async function guardar(ruta, contenido, sha, mensaje) {
    const r = await llamar("PUT", `/contents/${codificarRuta(ruta)}`, { message: mensaje, content: aBase64(contenido), branch: rama, ...(sha ? { sha } : {}) });
    // 409: sha distinto; 422: se intentó crear un archivo que ya existe.
    if (r.status === 409 || r.status === 422) throw new ErrorConflicto();
    return (await exigir(r, "guardar " + ruta)).content.sha;
  }

  async function intentarCommit(archivos, mensaje) {
    const cabeza = (await exigir(await llamar("GET", `/git/ref/heads/${rama}`), "leer la rama")).object.sha;
    const base = (await exigir(await llamar("GET", `/git/commits/${cabeza}`), "leer el commit")).tree.sha;
    const arbol = [];
    for (const a of archivos) {
      if (a.borrar) {
        arbol.push({ path: a.ruta, mode: "100644", type: "blob", sha: null });
        continue;
      }
      const blob = await exigir(await llamar("POST", "/git/blobs", { content: a.base64 ?? aBase64(a.contenido), encoding: "base64" }), "subir " + a.ruta);
      arbol.push({ path: a.ruta, mode: "100644", type: "blob", sha: blob.sha });
    }
    const nuevoArbol = (await exigir(await llamar("POST", "/git/trees", { base_tree: base, tree: arbol }), "crear el árbol")).sha;
    const commit = (await exigir(await llamar("POST", "/git/commits", { message: mensaje, tree: nuevoArbol, parents: [cabeza] }), "crear el commit")).sha;
    const r = await llamar("PATCH", `/git/refs/heads/${rama}`, { sha: commit, force: false });
    if (r.status === 422) return null; // la rama avanzó mientras tanto
    await exigir(r, "actualizar la rama");
    return commit;
  }

  async function commit(archivos, mensaje) {
    for (let intento = 0; intento < 2; intento++) {
      const sha = await intentarCommit(archivos, mensaje);
      if (sha) return sha;
    }
    throw new ErrorHttp(409, "La web ha cambiado mientras se publicaba. Inténtalo de nuevo.");
  }

  return { leer, listar, rutas, guardar, commit };
}
