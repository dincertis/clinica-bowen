// Comprueba el JWT que Cloudflare Access añade a cada petición protegida.
// Se verifica aquí además de en Access por si la regla se desactiva por error.
import { ErrorHttp } from "./respuestas.js";

const b64url = (texto) => Uint8Array.from(atob(texto.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const leerJson = (texto) => JSON.parse(new TextDecoder().decode(b64url(texto)));

// Las claves de Access cambian poco: se guardan una hora y se vuelven a pedir si llega una desconocida.
let guardadas = { url: "", keys: [], hasta: 0 };
async function claveDe(url, kid, fetchFn) {
  let jwk = guardadas.url === url && Date.now() < guardadas.hasta && guardadas.keys.find((k) => k.kid === kid);
  if (jwk) return jwk;
  const { keys } = await (await fetchFn(url)).json();
  guardadas = { url, keys, hasta: Date.now() + 3600000 };
  return keys.find((k) => k.kid === kid);
}

export async function verificarAcceso(request, env, fetchFn = globalThis.fetch) {
  const permitidos = String(env.CORREOS_PERMITIDOS || "").split(",").map((c) => c.trim().toLowerCase()).filter(Boolean);
  const host = new URL(request.url).hostname;
  if (env.ENTORNO === "local" && (host === "localhost" || host === "127.0.0.1")) return permitidos[0];

  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token) throw new ErrorHttp(401, "Hace falta iniciar sesión.");
  try {
    const [c, d, f] = token.split(".");
    const cabecera = leerJson(c);
    const datos = leerJson(d);
    if (cabecera.alg !== "RS256") throw new Error("algoritmo");
    const jwk = await claveDe(`https://${env.ACCESS_EQUIPO}/cdn-cgi/access/certs`, cabecera.kid, fetchFn);
    if (!jwk) throw new Error("clave");
    const clave = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    const valida = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", clave, b64url(f), new TextEncoder().encode(`${c}.${d}`));
    const audiencias = [].concat(datos.aud);
    if (!valida || !audiencias.includes(env.ACCESS_AUD) || datos.exp * 1000 < Date.now() || datos.iss !== `https://${env.ACCESS_EQUIPO}`) throw new Error("token");
    const correo = String(datos.email || "").toLowerCase();
    if (!permitidos.includes(correo)) throw new ErrorHttp(403, "Este correo no tiene acceso al editor.");
    return correo;
  } catch (e) {
    if (e instanceof ErrorHttp) throw e;
    throw new ErrorHttp(401, "La sesión no es válida. Vuelve a entrar.");
  }
}
