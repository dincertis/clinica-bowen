import { generarBorrador } from "../../servidor/claude.js";
import { json } from "../../servidor/respuestas.js";

export const onRequestPost = async ({ env, request }) => json(await generarBorrador(await request.json(), env));
