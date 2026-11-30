// Errores con código HTTP y respuestas JSON para las Functions.
// Los fallos de servicios externos (GitHub, Claude, Unsplash) van con 424, no con 502:
// Cloudflare sustituye las respuestas 502 por su propia página y se pierde el motivo.

export class ErrorHttp extends Error {
  constructor(estado, mensaje, extra = {}) {
    super(mensaje);
    this.estado = estado;
    this.extra = extra;
  }
}

export class ErrorConflicto extends ErrorHttp {
  constructor() {
    super(409, "Otra persona ha guardado este artículo. Recarga para ver sus cambios.");
  }
}

export function json(datos, estado = 200) {
  return new Response(JSON.stringify(datos), { status: estado, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}

export function respuestaError(e) {
  if (e instanceof ErrorHttp) return json({ error: e.message, ...e.extra }, e.estado);
  console.error(e);
  return json({ error: "Ha fallado algo en el servidor: " + e.message }, 500);
}

export function respuestaHtml(html) {
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}
