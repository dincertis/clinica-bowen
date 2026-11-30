// Editor del blog. Habla con /api/* (Pages Functions, protegidas por Cloudflare Access).
import { comprobarSeo, erroresPublicacion, marcasPendientes, revisado } from "./seo.js";

const $ = (id) => document.getElementById(id);

const estado = {
  articulo: null,
  sha: null,
  sucio: false,
  usoImagen: "portada"
};

// Igual que servidor/texto.js; el servidor resuelve los slugs repetidos.
const slugify = (t) => String(t ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
  .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/, "");

const quill = new Quill("#texto", {
  theme: "snow",
  modules: {
    toolbar: {
      container: [[{ header: [2, 3, false] }], ["bold", "italic"], [{ list: "ordered" }, { list: "bullet" }], ["blockquote", "link", "image"], ["clean"]],
      handlers: { image: () => abrirImagen("cuerpo") }
    }
  }
});

// ---------- Comunicación con el servidor ----------

async function api(metodo, ruta, datos) {
  let r;
  try {
    r = await fetch("/api/" + ruta, {
      method: metodo,
      headers: datos ? { "Content-Type": "application/json" } : {},
      body: datos ? JSON.stringify(datos) : undefined,
      credentials: "same-origin"
    });
  } catch {
    // Con la sesión caducada, Access redirige a su página de entrada y fetch falla.
    throw new Error("No se puede conectar. Si llevas rato sin usar el editor, recarga la página para volver a entrar.");
  }
  if (r.status === 401 || r.redirected) throw new Error("La sesión ha caducado. Recarga la página para volver a entrar.");
  const tipo = r.headers.get("Content-Type") || "";
  const d = tipo.includes("json") ? await r.json() : await r.text();
  if (!r.ok) {
    const e = new Error(d.error || `Error ${r.status}. ${String(d).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").slice(0, 160)}`);
    e.errores = d.errores;
    throw e;
  }
  return d;
}

// tipo: "error" (rojo), "ok" (verde) o "" (normal). html solo para textos nuestros con enlaces.
function avisar(texto, tipo = "", html = false) {
  $("aviso")[html ? "innerHTML" : "textContent"] = texto;
  $("aviso").className = tipo;
}

async function ocupado(boton, texto, tarea) {
  const original = boton.textContent;
  const botones = document.querySelectorAll(".pie button, #boton-generar");
  botones.forEach((b) => { b.disabled = true; });
  boton.textContent = texto;
  try {
    return await tarea();
  } catch (e) {
    avisar(e.message + (e.errores ? " " + e.errores.join(". ") + "." : ""), "error");
    return undefined;
  } finally {
    boton.textContent = original;
    botones.forEach((b) => { b.disabled = false; });
    actualizarComprobaciones();
  }
}

// ---------- Formulario <-> artículo ----------

function cuerpoActual() {
  // getSemanticHTML devuelve listas ul/ol normales; los &nbsp; los mete Quill entre palabras.
  const html = quill.getSemanticHTML().replace(/&nbsp;/g, " ");
  return quill.getText().trim() || /<img/.test(html) ? html : "";
}

function leerFormulario() {
  const a = estado.articulo;
  if (!a) return;
  a.tema = $("tema").value;
  a.autor = $("autor").value;
  a.palabras_clave = $("palabras").value.split(",").map((p) => p.trim()).filter(Boolean);
  a.titulo = $("titulo").value.trim();
  a.slug = $("slug").value.trim();
  a.entradilla = $("entradilla").value.trim();
  a.alt_portada = $("alt").value.trim();
  a.cuerpo = cuerpoActual();
}

const ETIQUETA = { borrador: "Borrador", revision: "En revisión", publicado: "Publicado", dañado: "Archivo dañado" };

function pintarFormulario() {
  const a = estado.articulo;
  $("tema").value = a.tema;
  $("autor").value = a.autor;
  $("palabras").value = (a.palabras_clave || []).join(", ");
  $("titulo").value = a.titulo || "";
  $("slug").value = a.slug || "";
  $("slug").dataset.manual = a.slug && a.slug !== slugify(a.titulo) ? "1" : "";
  $("entradilla").value = a.entradilla || "";
  $("alt").value = a.alt_portada || "";
  quill.setContents([]);
  if (a.cuerpo) quill.clipboard.dangerouslyPasteHTML(a.cuerpo, "silent");
  const p = a.portada;
  $("portada-img").hidden = !p;
  if (p) $("portada-img").src = p.ruta;
  // El nombre viene de Unsplash: se escribe como texto, nunca como HTML.
  $("portada-credito").textContent = p?.credito ? `Foto: ${p.credito.nombre} / Unsplash` : "";
  $("despublicar").hidden = a.estado !== "publicado";
  $("borrar").hidden = a.estado === "publicado";
  $("ficha").hidden = false;
  $("pie").hidden = false;
  actualizarComprobaciones();
}

function actualizarComprobaciones() {
  const a = estado.articulo;
  if (!a) return;
  leerFormulario();
  $("cuenta-titulo").textContent = `${a.titulo.length}/60`;
  $("cuenta-entradilla").textContent = `${a.entradilla.length} caracteres (120–160)`;
  $("seo").innerHTML = "";
  for (const r of comprobarSeo(a)) {
    const li = document.createElement("li");
    li.textContent = (r.ok ? "✓ " : "✗ ") + r.regla;
    $("seo").appendChild(li);
  }
  const aprobado = revisado(a) && !estado.sucio;
  const errores = erroresPublicacion(a);
  $("errores").innerHTML = "";
  for (const e of errores) {
    const li = document.createElement("li");
    li.textContent = e;
    $("errores").appendChild(li);
  }
  for (const m of marcasPendientes(a)) {
    const li = document.createElement("li");
    li.textContent = "Por revisar: …" + m;
    $("errores").appendChild(li);
  }
  const rev = a.revision;
  $("estado").className = "estado" + (aprobado ? " ok" : "");
  $("estado").textContent = a.estado === "publicado" && aprobado ? "Publicado." :
    aprobado ? `Texto aprobado por ${rev.por} el ${new Date(rev.fecha).toLocaleDateString("es-ES")}. Listo para publicar.` :
    a.estado === "revision" ? "Pendiente de revisión por la clínica." : "Borrador: aún no está aprobado para publicar.";
  $("pedir").hidden = a.estado !== "borrador" || aprobado;
  $("aprobar").hidden = aprobado;
  $("publicar").disabled = !aprobado || errores.some((e) => !e.startsWith("Falta la revisión"));
  $("publicar").textContent = a.estado === "publicado" && aprobado && !estado.pendiente ? "Publicado ✓" : "Publicar";
  if (a.estado === "publicado" && aprobado && !estado.pendiente) $("publicar").disabled = true;
}

function marcarSucio() {
  estado.sucio = true;
  estado.pendiente = true;
  actualizarComprobaciones();
}

// ---------- Lista y carga ----------

async function cargarLista() {
  const lista = await api("GET", "articulos");
  $("lista").innerHTML = "";
  for (const a of lista) {
    const li = document.createElement("li");
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.id = a.id;
    b.setAttribute("aria-current", String(a.id === estado.articulo?.id));
    b.innerHTML = `<span></span><small>${ETIQUETA[a.estado] || "Borrador"}${a.actualizado ? ` · ${new Date(a.actualizado).toLocaleDateString("es-ES")}` : ""}</small>`;
    b.firstChild.textContent = a.titulo;
    b.addEventListener("click", () => abrir(a.id));
    li.appendChild(b);
    $("lista").appendChild(li);
  }
}

const seguirSinGuardar = () => !estado.sucio || confirm("Hay cambios sin guardar. ¿Seguir y perderlos?");

async function abrir(id) {
  if (!seguirSinGuardar()) return;
  try {
    const { articulo, sha } = await api("GET", "articulos/" + id);
    Object.assign(estado, { articulo, sha, sucio: false, pendiente: articulo.estado !== "publicado" });
    pintarFormulario();
    avisar("");
    document.querySelectorAll("#lista button").forEach((b) => b.setAttribute("aria-current", String(b.dataset.id === id)));
  } catch (e) {
    avisar(e.message, "error");
  }
}

function nuevo() {
  if (!seguirSinGuardar()) return;
  const hoy = new Date().toISOString().slice(0, 10);
  const azar = Array.from(crypto.getRandomValues(new Uint8Array(4)), (n) => "abcdefghijklmnopqrstuvwxyz0123456789"[n % 36]).join("");
  estado.articulo = { id: `${hoy}-${azar}`, estado: "borrador", autor: "eva", tema: "salud", palabras_clave: [], portada: null, slug: "", titulo: "", entradilla: "", cuerpo: "", alt_portada: "", revision: null, slugs_anteriores: [] };
  Object.assign(estado, { sha: null, sucio: false, pendiente: true });
  pintarFormulario();
  $("generar").open = true;
  avisar("Artículo nuevo. Se guarda como borrador hasta que se apruebe y publique.");
}

// ---------- Acciones ----------

async function guardar() {
  leerFormulario();
  const r = await api("PUT", "articulos/" + estado.articulo.id, { articulo: estado.articulo, sha: estado.sha });
  estado.articulo = r.articulo;
  estado.sha = r.sha;
  estado.sucio = false;
  pintarFormulario();
  await cargarLista();
}

async function generar() {
  leerFormulario();
  const a = estado.articulo;
  if (!a.palabras_clave.length) return avisar("Escribe al menos una palabra clave.", "error");
  if ((a.titulo || a.cuerpo) && !confirm("El borrador sustituirá el título, la entradilla y el texto. ¿Seguir?")) return;
  await ocupado($("boton-generar"), "Generando…", async () => {
    const r = await api("POST", "borrador", { tema: a.tema, palabras_clave: a.palabras_clave, notas: $("notas").value });
    Object.assign(a, { titulo: r.titulo, entradilla: r.entradilla, cuerpo: r.cuerpo, slug: slugify(r.titulo) });
    estado.sucio = true;
    pintarFormulario();
    $("generar").open = false;
    avisar("Borrador generado. Revisa el texto y las marcas [comprobar] antes de publicar; aún no está guardado.");
  });
}

async function pedirRevision() {
  await ocupado($("pedir"), "Enviando…", async () => {
    await guardar();
    const r = await api("POST", "revisar", { id: estado.articulo.id, accion: "pedir" });
    Object.assign(estado, { articulo: r.articulo, sha: r.sha });
    pintarFormulario();
    await cargarLista();
    avisar("Enviado a revisión. Quien revisa en la clínica lo verá en la lista como «En revisión».", "ok");
  });
}

async function aprobar() {
  if (!confirm("Al aprobar confirmas que has leído el texto completo y que es correcto. Si luego se cambia algo, habrá que aprobarlo otra vez. ¿Aprobar?")) return;
  await ocupado($("aprobar"), "Aprobando…", async () => {
    await guardar();
    const r = await api("POST", "revisar", { id: estado.articulo.id, accion: "aprobar" });
    Object.assign(estado, { articulo: r.articulo, sha: r.sha });
    pintarFormulario();
    await cargarLista();
    avisar("Texto aprobado. Ya se puede publicar.", "ok");
  });
}

async function publicar() {
  await ocupado($("publicar"), "Publicando…", async () => {
    await guardar();
    const r = await api("POST", "publicar", { id: estado.articulo.id });
    await abrir(estado.articulo.id);
    estado.pendiente = false;
    pintarFormulario();
    await cargarLista();
    avisar(`✓ Publicado. Estará en la web en un par de minutos: <a href="${r.url}" target="_blank" rel="noopener">ver el artículo</a>.`, "ok", true);
  });
}

async function vistaPrevia() {
  leerFormulario();
  const ventana = window.open("", "_blank");
  await ocupado($("previa"), "Preparando…", async () => {
    const html = await api("POST", "vista-previa", { articulo: estado.articulo });
    ventana.document.open();
    ventana.document.write(html.replace("<head>", `<head><base href="${location.origin}/">`));
    ventana.document.close();
  });
}

async function despublicar() {
  if (!confirm("El artículo dejará de verse en la web. ¿Despublicar?")) return;
  await ocupado($("despublicar"), "Despublicando…", async () => {
    await api("POST", "despublicar", { id: estado.articulo.id });
    estado.sucio = false;
    await abrir(estado.articulo.id);
    await cargarLista();
    avisar("Despublicado. Sigue guardado como borrador.");
  });
}

async function borrar() {
  if (!confirm("Se borrará el artículo y sus fotos. No se puede deshacer. ¿Borrar?")) return;
  await ocupado($("borrar"), "Borrando…", async () => {
    if (estado.sha) await api("DELETE", "articulos/" + estado.articulo.id);
    Object.assign(estado, { articulo: null, sha: null, sucio: false });
    $("ficha").hidden = true;
    $("pie").hidden = true;
    await cargarLista();
  });
}

// ---------- Imágenes ----------

async function reducir(archivo, lado) {
  let imagen;
  try {
    imagen = await createImageBitmap(archivo);
  } catch {
    throw new Error("No se puede leer esta foto. Guárdala como JPEG e inténtalo de nuevo.");
  }
  const escala = Math.min(1, lado / Math.max(imagen.width, imagen.height));
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.round(imagen.width * escala);
  lienzo.height = Math.round(imagen.height * escala);
  lienzo.getContext("2d").drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  const blob = await new Promise((ok) => lienzo.toBlob(ok, "image/jpeg", 0.7));
  const url = await new Promise((ok) => { const l = new FileReader(); l.onload = () => ok(l.result); l.readAsDataURL(blob); });
  return url.split(",")[1];
}

function abrirImagen(uso) {
  estado.usoImagen = uso;
  $("imagen-titulo").textContent = uso === "portada" ? "Foto de portada" : "Imagen para el texto";
  $("imagen").showModal();
}

function colocarImagen({ ruta, credito = null, alt = "" }) {
  if (estado.usoImagen === "portada") {
    estado.articulo.portada = { ruta, credito };
    if (!$("alt").value) $("alt").value = alt;
    pintarFormularioConservando();
  } else {
    const texto = prompt("Texto alternativo de la imagen (describe lo que se ve):", alt) || "";
    const posicion = quill.getSelection(true)?.index ?? quill.getLength();
    quill.insertEmbed(posicion, "image", ruta, "user");
    quill.formatText(posicion, 1, "alt", texto, "user");
    quill.setSelection(posicion + 1);
  }
  estado.sucio = true;
  estado.pendiente = true;
  avisar(credito ? "Foto añadida. El crédito al autor sale bajo el artículo." : "Foto añadida.");
}

// Repinta la portada sin perder lo escrito.
function pintarFormularioConservando() {
  leerFormulario();
  pintarFormulario();
}

async function subirArchivo() {
  const archivo = $("archivo").files[0];
  $("archivo").value = "";
  if (!archivo) return;
  $("imagen").close();
  await ocupado($("guardar"), "Subiendo foto…", async () => {
    const base64 = await reducir(archivo, estado.usoImagen === "portada" ? 2000 : 1600);
    const nombre = estado.usoImagen === "portada" ? "portada" : archivo.name;
    colocarImagen(await api("POST", "imagenes", { id: estado.articulo.id, nombre, base64 }));
  });
}

async function buscarUnsplash(evento) {
  evento.preventDefault();
  const q = $("unsplash-q").value.trim();
  if (!q) return;
  const caja = $("unsplash-resultados");
  caja.textContent = "Buscando…";
  try {
    const fotos = await api("GET", "unsplash?q=" + encodeURIComponent(q));
    caja.innerHTML = fotos.length ? "" : "Sin resultados. Prueba con otras palabras, mejor en inglés.";
    for (const f of fotos) {
      const b = document.createElement("button");
      b.type = "button";
      b.innerHTML = `<img alt=""><span></span>`;
      b.querySelector("img").src = f.miniatura;
      b.querySelector("img").alt = f.descripcion;
      b.querySelector("span").textContent = "Foto: " + f.autor;
      b.addEventListener("click", () => elegirUnsplash(f.id));
      caja.appendChild(b);
    }
  } catch (e) {
    caja.textContent = e.message;
  }
}

async function elegirUnsplash(foto) {
  $("imagen").close();
  await ocupado($("guardar"), "Descargando foto…", async () => {
    colocarImagen(await api("POST", "unsplash", { id: estado.articulo.id, foto, uso: estado.usoImagen }));
  });
}

// ---------- Eventos ----------

$("nuevo").addEventListener("click", nuevo);
$("guardar").addEventListener("click", () => ocupado($("guardar"), "Guardando…", async () => { await guardar(); avisar("Guardado como borrador."); }));
$("publicar").addEventListener("click", publicar);
$("previa").addEventListener("click", vistaPrevia);
$("despublicar").addEventListener("click", despublicar);
$("borrar").addEventListener("click", borrar);
$("boton-generar").addEventListener("click", generar);
$("boton-portada").addEventListener("click", () => abrirImagen("portada"));
$("archivo").addEventListener("change", subirArchivo);
$("unsplash-buscar").addEventListener("submit", buscarUnsplash);
$("pedir").addEventListener("click", pedirRevision);
$("aprobar").addEventListener("click", aprobar);
for (const id of ["tema", "autor", "palabras", "titulo", "slug", "entradilla", "alt"]) $(id).addEventListener("input", marcarSucio);
$("titulo").addEventListener("input", () => { if (!$("slug").dataset.manual) $("slug").value = slugify($("titulo").value); });
$("slug").addEventListener("input", () => { $("slug").dataset.manual = "1"; });
quill.on("text-change", (_d, _o, origen) => { if (origen === "user") marcarSucio(); });
window.addEventListener("beforeunload", (e) => { if (estado.sucio) e.preventDefault(); });

cargarLista().catch((e) => { $("vacio").textContent = e.message; });
