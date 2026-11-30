import { crearGithub } from "../../servidor/github.js";
import { publicar } from "../../servidor/api.js";
import { json } from "../../servidor/respuestas.js";

export const onRequestPost = async ({ env, request }) => {
  const { id } = await request.json();
  return json(await publicar(crearGithub(env), id, new Date().toISOString()));
};
