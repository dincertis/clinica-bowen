// Datos fijos del blog de la Clínica Dental Martí Bowen. Los temas y autores se amplían aquí.
// DOMINIO: cámbialo al definitivo cuando se decida el alojamiento.
export const DOMINIO = "https://clinicadentalmartibowen.com";
// DOMINIO_PRUEBAS: dirección donde se prueba la web antes del lanzamiento. Mientras INDEXAR = false,
// las tarjetas para compartir (og:url, og:image) apuntan aquí, porque en DOMINIO sigue la web antigua
// y la imagen aún no existe allí. Al lanzar (INDEXAR = true) pasan solas a DOMINIO.
export const DOMINIO_PRUEBAS = "https://nueva.clinicadentalmartibowen.com";

// INDEXAR: interruptor único del bloqueo a buscadores (ver «Día del lanzamiento» en el README).
// false mientras la web está en pruebas (nueva.clinicadentalmartibowen.com): todas las páginas llevan
// meta robots noindex,nofollow, robots.txt bloquea todo y no anuncia el sitemap, y .htaccess envía
// la cabecera X-Robots-Tag. Para lanzar: ponlo a true y ejecuta `node herramientas/indexacion.mjs`.
export const INDEXAR = false;
export const CLINICA = {
  nombre: "Clínica Dental Martí Bowen",
  direccion: "Av. Cardenal Benlloch, 20, bajo izda. · 46021 Valencia",
  telefono: "963 612 545",
  tel: "+34963612545",
  whatsapp: "https://wa.me/34620743417",
  instagram: "https://www.instagram.com/clinicadentalbowen/",
  facebook: "https://www.facebook.com/ClinicaDentalMartiBowen"
};

export const TEMAS = {
  salud: "Salud oral",
  prevencion: "Prevención e higiene",
  implantes: "Implantes",
  periodoncia: "Encías y periodoncia",
  endodoncia: "Endodoncia",
  ortodoncia: "Ortodoncia e Invisalign",
  odontopediatria: "Odontopediatría",
  sedacion: "Sedación",
  clinica: "La clínica"
};

export const AUTORES = {
  eva: { nombre: "Eva Martí Bowen", cargo: "Dirección · Odontología", foto: "/img/EVA.jpg" },
  fernando: { nombre: "Fernando Sánchez García", cargo: "Anestesiología y Reanimación", foto: "/img/fernando-sanchez-garcia.jpg" },
  equipo: { nombre: "Equipo Bowen", cargo: "Clínica Dental Martí Bowen", foto: "" }
};
