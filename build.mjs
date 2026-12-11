/* يبني نسخة واحدة مستقلة (ملف HTML واحد) تعمل بالنقر المزدوج بلا خادم ولا إنترنت.
   التشغيل: node build.mjs  →  waraqa-offline.html */
import fs from 'fs';

const read = (f) => fs.readFileSync(f, 'utf8');
const b64 = (f) => fs.readFileSync(f).toString('base64');

/* ثمانية أوجه خطوط: ستة للواجهة (عربي + لاتيني لكل وزن) واثنان لورقة الامتحان */
const fonts = {
  'sans-r': b64('fonts/sans-r.woff2'),
  'sans-r-lat': b64('fonts/sans-r-lat.woff2'),
  'sans-m': b64('fonts/sans-m.woff2'),
  'sans-m-lat': b64('fonts/sans-m-lat.woff2'),
  'sans-b': b64('fonts/sans-b.woff2'),
  'sans-b-lat': b64('fonts/sans-b-lat.woff2'),
  'naskh-r': b64('fonts/naskh-r.woff2'),
  'naskh-b': b64('fonts/naskh-b.woff2')
};
const AR_RANGE = 'U+0600-06FF,U+0750-077F,U+0870-0891,U+0897-08E1,U+08E3-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FEFF';
const LAT_RANGE = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
const dataUrl = (file) => `url(data:font/woff2;base64,${fonts[file]}) format('woff2')`;
const face = (family, file, weight, range) =>
  `@font-face{font-family:'${family}';src:${dataUrl(file)};font-weight:${weight};font-display:swap;unicode-range:${range}}`;
const paperFace = (file, weight) =>
  `@font-face{font-family:'Waraqa Naskh';src:${dataUrl(file)};font-weight:${weight};font-display:block}`;
const FONTS_CSS = [
  face('Waraqa Sans', 'sans-r', 400, AR_RANGE), face('Waraqa Sans', 'sans-r-lat', 400, LAT_RANGE),
  face('Waraqa Sans', 'sans-m', 500, AR_RANGE), face('Waraqa Sans', 'sans-m-lat', 500, LAT_RANGE),
  face('Waraqa Sans', 'sans-b', 700, AR_RANGE), face('Waraqa Sans', 'sans-b-lat', 700, LAT_RANGE),
  paperFace('naskh-r', 400), paperFace('naskh-b', 700)
].join('\n');

// CSS: استبدل روابط الخطوط بـ data URIs
let css = read('styles.css').replace(/@font-face\{[^}]*\}/g, '');
css = FONTS_CSS + '\n' + css;

// JS: احذف import/export واجمع الملفات
function moduleWrap(src, name) {
  const names = [...src.matchAll(/^export\s+(?:async\s+)?(?:function|const|let|var|class)\s+([A-Za-z0-9_$]+)/gm)].map(m => m[1]);
  const body = src.replace(/^\s*import[^;]+;\s*$/gm, '').replace(/^export\s+/gm, '');
  return `var ${name} = (function(){\n${body}\nreturn { ${names.join(', ')} };\n})();\n` +
    names.map(n => `var ${n} = ${name}.${n};`).join('\n');
}
const js = [
  moduleWrap(read('engine.js'), '__engine'),
  moduleWrap(read('paper.js'), '__paper'),
  moduleWrap(read('pdftext.mjs'), '__pdftext'),
  moduleWrap(read('app.js'), '__app')
].join('\n;\n')
  .replace("paperStyles('fonts/')", "paperStyles('')")
  .replace(/const styleTag = document\.createElement\('style'\);/,
           "const styleTag = document.createElement('style'); styleTag.textContent = " + JSON.stringify(FONTS_CSS) + ";")
  .replace(/const pdfjs = await import\('\.\/vendor\/pdf\.min\.mjs'\);/, () => "throw new Error('استيراد PDF يحتاج نسخة الموقع أو التطبيق المثبَّت')")
  .replace(/pdfjs\.GlobalWorkerOptions[^;]+;/, () => '');

let html = read('index.html');
html = html
  .replace(/<link rel="manifest"[^>]*>\n/, '')
  .replace(/<link rel="stylesheet" href="styles.css">/, () => `<style>\n${css}\n</style>`)
  .replace(/<script type="module" src="app.js"><\/script>/, () => `<script>\n(function(){\n"use strict";\n${js}\n})();\n</script>`)
  .replace(/if \('serviceWorker' in navigator[\s\S]*?\n\}\n?/, '');

fs.writeFileSync('waraqa-offline.html', html, 'utf8');
console.log('waraqa-offline.html', (fs.statSync('waraqa-offline.html').size / 1024 / 1024).toFixed(2), 'MB');
