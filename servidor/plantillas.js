// HTML de las páginas del blog. Cabecera y pie siguen los de la web de la clínica,
// con rutas absolutas porque los artículos viven en /blog/<slug>/.
import { DOMINIO, TEMAS, AUTORES, CLINICA } from "./config.js";
import { escapar, minutosLectura } from "./texto.js";
import { metaRobots, dominioPublico } from "./indexacion.js";

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

export const urlArticulo = (a) => `/blog/${a.slug}/`;
export const urlBlog = () => "/blog/";

export function fechaLarga(iso) {
  if (!iso) return "";
  const [a, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${d} de ${MESES[m - 1]} de ${a}`;
}

const TITULO_BLOG = "Blog de la Clínica Dental Martí Bowen";
const DESCRIPCION_BLOG = "Consejos de salud oral, tratamientos y novedades de la Clínica Dental Martí Bowen en Valencia, escritos por el equipo de la clínica.";

// Imagen de la tarjeta al compartir: la portada del artículo o, si no tiene, la tarjeta general de la web.
// og:url y og:image usan dominioPublico(): nueva. mientras INDEXAR = false, el definitivo al lanzar.
const ALT_COMPARTIR = "Bowen Clínica Dental, Valencia: logotipo y gabinete de la clínica con el sillón dental";
function imagenCompartir(imagen) {
  if (imagen) return `<meta property="og:image" content="${dominioPublico()}${escapar(imagen)}">`;
  return [
    `<meta property="og:image" content="${dominioPublico()}/img/compartir.jpg">`,
    `<meta property="og:image:type" content="image/jpeg">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta property="og:image:alt" content="${ALT_COMPARTIR}">`
  ].join("\n  ");
}

function cabeza({ titulo, descripcion, canonica, imagen, tipo, extra = "" }) {
  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <meta name="theme-color" content="#ffffff">${metaRobots() ? `\n  ${metaRobots()}` : ""}
  <title>${escapar(titulo)}</title>
  <meta name="description" content="${escapar(descripcion)}">
  <link rel="canonical" href="${DOMINIO}${canonica}">
  <meta property="og:type" content="${tipo}">
  <meta property="og:locale" content="es_ES">
  <meta property="og:title" content="${escapar(titulo)}">
  <meta property="og:description" content="${escapar(descripcion)}">
  <meta property="og:site_name" content="${escapar(CLINICA.nombre)}">
  <meta property="og:url" content="${dominioPublico()}${canonica}">
  ${imagenCompartir(imagen)}
  <meta name="twitter:card" content="summary_large_image">
  <link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Jost:wght@300;400;500&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/css/blog.css">${extra}
</head>`;
}

const CABECERA = `<header><div class="wrap">
  <a href="/"><img src="/img/slogo_bowen-1.svg" alt="Bowen Clínica Dental"></a>
  <nav>
    <a href="/#avanzados">Tratamientos avanzados</a><a href="/#tratamientos">Servicios</a><a href="/#tecnologia">Tecnología</a><a href="/#equipo">Equipo</a><a href="/#primera-visita">Primera visita</a><a href="/blog/" aria-current="page">Blog</a>
    <a class="btn" href="/#cita">Pedir cita</a>
  </nav>
</div></header>`;

const PIE = `<footer><div class="wrap">
  <div class="row">
    <div><b style="color:#fff">${CLINICA.nombre}</b><br>${CLINICA.direccion}<br>Titular: Martí Bowen, S.L.U.</div>
    <div><a href="/aviso-legal.html">Aviso legal</a> · <a href="/privacidad.html">Privacidad</a> · <a href="/cookies.html">Cookies</a></div>
  </div>
</div></footer>`;

const AVISO = "Este artículo es informativo y no sustituye a una consulta. Cada boca es distinta: si tienes dudas sobre tu caso, pide cita y lo valoramos contigo.";

const crumb = (a) => `<span class="tema">${escapar(TEMAS[a.tema] || "")}</span>`;

export function renderArticulo(a, otros = []) {
  const autor = AUTORES[a.autor] || AUTORES.equipo;
  const minutos = minutosLectura(a.cuerpo);
  const portada = a.portada?.ruta;
  const credito = a.portada?.credito;
  const ld = {
    "@context": "https://schema.org", "@type": "Article", headline: a.titulo, description: a.entradilla,
    datePublished: a.publicado, dateModified: (a.actualizado || a.publicado || "").slice(0, 10),
    image: portada ? [DOMINIO + portada] : undefined,
    author: { "@type": "Person", name: autor.nombre },
    publisher: { "@type": "Organization", name: CLINICA.nombre, logo: { "@type": "ImageObject", url: DOMINIO + "/img/slogo_bowen-1.svg" } },
    mainEntityOfPage: DOMINIO + urlArticulo(a)
  };
  const tarjetas = otros.map((o) => tarjeta(o)).join("");
  return `${cabeza({ titulo: `${a.titulo} · Clínica Dental Bowen`, descripcion: a.entradilla, canonica: urlArticulo(a), imagen: portada, tipo: "article", extra: `\n  <script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>` })}
<body>
${CABECERA}
<main>
  <article class="articulo">
    <div class="wrap estrecho">
      <p class="migas"><a href="/blog/">← Volver al blog</a></p>
      ${crumb(a)}
      <h1>${escapar(a.titulo)}</h1>
      <p class="entradilla">${escapar(a.entradilla)}</p>
      <p class="meta">${escapar(autor.nombre)} · <time datetime="${escapar(a.publicado)}">${fechaLarga(a.publicado)}</time> · ${minutos} min de lectura</p>
    </div>
    ${portada ? `<figure class="portada wrap"><img src="${escapar(portada)}" alt="${escapar(a.alt_portada)}">${credito ? `<figcaption>Foto: <a href="${escapar(credito.url)}" rel="noopener" target="_blank">${escapar(credito.nombre)}</a> / <a href="https://unsplash.com/?utm_source=clinica_bowen&amp;utm_medium=referral" rel="noopener" target="_blank">Unsplash</a></figcaption>` : ""}</figure>` : ""}
    <div class="wrap estrecho texto">
      ${a.cuerpo}
      <p class="aviso">${AVISO}</p>
      <div class="autor">${autor.foto ? `<img src="${escapar(autor.foto)}" alt="" loading="lazy">` : ""}<div><b>${escapar(autor.nombre)}</b><span>${escapar(autor.cargo)}</span>${a.revision ? `<small>Contenido revisado por la clínica el ${fechaLarga(a.revision.fecha)}.</small>` : ""}</div></div>
    </div>
  </article>
  <section class="cta-blog"><div class="wrap estrecho"><h2>¿Quieres que valoremos tu caso?</h2><p>Pide tu primera visita y te explicamos las opciones con calma.</p><p><a class="btn" href="/#cita">Pedir cita</a> <a class="btn ghost" href="tel:${CLINICA.tel}">Llamar ${CLINICA.telefono}</a></p></div></section>
  ${tarjetas ? `<section class="mas"><div class="wrap"><h2>Sigue leyendo</h2><div class="rejilla">${tarjetas}</div></div></section>` : ""}
</main>
${PIE}
</body>
</html>
`;
}

function tarjeta(a) {
  const fecha = fechaLarga(a.publicado);
  return `<a class="tarjeta" href="${urlArticulo(a)}" data-slug="${escapar(a.slug)}" data-tema="${escapar(a.tema)}">
    ${a.portada?.ruta ? `<img src="${escapar(a.portada.ruta)}" alt="${escapar(a.alt_portada)}" loading="lazy">` : `<div class="sin-foto"></div>`}
    <div class="tarjeta__texto"><span class="tema">${escapar(TEMAS[a.tema] || "")}</span><h3>${escapar(a.titulo)}</h3><p>${escapar(a.entradilla)}</p><small>${fecha} · ${minutosLectura(a.cuerpo)} min</small></div>
  </a>`;
}

export function renderListado(publicados) {
  const temas = [...new Set(publicados.map((a) => a.tema))].filter((t) => TEMAS[t]);
  return `${cabeza({ titulo: TITULO_BLOG, descripcion: DESCRIPCION_BLOG, canonica: urlBlog(), tipo: "website" })}
<body>
${CABECERA}
<main class="blog">
  <div class="wrap">
    <p class="eyebrow">Blog</p>
    <h1>Cuidar tu sonrisa, explicado con calma.</h1>
    <p class="lead">${escapar(DESCRIPCION_BLOG)}</p>
    <div class="herramientas">
      <input id="blog-buscar" type="search" placeholder="Buscar en el blog…" aria-label="Buscar">
      <select id="blog-orden" aria-label="Ordenar"><option value="recientes">Más recientes</option><option value="relevantes">Más relevantes</option></select>
    </div>
    <div class="blog__fichas" role="group" aria-label="Temas">
      <button type="button" class="ficha" data-tema="" aria-pressed="true">Todos</button>
      ${temas.map((t) => `<button type="button" class="ficha" data-tema="${t}" aria-pressed="false">${escapar(TEMAS[t])}</button>`).join("")}
    </div>
    <div class="rejilla" id="blog-rejilla">${publicados.map(tarjeta).join("") || ""}</div>
    <p class="blog__sin" ${publicados.length ? "hidden" : ""}>${publicados.length ? "No hay artículos que coincidan." : "Aún no hay artículos."}</p>
  </div>
</main>
${PIE}
<script type="module" src="/js/blog.js"></script>
</body>
</html>
`;
}
