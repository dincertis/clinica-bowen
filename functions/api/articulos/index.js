import { crearGithub } from "../../../servidor/github.js";
import { listarArticulos } from "../../../servidor/api.js";
import { json } from "../../../servidor/respuestas.js";

export const onRequestGet = async ({ env }) => json(await listarArticulos(crearGithub(env)));
