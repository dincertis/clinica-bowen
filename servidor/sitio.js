// Convierte los artículos publicados en los archivos estáticos del blog.
// Lo usan la función de publicar y herramientas/generar_blog.mjs.
import { DOMINIO, TEMAS } from "./config.js";
import { textoPlano, minutosLectura } from "./texto.js";
import { limpiarHtml } from "./limpiar.js";
import { renderArticulo, renderListado, urlArticulo, urlBlog } from "./plantillas.js";

const PAGINAS_FIJAS = ["/", "/eva-marti-bowen.html", "/aviso-legal.html", "/privacidad.html", "/cookies.html"];

const masReciente = (a, b) => (b.publicado || "").localeCompare(a.publicado || "") || b.id.localeCompare(a.id);

export function relacionados(articulo, publicados) {
  const otros = publicados.filter((a) => a.id !== articulo.id).sort(masReciente);
  return [...otros.filter((a) => a.tema === articulo.tema), ...otros.filter((a) => a.tema !== articulo.tema)].slice(0, 3);
}

function indice(publicados) {
  return publicados.map((a) => ({
    slug: a.slug, titulo: a.titulo, entradilla: a.entradilla, tema: a.tema, tema_nombre: TEMAS[a.tema] ?? "",
    fecha: a.publicado, minutos: minutosLectura(a.cuerpo), imagen: a.portada?.ruta, alt: a.alt_portada,
    palabras_clave: a.palabras_clave || [], texto: textoPlano(a.cuerpo)
  }));
}

function sitemap(publicados) {
  const url = (ruta, fecha) => `  <url><loc>${DOMINIO}${ruta}</loc>${fecha ? `<lastmod>${fecha}</lastmod>` : ""}</url>`;
  const filas = [...PAGINAS_FIJAS, urlBlog()].map((r) => url(r));
  for (const a of publicados) filas.push(url(urlArticulo(a), (a.actualizado || a.publicado).slice(0, 10)));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${filas.join("\n")}\n</urlset>\n`;
}

// Los slugs antiguos del propio blog y las direcciones que tenía el WordPress (ruta_antigua) llevan a la nueva.
function redirecciones(publicados) {
  const lineas = ["# Generado por servidor/sitio.js: direcciones antiguas del blog."];
  for (const a of publicados) {
    for (const viejo of a.slugs_anteriores || []) if (viejo !== a.slug) lineas.push(`/blog/${viejo}/ ${urlArticulo(a)} 301`);
    if (a.ruta_antigua && a.ruta_antigua !== urlArticulo(a)) lineas.push(`${a.ruta_antigua} ${urlArticulo(a)} 301`);
  }
  return lineas.join("\n") + "\n";
}

export function generarSitio(articulos) {
  const publicados = articulos
    .filter((a) => a.estado === "publicado")
    .map((a) => ({ ...a, cuerpo: limpiarHtml(a.cuerpo) }))
    .sort(masReciente);
  const archivos = publicados.map((a) => ({ ruta: `web/blog/${a.slug}/index.html`, contenido: renderArticulo(a, relacionados(a, publicados)) }));
  archivos.push({ ruta: "web/blog/index.html", contenido: renderListado(publicados) });
  archivos.push({ ruta: "web/blog/indice.json", contenido: JSON.stringify(indice(publicados)) + "\n" });
  archivos.push({ ruta: "web/sitemap.xml", contenido: sitemap(publicados) });
  archivos.push({ ruta: "web/robots.txt", contenido: `User-agent: *\nAllow: /\nDisallow: /admin/\n\nSitemap: ${DOMINIO}/sitemap.xml\n` });
  archivos.push({ ruta: "web/_redirects", contenido: redirecciones(publicados) });
  return archivos;
}
