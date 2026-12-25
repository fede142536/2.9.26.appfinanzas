# Librerías de terceros

La app no baja nada de internet para funcionar: estas librerías viven acá, en una versión fija. Antes se bajaban de un CDN sin verificar
(una versión flotante de Chart.js y SheetJS 0.18.5, que tiene fallas conocidas al abrir archivos manipulados).

| Archivo | Qué es | Versión | Licencia | SHA-256 |
|---|---|---|---|---|
| `chart.umd.js` | Chart.js (los gráficos) | 4.4.7 | MIT (`LICENSE-chartjs.md`) | `2812cb8825fdc57469eb2f7bb055e9429244e599920511ee477e828499b632cb` |
| `xlsx.full.min.js` | SheetJS (leer y escribir Excel) | 0.20.3 | Apache-2.0 (`LICENSE-sheetjs.txt`) | `cc015130aa8521e7f088f88898eba949ccdcbfb38df0bd129b44b7273c3a6f41` |
| `pdf.min.js` | PDF.js (leer el resumen del banco en PDF) | 4.10.38 | Apache-2.0 (`LICENSE-pdfjs.txt`) | `44ec6f011027ee77791386b66c14876a5fc29e20bf0433c07c6726fff7212b72` |
| `pdf.worker.min.js` | PDF.js, la parte que corre aparte | 4.10.38 | Apache-2.0 (`LICENSE-pdfjs.txt`) | `bd88805178a26c729db8c0107a5b630cb900ec070f4d8c7529a3e45530afd41d` |

## De dónde salieron

- **Chart.js 4.4.7**: `npm pack chart.js@4.4.7`, archivo `dist/chart.umd.js` del paquete oficial (npm verifica la integridad con el registro).
- **SheetJS 0.20.3**: SheetJS ya no publica sus versiones nuevas en npm (el paquete `xlsx` quedó en 0.18.5) sino en `cdn.sheetjs.com`. Este archivo salió de dos
  republicaciones independientes de la versión 0.20.3 en npm (`@e965/xlsx` y `xlsx-republish`, de dos autores distintos): `dist/xlsx.full.min.js` es
  **idéntico byte a byte** en las dos. No tiene `eval` ni pedidos de red (solo nombres de espacios de nombres XML).
  Si querés partir de la fuente oficial, bajá `https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js`, compará el SHA-256 y reemplazalo.
- **PDF.js 4.10.38**: `npm pack pdfjs-dist@4.10.38`, archivos `legacy/build/pdf.min.mjs` y `pdf.worker.min.mjs` (la variante para navegadores más viejos), sin cambios
  salvo el nombre: `.js` en vez de `.mjs`, para que cualquier servidor los entregue como JavaScript. Son módulos: no van en un `<script>`. No están en la lista del
  service worker a propósito (1,8 MB): `comparar-resumen.js` los carga la primera vez que elegís un PDF y quedan en el caché de esa versión.

## Para actualizar

1. Bajá la versión nueva, reemplazá el archivo y actualizá la versión y el SHA-256 de esta tabla.
2. Subí la versión de la app (`node scripts/subir-version.js`) para que los celulares tomen el archivo nuevo.
