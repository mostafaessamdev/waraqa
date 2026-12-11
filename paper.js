/* ==========================================================================
   ورقة — رسم ورقة الامتحان ونموذج الإجابة (HTML + CSS للطباعة A4)
   ========================================================================== */

const TYPE_LABEL = { mcq: 'اختيار من متعدد', tf: 'صواب أو خطأ', blank: 'أكمل الفراغ', short: 'إجابة قصيرة' };
const ORDINALS = ['أولاً', 'ثانياً', 'ثالثاً', 'رابعاً', 'خامساً'];
const INSTRUCT = {
  mcq: 'اختر الإجابة الصحيحة من بين البدائل:',
  tf: 'ضع علامة (✓) أمام العبارة الصحيحة وعلامة (✗) أمام العبارة الخاطئة:',
  blank: 'أكمل الفراغ بما يناسب من درسنا:',
  short: 'أجب عن الأسئلة التالية:'
};

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function withBlanks(text) {
  return esc(text).replace(/_{3,}/g, '<span class="blank"></span>');
}

export function paperStyles(fontBase = 'fonts/') {
  const face = fontBase
    ? `
@font-face{font-family:'Waraqa Naskh';src:url('${fontBase}naskh-r.woff2') format('woff2');font-weight:400;font-display:block}
@font-face{font-family:'Waraqa Naskh';src:url('${fontBase}naskh-b.woff2') format('woff2');font-weight:700;font-display:block}
`
    : '';
  return `${face}
.exam-paper{
  --ink:#111;
  direction:rtl;
  font-family:'Noto Naskh Arabic','Waraqa Naskh',serif;
  color:var(--ink);
  background:#fff;
  width:210mm;
  min-height:297mm;
  padding:14mm 13mm 12mm;
  box-sizing:border-box;
  font-size:12.2pt;
  line-height:1.78;
  text-align:right;
}
.exam-paper *{box-sizing:border-box}
.exam-paper .wm{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.exam-paper .wm span{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%) rotate(-28deg);font-family:'Noto Naskh Arabic','Waraqa Naskh',serif;font-size:38pt;color:rgba(15,81,50,.075);white-space:nowrap;letter-spacing:3px}
.exam-paper .sheet{position:relative}
.exam-paper .head{border:1.4pt solid #111;padding:5mm 6mm 4mm;text-align:center;margin-bottom:0}
.exam-paper .centre{font-weight:700;font-size:16pt;line-height:1.5;letter-spacing:0}
.exam-paper .title{font-size:12.5pt;margin-top:1mm;font-weight:700}
.exam-paper .subtitle{font-size:11pt;margin-top:.5mm}
.exam-paper .meta{display:flex;justify-content:space-between;gap:6mm;font-size:10.5pt;margin-top:3mm;border-top:.6pt solid #999;padding-top:2mm}
.exam-paper .meta div{white-space:nowrap}
.exam-paper .idline{display:flex;gap:6mm;font-size:11pt;margin:3.4mm 0 1mm}
.exam-paper .idline .f{flex:1;display:flex;align-items:flex-end;gap:2mm}
.exam-paper .idline .dots{flex:1;border-bottom:1pt dotted #333;height:1.05em}
.exam-paper .idline .box{border:1pt solid #111;width:16mm;height:7.5mm;margin-inline-start:1.5mm}
.exam-paper h2.sec{
  font-size:12.5pt;font-weight:700;margin:4.2mm 0 1.8mm;padding:1.3mm 3mm;page-break-after:avoid;break-after:avoid;
  background:#eeeeee;border-inline-start:2.4mm solid #111;
  display:flex;justify-content:space-between;align-items:baseline;gap:4mm;
}
.exam-paper h2.sec .m{font-size:10pt;font-weight:400;white-space:nowrap}
.exam-paper .q{display:flex;gap:3mm;margin:0 0 2mm;page-break-inside:avoid;break-inside:avoid}
.exam-paper .q .n{font-weight:700;min-width:7mm;text-align:left;flex:none}
.exam-paper .q .body{flex:1;min-width:0}
.exam-paper .q .mk{font-size:9.5pt;color:#333;white-space:nowrap;flex:none;border:.5pt solid #bbb;border-radius:1.6mm;padding:.5mm 2.2mm;min-width:11mm;text-align:center;line-height:1.5;align-self:flex-start;margin-top:1mm}
.exam-paper .opts{display:grid;grid-template-columns:1fr 1fr;gap:0 6mm;margin-top:.2mm}
.exam-paper .opt{display:flex;gap:1.5mm}
.exam-paper .opt b{font-weight:700;flex:none}
.exam-paper .lines{margin-top:1.5mm}
.exam-paper .lines div{border-bottom:1pt dotted #555;height:8mm}
.exam-paper .blank{display:inline-block;min-width:26mm;border-bottom:1pt solid #111;height:1em;vertical-align:-2px}
.exam-paper .foot{margin-top:6mm;border-top:.6pt solid #999;padding-top:2mm;font-size:9.5pt;color:#444;display:flex;justify-content:space-between}
.exam-paper .key-title{text-align:center;font-weight:700;font-size:15pt;border-bottom:1.4pt solid #111;padding-bottom:2mm;margin-bottom:4mm}
.exam-paper table.key{width:100%;border-collapse:collapse;font-size:11pt}
.exam-paper table.key th{background:#eee;font-weight:700;border:.6pt solid #999;padding:1.4mm 2mm;text-align:right}
.exam-paper table.key td{border:.6pt solid #bbb;padding:1.4mm 2mm;vertical-align:top}
.exam-paper table.key td.no{width:9mm;text-align:center;font-weight:700}
.exam-paper table.key td.mk{width:13mm;text-align:center}
.exam-paper .tf-box{display:inline-block;width:7mm;border-bottom:1pt solid #111}
@media print{
  @page{size:A4;margin:12mm 12mm 13mm}
  .exam-paper{width:auto;min-height:0;padding:0;font-size:12pt;box-shadow:none;margin:0}
  .exam-paper .pagebreak{page-break-before:always;break-before:page}
}
@media screen{
  .exam-paper{box-shadow:0 2mm 8mm rgba(0,0,0,.14);margin:0 auto}
}
`;
}

function qHTML(q) {
  const stem = withBlanks(q.stem);
  let extra = '';
  if (q.type === 'mcq') {
    extra = `<div class="opts">${(q.options || []).map(o =>
      `<div class="opt"><b>(${esc(o.id || '')})</b><span>${esc(o.text)}</span></div>`).join('')}</div>`;
  } else if (q.type === 'tf') {
    extra = `<div class="opts"><div class="opt"><b>( )</b><span>صواب</span></div><div class="opt"><b>( )</b><span>خطأ</span></div></div>`;
  } else if (q.type === 'short') {
    extra = `<div class="lines"><div></div><div></div></div>`;
  }
  return `<div class="q"><div class="n">${q.number}.</div><div class="body">${stem}${extra}</div><div class="mk">(${q.marks})</div></div>`;
}

export function paperBody(exam, meta = {}) {
  const qs = exam.questions || [];
  const groups = ['mcq', 'tf', 'blank', 'short']
    .map(t => ({ type: t, items: qs.filter(q => q.type === t) }))
    .filter(g => g.items.length);

  const total = qs.reduce((s, q) => s + q.marks, 0);
  const wm = meta.watermark
    ? `<div class="wm"><span>نسخة تجريبية</span></div>` : '';

  const head = `
  <div class="head">
    ${meta.centre ? `<div class="centre">${esc(meta.centre)}</div>` : ''}
    <div class="title">امتحان ${meta.subject ? esc(meta.subject) : ''}${meta.grade ? ' — ' + esc(meta.grade) : ''}</div>
    ${meta.title ? `<div class="subtitle">${esc(meta.title)}</div>` : ''}
    <div class="meta">
      <div>المدة: ${esc(meta.duration || '—')}</div>
      <div>التاريخ: ${esc(meta.date || '—')}</div>
      <div>الدرجة النهائية: ${total}</div>
    </div>
  </div>
  <div class="idline">
    <div class="f"><span>الاسم:</span><span class="dots"></span></div>
    <div class="f" style="flex:0 0 34mm"><span>الفصل:</span><span class="dots"></span></div>
    <div class="f" style="flex:0 0 26mm"><span>الدرجة:</span><span class="box"></span></div>
  </div>`;

  const body = groups.map((g, i) => {
    const marks = g.items.reduce((s, q) => s + q.marks, 0);
    return `<h2 class="sec"><span>${ORDINALS[i]}: ${INSTRUCT[g.type]}</span><span class="m">(${marks} درجة)</span></h2>
    ${g.items.map(qHTML).join('\n')}`;
  }).join('\n');

  const foot = `<div class="foot"><span>${esc(meta.teacher || '')}</span><span>${esc(meta.centre || '')} — ${esc(meta.subject || '')}</span></div>`;

  const paper = `<div class="sheet">${wm}${head}${body}${foot}</div>`;

  const key = `<div class="sheet pagebreak">
    ${wm}
    <div class="key-title">نموذج الإجابة${meta.subject ? ' — ' + esc(meta.subject) : ''}</div>
    <table class="key">
      <thead><tr><th class="no">م</th><th>الإجابة النموذجية</th><th class="mk">الدرجة</th></tr></thead>
      <tbody>
      ${qs.map(q => `<tr><td class="no">${q.number}</td><td>${keyAnswer(q)}</td><td class="mk">${q.marks}</td></tr>`).join('\n')}
      </tbody>
    </table>
    <div class="foot"><span>${esc(meta.teacher || '')}</span><span>المجموع: ${total} درجة</span></div>
  </div>`;

  return paper + key;
}

function keyAnswer(q) {
  if (q.type === 'mcq') {
    const c = (q.options || []).find(o => o.correct);
    return c ? `<b>(${esc(c.id)})</b> ${esc(c.text)}` : esc(q.answer);
  }
  if (q.type === 'tf') return `<b>${esc(q.answer)}</b>`;
  return esc(q.answer);
}

export function paperDocument(exam, meta = {}) {
  const fontBase = meta.fontBase || 'fonts/';
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8">
<title>${esc(meta.subject || 'امتحان')} — ${esc(meta.centre || '')}</title>
<style>${paperStyles(fontBase)}</style>
</head><body style="margin:0;background:#fff">
<div class="exam-paper">${paperBody(exam, meta)}</div>
</body></html>`;
}
