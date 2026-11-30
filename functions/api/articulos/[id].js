import { crearGithub } from "../../../servidor/github.js";
import { leerArticulo, guardarArticulo, borrarArticulo, comprobarId } from "../../../servidor/api.js";
import { json } from "../../../servidor/respuestas.js";

export const onRequestGet = async ({ env, params }) => json(await leerArticulo(crearGithub(env), params.id));

export const onRequestPut = async ({ env, params, request }) => {
  const cuerpo = await request.json();
  comprobarId(params.id);
  if (cuerpo.articulo?.id !== params.id) return json({ error: "El identificador no coincide." }, 400);
  return json(await guardarArticulo(crearGithub(env), cuerpo, new Date().toISOString()));
};

export const onRequestDelete = async ({ env, params }) => json(await borrarArticulo(crearGithub(env), params.id));
