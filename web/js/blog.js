// Buscador, orden y filtro del listado del blog. Las tarjetas ya vienen en el HTML;
// aquí solo se ocultan y se reordenan con los datos de indice.json.

const PESOS = { titulo: 5, palabras_clave: 3, entradilla: 2, texto: 1 };

export function normalizar(texto) {
  return String(texto ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export function puntuar(item, palabras) {
  let total = 0;
  for (const palabra of palabras) {
    let encontrada = false;
    for (const [campo, peso] of Object.entries(PESOS)) {
      const valor = campo === "palabras_clave" ? (item.palabras_clave || []).join(" ") : item[campo];
      if (normalizar(valor).includes(palabra)) { total += peso; encontrada = true; }
    }
    if (!encontrada) return 0;
  }
  return total;
}

export function filtrarYOrdenar(items, { consulta, tema, orden }) {
  const palabras = normalizar(consulta).split(/\s+/).filter(Boolean);
  const porFecha = (a, b) => (b.item.fecha || "").localeCompare(a.item.fecha || "");
  return items
    .filter((item) => !tema || item.tema === tema)
    .map((item) => ({ item, puntos: palabras.length ? puntuar(item, palabras) : 1 }))
    .filter((r) => r.puntos > 0)
    .sort((a, b) => (orden === "relevantes" && palabras.length ? b.puntos - a.puntos : 0) || porFecha(a, b))
    .map((r) => r.item);
}

async function iniciar() {
  const rejilla = document.getElementById("blog-rejilla");
  const buscar = document.getElementById("blog-buscar");
  const orden = document.getElementById("blog-orden");
  const sin = document.querySelector(".blog__sin");
  const fichas = [...document.querySelectorAll(".blog__fichas .ficha")];
  if (!rejilla || !buscar) return;

  const tarjetas = new Map([...rejilla.querySelectorAll(".tarjeta")].map((t) => [t.dataset.slug, t]));
  let items = [];
  try {
    items = await (await fetch("indice.json")).json();
  } catch {
    return; // Sin índice el listado se queda como viene, ordenado por fecha.
  }
  let tema = null;

  function pintar() {
    const resultado = filtrarYOrdenar(items, { consulta: buscar.value, tema, orden: orden.value });
    tarjetas.forEach((t) => { t.hidden = true; });
    for (const item of resultado) {
      const t = tarjetas.get(item.slug);
      if (t) { t.hidden = false; rejilla.appendChild(t); }
    }
    sin.hidden = resultado.length > 0 || items.length === 0;
  }

  buscar.addEventListener("input", pintar);
  orden.addEventListener("change", pintar);
  fichas.forEach((f) => f.addEventListener("click", () => {
    tema = f.dataset.tema || null;
    fichas.forEach((o) => o.setAttribute("aria-pressed", String(o === f)));
    pintar();
  }));
}

if (typeof document !== "undefined") iniciar();
