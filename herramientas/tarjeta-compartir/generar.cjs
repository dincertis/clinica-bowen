// Genera web/img/compartir.jpg (1200x630), la imagen de la vista previa al compartir la web en WhatsApp o Facebook.
// Diseño en tarjeta.html (logo, foto del Hero y textos). Uso: node herramientas/tarjeta-compartir/generar.cjs
// Necesita Playwright (Chromium) e ImageMagick (`convert`). Mantén el JPG por debajo de 300 KB: WhatsApp no muestra imágenes pesadas.
const { chromium } = require("playwright");
const { execFileSync } = require("node:child_process");
const { join } = require("node:path");
const { statSync } = require("node:fs");
(async () => {
  const png = join(__dirname, "compartir.png");
  const jpg = join(__dirname, "..", "..", "web", "img", "compartir.jpg");
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await p.goto("file://" + join(__dirname, "tarjeta.html"));
  await p.waitForLoadState("networkidle");
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: png, clip: { x: 0, y: 0, width: 1200, height: 630 } });
  await b.close();
  execFileSync("convert", [png, "-strip", "-interlace", "JPEG", "-sampling-factor", "4:2:0", "-quality", "84", jpg]);
  execFileSync("rm", [png]);
  console.log(`web/img/compartir.jpg: ${Math.round(statSync(jpg).size / 1024)} KB`);
})();
