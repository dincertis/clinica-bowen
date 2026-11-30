// Comprobaciones del artículo, compartidas por el editor (navegador) y el servidor.
// Sin DOM: expresiones regulares sobre el HTML.

const normalizar = (t) => String(t ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const plano = (html) => String(html ?? "").replace(/<[^>]*>/g, " ");
const MARCA = /\[comprobar\]/gi;

// Huella de lo que revisa la clínica: si cambia algo después de la revisión, esta deja de valer.
export function huella(a) {
  const t = [a.titulo, a.entradilla, a.alt_portada, a.portada?.ruta, a.cuerpo].map((x) => String(x ?? "")).join("\u0001");
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h.toString(16).padStart(8, "0");
}

export const revisado = (a) => Boolean(a.revision?.huella) && a.revision.huella === huella(a);

export function comprobarSeo(a) {
  const clave = normalizar((a.palabras_clave || [])[0]);
  const cuerpo = String(a.cuerpo ?? "");
  const subtitulos = [...cuerpo.matchAll(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/gi)].map((m) => normalizar(plano(m[1])));
  const imagenes = [...cuerpo.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
  const conAlt = (img) => /\balt\s*=\s*"[^"]*\S[^"]*"/i.test(img);
  const largo = (a.entradilla || "").trim().length;
  return [
    { regla: "Palabra clave en el título", ok: Boolean(clave) && normalizar(a.titulo).includes(clave) },
    { regla: "Palabra clave en la entradilla", ok: Boolean(clave) && normalizar(a.entradilla).includes(clave) },
    { regla: "Palabra clave en un subtítulo", ok: Boolean(clave) && subtitulos.some((s) => s.includes(clave)) },
    { regla: "Entradilla entre 120 y 160 caracteres", ok: largo >= 120 && largo <= 160 },
    { regla: "Título de 60 caracteres como máximo", ok: (a.titulo || "").trim().length > 0 && a.titulo.trim().length <= 60 },
    { regla: "Todas las imágenes con texto alternativo", ok: imagenes.every(conAlt) && (!a.portada || Boolean((a.alt_portada || "").trim())) },
    { regla: "Al menos un subtítulo", ok: subtitulos.length > 0 }
  ];
}

export function marcasPendientes(a) {
  const encontradas = [];
  for (const campo of ["titulo", "entradilla", "alt_portada", "cuerpo"]) {
    const texto = plano(a[campo]);
    for (const m of texto.matchAll(MARCA)) encontradas.push(texto.slice(Math.max(0, m.index - 50), m.index + m[0].length).trim());
  }
  return encontradas;
}

// Lo que impide publicar. La revisión se comprueba aparte (revisado) porque la hace otra persona.
export function erroresPublicacion(a) {
  const errores = [];
  if (!(a.titulo || "").trim()) errores.push("Falta el título");
  if (!(a.entradilla || "").trim()) errores.push("Falta la entradilla");
  if (!plano(a.cuerpo).trim()) errores.push("Falta el texto");
  if (!(a.slug || "").trim()) errores.push("Falta la dirección (slug)");
  if (!a.portada?.ruta) errores.push("Falta la foto de portada");
  const marcas = marcasPendientes(a).length;
  if (marcas) errores.push(`Quedan ${marcas} marcas [comprobar] por revisar`);
  if (!revisado(a)) errores.push("Falta la revisión de la clínica (o el texto ha cambiado después de revisarlo)");
  return errores;
}
