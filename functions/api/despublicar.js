import { crearGithub } from "../../servidor/github.js";
import { despublicar } from "../../servidor/api.js";
import { json } from "../../servidor/respuestas.js";

export const onRequestPost = async ({ env, request }) => {
  const { id } = await request.json();
  return json(await despublicar(crearGithub(env), id, new Date().toISOString()));
};
