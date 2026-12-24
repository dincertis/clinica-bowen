#!/usr/bin/env python3
"""Prepara la foto de equipo interactiva de la portada.

    pip install onnxruntime opencv-python-headless pillow numpy
    python3 herramientas/equipo/recortar.py ruta/a/la-foto.png

A partir de la foto y de equipo.json (cajas y puntos de cada persona):
  1. recorta la silueta de cada persona (modelos SAM y BiRefNet, se descargan una vez);
  2. guarda en web/img/equipo/ la foto y un recorte por persona;
  3. reescribe en web/index.html el bloque entre <!-- equipo:escena --> y <!-- /equipo:escena -->.
Deja además una imagen de comprobación (--revision) con cada silueta en un color.
Los nombres, titulaciones y retratos NO salen de aquí: están en las fichas de index.html.
"""
import argparse, json, pathlib, re, urllib.request
import cv2, numpy as np, onnxruntime as ort
from PIL import Image

AQUI = pathlib.Path(__file__).resolve().parent
RAIZ = AQUI.parent.parent
MODELOS = "https://github.com/danielgatis/rembg/releases/download/v0.0.0/"
ANCHO, ANCHO_MOVIL = 2600, 1400

ap = argparse.ArgumentParser()
ap.add_argument("foto")
ap.add_argument("--modelos", default=str(pathlib.Path.home() / ".cache/equipo-bowen"))
ap.add_argument("--revision", default="revision-equipo.jpg")
a = ap.parse_args()


def modelo(nombre):
    f = pathlib.Path(a.modelos) / nombre
    if not f.exists():
        f.parent.mkdir(parents=True, exist_ok=True)
        print("Descargando", nombre)
        tmp = f.with_suffix(".parte")
        urllib.request.urlretrieve(MODELOS + nombre, tmp)
        tmp.rename(f)
    op = ort.SessionOptions()
    op.enable_cpu_mem_arena = False  # si no, BiRefNet pasa de 15 GB de memoria
    op.enable_mem_pattern = False
    return ort.InferenceSession(str(f), op, providers=["CPUExecutionProvider"])


cfg = json.loads((AQUI / "equipo.json").read_text("utf8"))
im = np.array(Image.open(a.foto).convert("RGB"))
H, W = im.shape[:2]
k = W / 1600
gente = cfg["personas"]

# 1a. Silueta de cada persona con SAM
enc, dec = modelo("sam_vit_b_01ec64.encoder.onnx"), modelo("sam_vit_b_01ec64.decoder.onnx")
logits = {}
for n, p in gente.items():
    bx0, by0, bx1, by1 = p["caja"]
    x0, y0 = int(max(0, bx0 - 50) * k), int(max(0, by0 - 40) * k)
    x1, y1 = int(min(1600, bx1 + 50) * k), min(H, int((by1 + 60) * k))
    rec = im[y0:y1, x0:x1]
    h, w = rec.shape[:2]
    s = min(1024 / w, 684 / h)
    r = cv2.resize(rec, (int(w * s), int(h * s)), interpolation=cv2.INTER_AREA)
    lienzo = np.zeros((684, 1024, 3), np.float32)
    lienzo[: r.shape[0], : r.shape[1]] = r
    emb = enc.run(None, {"input_image": lienzo})[0]
    loc = lambda q: [(q[0] * k - x0) * s, (q[1] * k - y0) * s]
    pts = [loc(q) for q in p["si"] + p["no"] + [p["caja"][:2], p["caja"][2:]]]
    lab = [1] * len(p["si"]) + [0] * len(p["no"]) + [2, 3]
    previa, hay = np.zeros((1, 1, 256, 256), np.float32), 0
    for _ in range(3):
        m, iou, baja = dec.run(None, {
            "image_embeddings": emb, "point_coords": np.array([pts], np.float32),
            "point_labels": np.array([lab], np.float32), "mask_input": previa,
            "has_mask_input": np.array([hay], np.float32), "orig_im_size": np.array([684, 1024], np.float32)})
        i = iou[0].argmax()
        previa, hay = baja[:, i:i + 1], 1
    todo = np.full((H, W), -20, np.float32)
    todo[y0:y1, x0:x1] = cv2.resize(m[0, i][: r.shape[0], : r.shape[1]], (w, h), interpolation=cv2.INTER_CUBIC)
    logits[n] = todo
    print(f"{n}: confianza {iou[0][i]:.2f}")
del enc, dec

# 1b. Borde fino (pelo) del grupo entero con BiRefNet, en dos mitades solapadas
bir = modelo("BiRefNet-portrait-epoch_150.onnx")
grupo = np.zeros((H, W), np.float32)
g0, g1 = [int(v * k) for v in cfg["encuadre"]]
medio, solape, margen = (g0 + g1) // 2, int(100 * k), int(70 * k)
for x0, x1 in [(max(0, g0 - margen), medio + solape), (medio - solape, min(W, g1 + margen))]:
    x = cv2.resize(im[:, x0:x1], (1024, 1024), interpolation=cv2.INTER_AREA) / 255.0
    x = ((x - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]).astype(np.float32).transpose(2, 0, 1)[None]
    o = 1 / (1 + np.exp(-bir.run(None, {bir.get_inputs()[0].name: x})[0][0, 0]))
    grupo[:, x0:x1] = np.maximum(grupo[:, x0:x1], cv2.resize(o, (x1 - x0, H), interpolation=cv2.INTER_CUBIC))
grupo = grupo.clip(0, 1)

# 1c. Cada píxel, de una sola persona; el borde exterior lo pone BiRefNet
orden = list(gente)
pila = np.stack([logits[n] for n in orden])
dueno = pila.argmax(0)
disco = lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1,) * 2)
alfa = {}
for i, n in enumerate(orden):
    nucleo = ((dueno == i) & (pila[i] > 0)).astype(np.uint8)
    num, et, st, _ = cv2.connectedComponentsWithStats(nucleo)
    for c in range(1, num):  # motas sueltas
        if st[c, 4] < 0.004 * nucleo.sum():
            nucleo[et == c] = 0
    otros = ((dueno != i) & (pila.max(0) > 0)).astype(np.uint8)
    cerca = cv2.dilate(nucleo, disco(int(7 * k))) & (1 - otros)
    dentro = cv2.erode(nucleo, disco(max(1, int(1.2 * k))))
    m = np.maximum(grupo * cerca, dentro).astype(np.float32)
    alfa[n] = cv2.GaussianBlur(m, (0, 0), 0.45 * k)

# 2. Imágenes
sal = RAIZ / "web/img/equipo"
sal.mkdir(parents=True, exist_ok=True)
alto = round(H * ANCHO / W)
foto = Image.fromarray(im)
foto.resize((ANCHO, alto), Image.LANCZOS).save(sal / "equipo.webp", quality=82, method=6)
foto.resize((ANCHO_MOVIL, round(H * ANCHO_MOVIL / W)), Image.LANCZOS).save(sal / "equipo-1400.webp", quality=80, method=6)
base = np.array(foto.resize((ANCHO, alto), Image.LANCZOS))
imgs, zonas = [], []
for n in orden:
    m = cv2.resize(alfa[n], (ANCHO, alto), interpolation=cv2.INTER_AREA)
    ys, xs = np.where(m > 0.02)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    rgba = np.dstack([base, (m * 255).round().astype(np.uint8)])[y0:y1, x0:x1]
    Image.fromarray(rgba).save(sal / f"{n}-silueta.webp", quality=82, method=6)
    pct = lambda v, t: f"{100 * v / t:.3f}%"
    imgs.append(f'        <img class="eq-sil" data-p="{n}" data-src="img/equipo/{n}-silueta.webp" alt="" '
                f'style="left:{pct(x0, ANCHO)};top:{pct(y0, alto)};width:{pct(x1 - x0, ANCHO)};height:{pct(y1 - y0, alto)}">')
    cont, _ = cv2.findContours((m > 0.5).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    d = "".join("M" + "L".join(f"{x} {y}" for x, y in cv2.approxPolyDP(c, 3, True)[:, 0]) + "z"
                for c in cont if cv2.contourArea(c) > 400)
    px, py = gente[n]["panel"]
    zonas.append(f'          <path class="eq-z" data-p="{n}" data-x="{px / 16:.2f}" data-y="{100 * py * k / H:.2f}" d="{d}"/>')

# 3. Bloque de la portada
e0, e1 = cfg["encuadre"]
bloque = f"""<!-- equipo:escena --><!-- generado por herramientas/equipo/recortar.py: no editar a mano -->
    <div class="eq-foto" style="--prop:{W / H:.4f};--gente:{(e1 - e0 + 40) * k / H:.4f};--centro:{(e0 + e1) / 3200:.4f}">
      <div class="eq-escena">
        <img class="eq-base" src="img/equipo/equipo.webp" srcset="img/equipo/equipo-1400.webp {ANCHO_MOVIL}w, img/equipo/equipo.webp {ANCHO}w" sizes="(max-width:820px) 160vw, 130vw" width="{ANCHO}" height="{alto}" alt="El equipo de la Clínica Dental Martí Bowen" loading="lazy" decoding="async">
        <div class="eq-velo"></div>
{chr(10).join(imgs)}
        <svg class="eq-zonas" viewBox="0 0 {ANCHO} {alto}" preserveAspectRatio="none" role="group" aria-label="Personas del equipo">
{chr(10).join(zonas)}
        </svg>
      </div>
      <div class="eq-panel" aria-hidden="true"><b></b><span class="r"></span><span class="c"></span><span class="v">Ver su ficha</span></div>
    </div>
    <!-- /equipo:escena -->"""
pag = RAIZ / "web/index.html"
t = pag.read_text("utf8")
nuevo, veces = re.subn(r"<!-- equipo:escena -->.*?<!-- /equipo:escena -->", lambda _: bloque, t, flags=re.S)
if veces != 1:
    raise SystemExit("No encuentro el bloque equipo:escena en web/index.html")
pag.write_text(nuevo, "utf8")

col = [(255, 0, 0), (0, 200, 0), (255, 220, 0), (255, 0, 255), (0, 220, 255), (255, 140, 0), (120, 80, 255)]
rev = im.astype(np.float32)
for i, n in enumerate(orden):
    m = alfa[n][..., None] * 0.5
    rev = rev * (1 - m) + np.array(col[i % 7], np.float32) * m
Image.fromarray(rev.astype(np.uint8)).resize((1800, round(H * 1800 / W))).save(a.revision, quality=88)
print("Listo. Revisa las siluetas en", a.revision)
