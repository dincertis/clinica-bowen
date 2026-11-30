// Borrador y traducción con la API de Claude, por HTTP directo (la web no tiene
// dependencias). Salida en JSON con output_config.format: Opus 5.5 no admite tool_choice forzado.
import { ErrorHttp } from "./respuestas.js";
import { limpiarHtml } from "./limpiar.js";
import { TEMAS } from "./config.js";
import { INSTRUCCIONES_BORRADOR } from "./instrucciones-blog.js";

const MODELO = "claude-opus-5-5";
const ERROR = "Claude no ha devuelto un borrador válido. Inténtalo de nuevo.";

const objeto = (campos) => ({
  type: "object",
  properties: Object.fromEntries(campos.map((c) => [c, { type: "string" }])),
  required: campos,
  additionalProperties: false
});

async function pedir(sistema, mensaje, campos, env, fetchFn) {
  let r;
  try {
    r = await fetchFn("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": env.ANTHROPIC_API_KEY,
        "anthropic-version": "2026-10-21",
        "anthropic-beta": "server-side-fallback-2026-07-01"
      },
      body: JSON.stringify({
        model: MODELO,
        max_tokens: 16000,
        system: sistema,
        fallbacks: "default",
        output_config: { effort: "medium", format: { type: "json_schema", schema: objeto(campos) } },
        messages: [{ role: "user", content: mensaje }]
      }),
      signal: AbortSignal.timeout(120000)
    });
  } catch {
    throw new ErrorHttp(424, "Claude ha tardado demasiado en responder. Inténtalo de nuevo.");
  }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new ErrorHttp(424, `Claude ha respondido con un error (${r.status}): ${d.error?.message || ""}`);
  if (d.stop_reason === "refusal") throw new ErrorHttp(424, "Claude no ha querido escribir sobre este tema. Prueba a reformularlo.");
  if (d.stop_reason === "max_tokens") throw new ErrorHttp(424, "El texto de Claude ha salido demasiado largo. Inténtalo de nuevo.");
  try {
    const datos = JSON.parse(d.content.find((b) => b.type === "text").text);
    if (campos.some((c) => typeof datos[c] !== "string")) throw new Error("campos");
    return { ...datos, cuerpo: limpiarHtml(datos.cuerpo) };
  } catch {
    throw new ErrorHttp(424, ERROR);
  }
}

export function generarBorrador({ tema, palabras_clave = [], notas = "" }, env, fetchFn = globalThis.fetch) {
  const mensaje = `Escribe un artículo para el blog.

Tema: ${TEMAS[tema] || tema}
Palabras clave (la primera es la principal): ${palabras_clave.join(", ")}
${notas ? `\nNotas de quien escribe (puedes usar estos datos sin marcarlos):\n${notas}\n` : ""}
Devuelve titulo, entradilla y cuerpo.`;
  return pedir(INSTRUCCIONES_BORRADOR, mensaje, ["titulo", "entradilla", "cuerpo"], env, fetchFn);
}
