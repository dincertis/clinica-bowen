import { crearGithub } from "../../servidor/github.js";
import { subirImagen } from "../../servidor/imagenes.js";
import { json } from "../../servidor/respuestas.js";

export const onRequestPost = async ({ env, request }) => json(await subirImagen(crearGithub(env), await request.json()));
