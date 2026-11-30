// POST { id, accion: "pedir" | "aprobar" }
import { crearGithub } from "../../servidor/github.js";
import { pedirRevision, aprobar } from "../../servidor/api.js";
import { json, ErrorHttp } from "../../servidor/respuestas.js";

export const onRequestPost = async ({ env, request, data }) => {
  const { id, accion } = await request.json();
  const repo = crearGithub(env);
  const ahora = new Date().toISOString();
  if (accion === "pedir") return json(await pedirRevision(repo, id, data.correo, ahora));
  if (accion === "aprobar") {
    const revisores = String(env.REVISORES || "").split(",").map((c) => c.trim().toLowerCase()).filter(Boolean);
    return json(await aprobar(repo, id, data.correo, revisores, ahora));
  }
  throw new ErrorHttp(400, "Acción no válida.");
};
