// Todas las rutas /api/* pasan por aquí: sesión de Access y errores en JSON.
import { verificarAcceso } from "../../servidor/acceso.js";
import { respuestaError } from "../../servidor/respuestas.js";

export async function onRequest(context) {
  try {
    context.data.correo = await verificarAcceso(context.request, context.env);
    return await context.next();
  } catch (e) {
    return respuestaError(e);
  }
}
