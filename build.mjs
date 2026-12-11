/* يبني نسخة واحدة مستقلة (ملف HTML واحد) تعمل بالنقر المزدوج بلا خادم ولا إنترنت.
   التشغيل: node build.mjs  →  waraqa-offline.html */
import fs from 'fs';

const read = (f) => fs.readFileSync(f, 'utf8');
const b64 = (f) => fs.readFileSync(f).toString('base64');

const fonts = {
  'sans-r': b64('fonts/sans-r.woff2'),
  'sans-b': b64('fonts/sans-b.woff2'),
  'kufi-b': b64('fonts/kufi-b.woff2'),
  'naskh-r': b64('fonts/naskh-r.woff2'),
  'naskh-b': b64('fonts/naskh-b.woff2')
};
const face = (family, file, weight) =>
  `@font-face{font-family:'${family}';src:url(data:font/woff2;base64,${fonts[file]}) format('woff2');font-weight:${weight};font-display:swap}`;
const FONTS_CSS = [
  face('Waraqa Sans', 'sans-r', 400), face('Waraqa Sans', 'sans-b', 700),
  face('Waraqa Kufi', 'kufi-b', 700),
  face('Waraqa Naskh', 'naskh-r', 400), face('Waraqa Naskh', 'naskh-b', 700)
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
  moduleWrap(read('app.js'), '__app')
].join('\n;\n')
  .replace("paperStyles('fonts/')", "paperStyles('')")
  .replace(/const styleTag = document\.createElement\('style'\);/,
           "const styleTag = document.createElement('style'); styleTag.textContent = " + JSON.stringify(FONTS_CSS) + ";")
  .replace(/const pdfjs = await import\('\.\/vendor\/pdf\.min\.mjs'\);/, () => "throw new Error('استيراد PDF يحتاج نسخة الموقع أو التطبيق المثبَّت')")
  .replace(/pdfjs\.GlobalWorkerOptions[^;]+;/, () => '')

let html = read('index.html');
html = html
  .replace(/<link rel="manifest"[^>]*>\n/, '')
  .replace(/<link rel="stylesheet" href="styles.css">/, () => `<style>\n${css}\n</style>`)
  .replace(/<script type="module" src="app.js"><\/script>/, () => `<script>\n(function(){\n"use strict";\n${js}\n})();\n</script>`)
  .replace(/if \('serviceWorker' in navigator[\s\S]*?\n\}\n?/, '');

fs.writeFileSync('waraqa-offline.html', html, 'utf8');
console.log('waraqa-offline.html', (fs.statSync('waraqa-offline.html').size / 1024 / 1024).toFixed(2), 'MB');
