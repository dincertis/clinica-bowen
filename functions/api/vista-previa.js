import { crearGithub } from "../../servidor/github.js";
import { vistaPrevia } from "../../servidor/api.js";
import { respuestaHtml } from "../../servidor/respuestas.js";

export const onRequestPost = async ({ env, request }) => {
  const { articulo } = await request.json();
  return respuestaHtml(await vistaPrevia(crearGithub(env), articulo));
};
