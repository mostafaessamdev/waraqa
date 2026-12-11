/* استخراج نص عربي سليم من ملف PDF.

   ملفات PDF لا تحفظ النص العربي بترتيب القراءة. كثير من الأدوات (مثل الطباعة من
   المتصفح) تكتب الحروف مرتّبة بصريًا من اليسار إلى اليمين وبأشكال الحروف المتصلة،
   فالنص الخام يخرج مقلوبًا ومشوّشًا. هنا نعيد بناء السطر: نجمع العناصر في أسطر،
   نعرف اتجاه السطر من مواضع أول عنصر وآخره، ثم نعكس الأسطر البصرية إلى ترتيب
   القراءة، ونضم الحركات إلى حروفها، ونحوّل أشكال الحروف إلى حروفها الأساسية (NFKC).
   وإذا كان الملف لا يحمل طبقة نص سليمة نقول ذلك بدل أن نلصق نصًا مشوّشًا. */

const AR = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/g;
const LATIN = /[A-Za-z]/g;
const MARK = /^[\u064B-\u0652\u0670\u0640\u0653-\u0655\u0656-\u065F\u06D6-\u06ED]$/;
const BIDI = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u200E\u200F\u202A-\u202E\u2066-\u2069\u200B\u200C\u200D\u00AD\uFEFF]/g;

const count = (s, re) => { const m = String(s).match(re); return m ? m.length : 0; };
const isBlank = (s) => !s || !s.trim().length;

function pageText(items) {
  const glyphs = [];
  for (let i = 0; i < (items || []).length; i++) {
    const it = items[i];
    if (!it || typeof it.str !== 'string') continue;
    const tr = it.transform || [1, 0, 0, 1, 0, 0];
    glyphs.push({
      i,
      str: it.str,
      x: tr[4],
      y: tr[5],
      w: Math.abs(it.width || 0),
      h: Math.abs(tr[3]) || Math.abs(it.height) || 10
    });
  }
  if (!glyphs.length) return '';

  // هل الملف يفصل الكلمات بمسافات صريحة؟ إن نعم لا نحسب المسافات من الفجوات
  // حتى لا ندخل مسافة داخل الكلمة الواحدة.
  const blank = glyphs.filter((g) => isBlank(g.str)).length;
  const explicitSpaces = blank / glyphs.length > 0.02;

  // تجميع العناصر في أسطر: ترتيب رأسي للأسطر، مع الحفاظ على ترتيب الملف داخل السطر
  const sorted = glyphs.slice().sort((a, b) => b.y - a.y);
  const lines = [];
  for (const g of sorted) {
    const cur = lines[lines.length - 1];
    if (cur && Math.abs(cur.y - g.y) <= Math.max(1.5, Math.min(cur.h, g.h) * 0.45)) cur.items.push(g);
    else lines.push({ y: g.y, h: g.h, items: [g] });
  }

  return lines.map((l) => lineText(l, explicitSpaces)).filter((s) => s.length).join('\n');
}

function lineText(line, explicitSpaces) {
  const items = line.items.slice().sort((a, b) => a.i - b.i);
  const joined = items.map((g) => g.str).join('');
  const arabic = count(joined, AR);
  const latin = count(joined, LATIN);

  // ضم الحركات إلى الحرف الذي تقع فوقه فعلًا (حسب موضعها الأفقي)
  const cells = [];
  const marks = [];
  for (const g of items) {
    if (MARK.test(g.str) && !isBlank(g.str)) marks.push(g);
    else cells.push({ str: g.str, x: g.x, w: g.w, h: g.h });
  }
  for (const m of marks) {
    let host = null;
    for (const c of cells) {
      if (isBlank(c.str)) continue;
      if (m.x >= c.x - 0.8 && m.x <= c.x + c.w + 0.8) { if (!host || c.x > host.x) host = c; }
    }
    if (!host) for (const c of cells) { if (!isBlank(c.str) && (!host || Math.abs(c.x - m.x) < Math.abs(host.x - m.x))) host = c; }
    if (host) host.str += m.str; else cells.push({ str: m.str, x: m.x, w: 0, h: m.h });
  }

  const rtl = arabic > 0 && arabic >= latin;
  // اتجاه الملف: إن كان الموضع الأفقي يتزايد فالعناصر مرتّبة بصريًا من اليسار
  // إلى اليمين (طباعة من متصفح) فنعكسها؛ وإن كان يتناقص فهي بترتيب القراءة
  // أصلًا؛ وإن اختلط الترتيب نرتّبها بالموضع الأفقي.
  const solid = cells.filter((c) => !isBlank(c.str) && c.w > 0);
  let asc = true, desc = true;
  for (let i = 1; i < solid.length; i++) {
    if (solid[i].x < solid[i - 1].x - 0.01) asc = false;
    if (solid[i].x > solid[i - 1].x + 0.01) desc = false;
  }
  let seq = cells;
  if (!rtl) { if (!asc) seq = cells.slice().sort((a, b) => a.x - b.x); }
  else if (desc) seq = cells;
  else if (asc) seq = cells.slice().reverse();
  else seq = cells.slice().sort((a, b) => b.x - a.x);

  // الأرقام والكلمات اللاتينية تبقى من اليسار إلى اليمين
  if (rtl) {
    const ltrCell = (c) => /^[A-Za-z0-9\u0660-\u0669\u06F0-\u06F9]$/.test(c.str.trim());
    let i = 0;
    while (i < seq.length) {
      if (ltrCell(seq[i])) {
        let j = i;
        while (j + 1 < seq.length && ltrCell(seq[j + 1]) &&
               Math.abs(seq[j].x - (seq[j + 1].x + seq[j + 1].w)) < Math.max(seq[j].h, seq[j + 1].h) * 0.6) j++;
        if (j > i) { const run = seq.slice(i, j + 1).reverse(); seq.splice(i, run.length, ...run); }
        i = j + 1;
      } else i++;
    }
  }

  let out = '';
  let prev = null;
  for (const c of seq) {
    if (prev && !explicitSpaces) {
      const gap = rtl ? prev.x - (c.x + c.w) : c.x - (prev.x + prev.w);
      const h = Math.min(prev.h, c.h) || 10;
      if (gap > h * 0.15 && !/\s$/.test(out) && !/^\s/.test(c.str)) out += ' ';
    }
    out += c.str;
    prev = c;
  }
  return out.normalize('NFKC').replace(BIDI, '')
    .replace(/(ل) ([\u0623\u0625\u0622\u0627])(?=\s|$)/g, '$1$2')
    .replace(/[ \t]+/g, ' ').trim();
}

/* هل النص الخارج تالف فعلًا؟ بعض الأدوات تصدّر العربية فتكسر «لا» إلى «ال»
   أو «الأساسي» إلى «األساسي». لا نلصق هذا النص، نقول للمعلم إن الملف لا يصلح. */
export function textLooksBroken(text) {
  const toks = String(text).split(/\s+/).filter(Boolean);
  if (!toks.length) return 'empty';
  const bareArticle = toks.filter((t) => /^(و|ف|ب|ك|ل)?ال$/.test(t)).length;
  const brokenHamza = (String(text).match(/ا[\u0623\u0625\u0622]/g) || []).length;
  const singles = toks.filter((t) => t.length === 1 && !/^[وفبكلصقت]$/.test(t)).length;
  return bareArticle >= 3 || brokenHamza >= 2 || singles / toks.length > 0.3 ? 'broken' : '';
}

export async function extractPdfText(pdfjs, data) {
  const doc = await pdfjs.getDocument({ data }).promise;
  const pages = [];
  for (let p = 1; p <= Math.min(doc.numPages, 40); p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    const t = pageText(content.items);
    if (t) pages.push(t);
  }
  const text = pages.join('\n\n').replace(/\n{3,}/g, '\n\n').trim();
  const arabic = count(text, AR);
  let problem = '';
  if (!text || arabic < 20) problem = 'empty';
  else problem = textLooksBroken(text);
  return { text, pages: pages.length, arabic, problem };
}
