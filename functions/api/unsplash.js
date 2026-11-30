import { crearGithub } from "../../servidor/github.js";
import { buscarFotos } from "../../servidor/unsplash.js";
import { elegirUnsplash } from "../../servidor/imagenes.js";
import { json, ErrorHttp } from "../../servidor/respuestas.js";

export const onRequestGet = async ({ env, request }) => {
  const q = new URL(request.url).searchParams.get("q")?.trim();
  if (!q) throw new ErrorHttp(400, "Escribe qué buscar.");
  return json(await buscarFotos(q, env));
};

export const onRequestPost = async ({ env, request }) => json(await elegirUnsplash(crearGithub(env), await request.json(), env));
