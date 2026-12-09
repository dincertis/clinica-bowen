# Fotos del Hero de la portada

El Hero alterna sus fotos con un fundido cada 7 s. Están en `web/index.html`, dentro de `<div class="hslides">`, una línea por foto:

```html
<img data-src="img/nueva-foto.webp" alt="" data-velo style="--pos:50% center;--pos-m:50% center">
```

- `--pos` / `--pos-m`: qué parte de la foto se ve en escritorio / móvil al recortarla.
- `data-velo` (opcional): aclara la zona del texto mientras se ve esa foto; úsalo en fotos oscuras o con mucho detalle a la izquierda.
- La primera foto (`img/hero.jpg`) es la que carga con prioridad; no lleva `data-src`.
- Formato recomendado: WebP de unos 1500–2400 px de ancho y menos de 250 KB.
