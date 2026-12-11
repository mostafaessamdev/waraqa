/* ==========================================================================
   محرّك توليد الأسئلة — يعمل بالكامل في المتصفح (وبلا اتصال بالشبكة).
   كل سؤال مبني على جملة موجودة حرفيًا في نص الدرس، والإجابة مقتطعة منها.
   لا يُخترع أي معلومة من خارج النص.
   ========================================================================== */

const DIACRITIC = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/;
const WORD_RE = /[\u0621-\u064A\u0660-\u0669\u06F0-\u06F9]+/g;
const DIGIT_RE = /^[\u0660-\u0669\u06F0-\u06F9]+$/;
const PREFIXES = ['و', 'ف', 'ب', 'ل', 'ك'];

export function stripDiacritics(s) {
  let o = '';
  for (let i = 0; i < s.length; i++) if (!DIACRITIC.test(s[i])) o += s[i];
  return o;
}

export function normalizeWord(w) {
  return stripDiacritics(w)
    .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
    .replace(/\u0649/g, '\u064A')
    .replace(/\u0629/g, '\u0647')
    .replace(/\u0624/g, '\u0648')
    .replace(/\u0626/g, '\u064A')
    .replace(/\u0621/g, '');
}

const RAW_STOP = `من في على إلى عن مع بين حتى منذ خلال بعد قبل تحت فوق أمام خلف حول ضد نحو دون سوى غير مثل حيث كما لكن بل أو ثم قد لقد كان كانت كانوا يكون تكون هذا هذه هذان هاتان ذلك تلك أولئك هؤلاء الذي التي اللذان اللتان الذين اللاتي ما لا لم لن إن أن أنما إذا إذ لو لولا كي لكي هل أي أية إلا إما كل بعض جميع معظم عدة أيضا كذلك عليه عليها عليهم فيه فيها منهم منها منه إليه إليها به بها له لها لهم هو هي هم هن أنا نحن أنت أنتم نفسه نفسها هناك هنا الآن عندما حين وقت مرة جدا فقط تقريبا أكثر أقل أكبر أصغر ذات ذو ذي ومن وفي وعلى ولا وما فإن فإنه وقد وكان وهي وهو وهذا وهذه والتي والذي ولكن ولذلك لذلك بالإضافة إضافة بالنسبة بحسب وفق وفقا ضمن عبر أثناء بداية نهاية بشكل بينما أما أنه أنها أنهم كانت هكذا حينما كلما`;

const STOP = new Set(RAW_STOP.split(/\s+/).map(normalizeWord).filter(Boolean));

// كلمات تظهر في الحواشي أو أمثلة ولا تصلح إجابة ولا بديلاً
const TERM_BLACKLIST = new Set(`الله محمد تعالى عليه وسلم رضي عنها عنه التالية السابقة الآتية الأخيرة الأولى الثانية الثالثة الرابعة مثل نفسها نفسه إلخ خلال وفق وفقا بحسب أيضاً كذلك حينما بينما عندما الآن هناك هنا جميع معظم بعض عدة فقط جدا تقريبا أكثر أقل أكبر أصغر الأولى الأخرى الآخرة`.split(/\s+/).map(normalizeWord));

const CONNECT_START = new Set(`هو هي هم هن وهذا وهذه وهو وهي ومن وفي وقد وكان والتي والذي ولكن ولذلك لذلك فال وال ف ال ثم كما حيث إذا أما إن أن لكن بل لا لم لن قد لقد ما من في على إلى عن مع بين حتى منذ بعد قبل عند لدى سوف كي لكي بالإضافة إضافة بالنسبة كذلك حينما بينما`.split(/\s+/).map(normalizeWord));

const VERB_START = new Set(['تقع','يقع','تحدث','يحدث','تتكون','يتكون','توجد','يوجد','تمتد','يمتد','تعتمد','يعتمد','تنتج','ينتج','تعد','يعد','تعتبر','يعتبر','تسقط','يسقط','تصل','يصل','ترتفع','يرتفع','تنخفض','ينخفض','تحتوي','يحتوي','تتأثر','يتأثر','تقسم','يقسم','تنقسم','ينقسم','تشمل','يشمل','تكون','يكون','تدور','يدور','تهب','تهطل','ينمو','تنمو','تعيش','يعيش','تتغذى','يتغذى','تهضم','يهضم','تفرز','يفرز','تمتص','يمتص','تحول','يحول','تبدأ','يبدأ','تنتهي','ينتهي','تستمر','يستمر','انتهت','بدأت','كان','كانت','كانوا','أصبح','أصبحت','ظل','ظلت','قام','أدت','ساعد','أسهم','ساهم','أدى','حدث','ظهر','أصبح','أصبحت','استمرت','تبلغ','يبلغ','تقدر','يقدر','تشكل','يشكل','تضم','يضم','يحدث','تحدث','تتم','يتم','يمثل','تمثل','يعبر','تعبر','يشير','تشير','يعني','تعني','يدل','تدل','يحتاج','تحتاج','يمكن','يجب','نجد','نلاحظ','يسمى','تسمى','يعرف','تعرف','يقصد','يطلق','تطلق','يوجد','توجد','يصبح','تصبح','يبلغ','تبلغ','يعطي','تعطي','يأخذ','تأخذ','يضع','تضع','يكتب','تكتب','يحصل','تحصل','يرمز','ترمز','يظهر','تظهر','نستخدم','يستخدم','تستخدم','يدرس','تدرس','يقسم','يقوم','تقوم','يعمل','تعمل','يصير','تصير','يزيد','تزيد','يقل','تقل','يساوي','تساوي','يقارب']);

function baseNorm(n) {
  if (n.length > 3 && /^[وفبلك]/.test(n)) return n.slice(1);
  return n;
}

function isVerb(n) {
  return VERB_START.has(n) || VERB_START.has(baseNorm(n));
}

function isStop(norm) {
  if (STOP.has(norm)) return true;
  if (norm.length <= 2) return true;
  if (DIGIT_RE.test(norm)) return true;
  return false;
}

function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(arr, rnd) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}

/* ------------------------- تحليل النص إلى جمل ------------------------- */

function stripWithMap(s) {
  let flat = '';
  const map = new Int32Array(s.length + 1);
  for (let i = 0; i < s.length; i++) {
    if (!DIACRITIC.test(s[i])) { map[flat.length] = i; flat += s[i]; }
  }
  map[flat.length] = s.length;
  return { flat, map };
}

const ENDERS = new Set(['.', '!', '?', '\u061F', '\u061B', '\u2026']);

export function parseDoc(raw) {
  const orig = String(raw || '').replace(/\r\n?/g, '\n').replace(/\u00A0/g, ' ');
  const { flat, map } = stripWithMap(orig);

  const toOrig = (a, b) => {
    let oa = map[a], ob = map[b];
    while (ob < orig.length && DIACRITIC.test(orig[ob])) ob++;
    return [oa, ob];
  };

  const lines = [];
  let start = 0;
  for (let i = 0; i <= flat.length; i++) {
    if (i === flat.length || flat[i] === '\n') { lines.push([start, i]); start = i + 1; }
  }

  const headings = [];
  const sentences = [];

  const pushSentence = (a, b) => {
    while (a < b && /[\s\-\u2013\u2014\u2022\*\u00B7\u25AA]/.test(flat[a])) a++;
    while (b > a && /\s/.test(flat[b - 1])) b--;
    if (b - a < 8) return;
    const [oa, ob] = toOrig(a, b);
    const text = orig.slice(oa, ob);
    const toks = [];
    const sub = flat.slice(a, b);
    WORD_RE.lastIndex = 0;
    let m;
    while ((m = WORD_RE.exec(sub))) {
      const ta = a + m.index, tb = ta + m[0].length;
      const [toa, tob] = toOrig(ta, tb);
      toks.push({ a: toa, b: tob, raw: orig.slice(toa, tob), norm: normalizeWord(m[0]) });
    }
    if (!toks.length) return;
    sentences.push({ oa, ob, text, tokens: toks, wordCount: toks.length, index: sentences.length });
  };

  for (const [la, lb] of lines) {
    const lineRaw = flat.slice(la, lb);
    const line = lineRaw.trim();
    if (!line) continue;
    const h = line.match(/^=+\s*(.+?)\s*=+$/) || line.match(/^#{1,6}\s*(.+)$/);
    if (h) {
      const at = la + lineRaw.indexOf(h[1]);
      const [oa, ob] = toOrig(at, at + h[1].length);
      headings.push({ text: orig.slice(oa, ob).trim(), norm: normalizeWord(h[1]) });
      continue;
    }
    let a = la;
    for (let i = la; i < lb; i++) {
      if (ENDERS.has(flat[i])) {
        // لا نقطع عند الفاصلة العشرية: 1.5
        if (flat[i] === '.' && /\d/.test(flat[i - 1] || '') && /\d/.test(flat[i + 1] || '')) continue;
        let j = i + 1;
        while (j < lb && /["'\u00BB\u00AB\)\]]/.test(flat[j])) j++;
        pushSentence(a, j);
        a = j; i = j - 1;
      }
    }
    pushSentence(a, lb);
  }

  const allTokens = sentences.flatMap(s => s.tokens);
  const uniq = new Set(allTokens.map(t => t.norm));
  const stats = {
    words: allTokens.length,
    sentences: sentences.length,
    unique: uniq.size,
    headings: headings.length,
    chars: orig.length
  };
  return { orig, flat, map, sentences, headings, stats };
}

/* -------------------------- استخراج المصطلحات -------------------------- */

const PLACEHOLDER_RE = /(_{2,}|\(\s*\)|\[\s*\])/;
const JUNK_RE = /(doi|isbn|https?:|www\.|المراجع|المصادر|تصنيف:|بوابة:|ملف:|صفحة \d|اقرأ أيضا|طالع أيضا|نسخة محفوظة|واي مشين|تعديل مصدري|اطلع عليه|تاريخ الوصول)/i;

function termStats(doc) {
  const uni = new Map();
  const bi = new Map();
  const tri = new Map();

  for (const s of doc.sentences) {
    if (JUNK_RE.test(s.text)) continue;
    const t = s.tokens;
    for (let i = 0; i < t.length; i++) {
      const n = t[i].norm;
      if (!isStop(n) && n.length >= 3 && !TERM_BLACKLIST.has(n)) {
        const e = uni.get(n) || { key: n, count: 0, forms: new Map(), sents: new Set() };
        e.count++; e.forms.set(t[i].raw, (e.forms.get(t[i].raw) || 0) + 1); e.sents.add(s.index);
        uni.set(n, e);
      }
      if (i + 1 < t.length) {
        const n2 = t[i + 1].norm;
        const gap = s.text.slice(t[i].b - s.oa, t[i + 1].a - s.oa).trim();
        if (gap === '' && !isStop(n) && !isStop(n2) && n.length >= 3 && n2.length >= 3
            && !TERM_BLACKLIST.has(n) && !TERM_BLACKLIST.has(n2)) {
          const key = n + ' ' + n2;
          const e = bi.get(key) || { key, count: 0, forms: new Map(), sents: new Set() };
          const form = t[i].raw + ' ' + t[i + 1].raw;
          e.count++; e.forms.set(form, (e.forms.get(form) || 0) + 1); e.sents.add(s.index);
          bi.set(key, e);
          if (i + 2 < t.length) {
            const n3 = t[i + 2].norm;
            const gap2 = s.text.slice(t[i + 1].b - s.oa, t[i + 2].a - s.oa).trim();
            if (gap2 === '' && !isStop(n3) && n3.length >= 3) {
              const k3 = key + ' ' + n3;
              const e3 = tri.get(k3) || { count: 0 };
              e3.count++;
              tri.set(k3, e3);
            }
          }
        }
      }
    }
  }

  const aliases = new Set();
  for (const k of bi.keys()) {
    const parts = k.split(' ');
    if (parts.length === 2) { aliases.add(parts[0] + '|' + parts[1]); aliases.add(parts[1] + '|' + parts[0]); }
  }
  const headNorms = new Set(doc.headings.map(h => h.norm));
  const headWords = new Set();
  for (const h of doc.headings) for (const w of h.text.split(/\s+/)) headWords.add(normalizeWord(w));

  const out = [];
  const mk = (e, isBigram) => {
    let best = '', bc = -1;
    for (const [f, c] of e.forms) {
      // نفضل الشكل المعرف بـ"ال" وغير المسبوق بحرف عطف
      const withAl = /^ال/.test(f) ? 2 : 0;
      const prefixed = /^[وفبلك]/.test(f) ? -100 : 0;
      const sc = c * 3 + withAl + prefixed;
      if (sc > bc) { bc = sc; best = f; }
    }
    const len = e.key.length;
    let score = e.count * (1 + Math.min(len - 3, 8) * 0.1);
    if (isBigram) score *= 1.45;
    const first = e.key.split(' ')[0];
    if (headNorms.has(e.key) || headWords.has(first)) score *= 1.5;
    if (e.sents.size < 2) score *= 0.55;
    return { key: e.key, display: best, count: e.count, score, isBigram, sents: e.sents };
  };

  const minFreq = doc.stats.words < 1200 ? 1 : 2;
  for (const e of uni.values()) {
    if (e.count < minFreq) continue;
    if (isVerb(e.key)) continue;
    out.push(mk(e, false));
  }
  for (const [k, e] of bi.entries()) {
    if (e.count < minFreq) continue;
    if (isVerb(k.split(' ')[0])) continue;
    let fragment = false;
    for (const k3 of tri.keys()) if (k3.startsWith(k + ' ') && tri.get(k3).count >= e.count) { fragment = true; break; }
    if (fragment) continue;
    out.push(mk(e, true));
  }

  out.sort((a, b) => b.score - a.score);
  const seen = new Set();
  const terms = [];
  for (const t of out) {
    if (seen.has(t.key)) continue;
    seen.add(t.key);
    terms.push(t);
  }
  return { terms: terms.slice(0, 80), aliases };
}

/* --------------------------- مساعدات المطابقة --------------------------- */

function partMatches(tokNorm, partNorm, allowPrefix) {
  if (tokNorm === partNorm) return true;
  if (!allowPrefix) return false;
  for (const p of PREFIXES) if (tokNorm === p + partNorm) return true;
  return false;
}

// كل مواضع ظهور المصطلح في الجملة (مع أو بلا حرف عطف/جر)
function termOccurrences(s, term) {
  const parts = term.key.split(' ');
  const out = [];
  for (let i = 0; i + parts.length - 1 < s.tokens.length; i++) {
    let ok = true, prefixed = false;
    for (let k = 0; k < parts.length; k++) {
      const tok = s.tokens[i + k];
      if (!partMatches(tok.norm, parts[k], true)) { ok = false; break; }
      if (k === 0 && tok.norm !== parts[k]) prefixed = true;
      if (k > 0) {
        const gap = s.text.slice(s.tokens[i + k - 1].b - s.oa, s.tokens[i + k].a - s.oa).trim();
        if (gap !== '') { ok = false; break; }
      }
    }
    if (ok) out.push({ at: i, prefixed });
  }
  return out;
}

function startsMidThought(s) {
  const first = s.tokens[0] ? s.tokens[0].norm : '';
  if (CONNECT_START.has(first)) return true;
  if (/^(وهو|وهي|فال|وال|ومن|وفي|وقد|وكان|والتي|والذي|وهذا|وهذه|فمن|ففي|فقد|فكان)/.test(s.text.trim())) return true;
  return false;
}

function sentenceQuality(s) {
  const wc = s.wordCount;
  let q = 4 - Math.abs(wc - 14) / 4;
  if (wc < 7) q -= 3;
  if (startsMidThought(s)) q -= 2.5;
  if (/[«»"]/.test(s.text)) q -= 0.8;
  if (/[:：]/.test(s.text)) q -= 0.8;
  if (/^[\-\u2022\*\d]/.test(s.text.trim())) q -= 1;
  if (/مثل\s*[:：]/.test(s.text)) q -= 1.5;
  if ((s.text.match(/\(/g) || []).length > 1) q -= 0.5;
  return q;
}

function cleanStem(t) {
  return t.replace(/\s+/g, ' ')
    .replace(/\s+([،.:؛؟])/g, '$1')
    .replace(/^[،؛:.\s]+/, '')
    .trim();
}

/* ---------------------------- توليد الأسئلة ---------------------------- */

const DIFF = {
  easy:   { minWords: 7,  maxWords: 20, minTermFreq: 3 },
  medium: { minWords: 8,  maxWords: 28, minTermFreq: 2 },
  hard:   { minWords: 11, maxWords: 36, minTermFreq: 2 }
};

function pickSpread(cands, n, usedSents) {
  const sorted = cands.slice().sort((a, b) => b.score - a.score);
  const out = [];
  for (const c of sorted) {
    if (out.length >= n) break;
    if (usedSents.has(c.s.index)) continue;
    let near = false;
    for (const u of usedSents) if (Math.abs(u - c.s.index) < 2) { near = true; break; }
    if (near && sorted.length > n * 2) continue;
    out.push(c);
  }
  return out;
}

export function generateExam(rawText, options = {}) {
  const opts = {
    counts: { mcq: 5, tf: 5, blank: 5, short: 3 },
    difficulty: 'medium',
    totalMarks: 20,
    seed: 7,
    ...options
  };
  const counts = { mcq: 0, tf: 0, blank: 0, short: 0, ...(options.counts || {}) };
  const cfg = DIFF[opts.difficulty] || DIFF.medium;
  const doc = parseDoc(rawText);
  const { terms, aliases } = termStats(doc);
  const topTerms = terms.slice(0, 40);
  const usedDistractors = new Map();
  const rnd = mulberry32(hashStr(doc.flat.slice(0, 600) + '|' + opts.difficulty + '|' + opts.seed));

  const usedSentences = new Set();
  const questions = [];
  const diag = {};
  const usedStems = new Set();
  const addQ = (q) => {
    const key = q.stem.replace(/\s+/g, '');
    if (usedStems.has(key)) return false;
    usedStems.add(key);
    questions.push(q);
    return true;
  };

  /* ------------------- 1) إجابة قصيرة ------------------- */
  const cleanSubject = (x) => x.replace(/^[وف]\s+/, '').replace(/^[وف](?=\S)/, '').trim();
  const BAD_ANSWER_END = /(^|\s)(و|أو|ثم|لكن|حيث|أي|كما|مثل|إلى|من|في|على|عن|بين|مع|حتى|التي|الذي|وهي|وهو)$/;
  const answerOk = (a) => {
    const t = String(a || '').trim().replace(/[.،؛:：]+$/, '');
    if (t.split(/\s+/).length < 2) return false;
    if (BAD_ANSWER_END.test(t)) return false;
    if (/[,،]\s*$/.test(a)) return false;
    return true;
  };
  const subjOk = (x) => {
    if (!x || x.length < 3) return false;
    if (/[:：،؛«»]/.test(x)) return false;
    if (/مثل/.test(x)) return false;
    const firstTok = x.split(/\s+/)[0];
    if (isVerb(normalizeWord(firstTok))) return false;
    const last = x.split(/\s+/).pop();
    const ln = normalizeWord(last);
    if (VERB_START.has(ln) || STOP.has(ln) || CONNECT_START.has(ln)) return false;
    return true;
  };

  const shortCands = [];
  for (const s of doc.sentences) {
    if (JUNK_RE.test(s.text)) continue;
    if (s.wordCount < 5 || s.wordCount > 45) continue;
    if (/[؟?]/.test(s.text)) continue;
    const t = s.text.trim();
    if (/مثل\s*[:：]/.test(t)) continue;

    let m;
    // "X: هو Y" أو "X هو Y"
    m = t.match(/^(.{8,90}?)\s*[:：]\s*(?:هو|هي)\s+(.{12,})$/);
    if (!m) m = t.match(/^(.{8,90}?)\s+(?:هو|هي)\s+(.{12,})$/);
    if (m && m[1].split(/\s+/).length <= 7 && subjOk(cleanSubject(m[1]))) {
      const subj = cleanSubject(m[1]);
      const ans = m[2].trim().replace(/[.،؛:：]+$/, '');
      if (ans.split(/\s+/).length >= 3 && ans.length <= 240 && answerOk(ans)) {
        shortCands.push({ s, stem: `ما المقصود بـ «${subj}»؟`, answer: ans, score: 6 + sentenceQuality(s) });
        continue;
      }
    }
    // يُعرف X بأنه Y
    m = t.match(/^(?:يُ?عرف|تُ?عرف|يُ?سمى|تُ?سمى|يُ?طلق على)\s+(.{3,70}?)\s+(?:بأنه|بأنها|بانه|بانها|على أنه|على انه)\s+(.{10,})$/);
    if (m && subjOk(cleanSubject(m[1]))) {
      const subj = cleanSubject(m[1]);
      const ans = m[2].trim().replace(/[.،؛]$/, '');
      if (answerOk(ans)) shortCands.push({ s, stem: `كيف يُعرَّف «${subj}» في الدرس؟`, answer: ans, score: 7 + sentenceQuality(s) });
      continue;
    }
    // ينقسم / يتكون من
    m = t.match(/^(?:ينقسم|تنقسم|يتكون|تتكون|يتألف|تتألف|يتشكل|تتشكل)\s+(.{3,60}?)\s+(?:إلى|من)\s+(.{8,})$/);
    if (m && subjOk(cleanSubject(m[1]))) {
      const subj = cleanSubject(m[1]);
      const ans = m[2].trim().replace(/[.؛]$/, '');
      if (ans.split(/\s+/).length >= 2 && answerOk(ans)) {
        shortCands.push({ s, stem: `اذكر ما ينقسم أو يتكوّن إليه «${subj}».`, answer: ans, score: 7 + sentenceQuality(s) });
        continue;
      }
    }
    // "من أهم X: ..." من بداية الجملة فقط
    m = t.match(/^(?:من\s+)?(?:أهم|أبرز|أشهر|أنواع|خصائص|مظاهر|مكونات|أقسام|أركان)\s+(.{3,50}?)\s*[:：]\s*(.{8,})$/);
    if (m && subjOk(cleanSubject(m[1]))) {
      const subj = cleanSubject(m[1]);
      const ans = m[2].trim().replace(/[.؛]$/, '');
      if ((ans.split(/[،,]/).length >= 2 || ans.split(/\s+/).length >= 3) && answerOk(ans)) {
        shortCands.push({ s, stem: `اذكر ما ورد في الدرس عن «${subj}».`, answer: ans, score: 6 + sentenceQuality(s) });
        continue;
      }
    }
    // سبب
    m = t.match(/^(.{8,80}?)\s+(بسبب|نتيجة ل|نتيجة|بفعل)\s+(.{6,})$/);
    if (m && subjOk(cleanSubject(m[1]))) {
      const subj = cleanSubject(m[1]);
      const ans = (m[2] + ' ' + m[3]).trim().replace(/[.؛]$/, '');
      if (answerOk(ans)) shortCands.push({ s, stem: `ما سبب: «${subj}»؟`, answer: ans, score: 6 + sentenceQuality(s) });
      continue;
    }
  }
  {
    const picked = pickSpread(shortCands, counts.short, usedSentences);
    diag.short = {
      requested: counts.short, produced: picked.length,
      note: picked.length < counts.short
        ? `النص يوفّر ${shortCands.length} جملة تعريف أو تعداد أو سبب تصلح لهذا النوع.`
        : ''
    };
    for (const c of picked) {
      if (addQ({ type: 'short', stem: cleanStem(c.stem), answer: c.answer, source: c.s.text.trim(), options: [] })) {
        usedSentences.add(c.s.index);
      }
    }
  }

  /* ---------------------- 2) اختيار من متعدد ---------------------- */
  const clozeCands = [];
  for (const s of doc.sentences) {
    if (JUNK_RE.test(s.text)) continue;
    if (s.wordCount > cfg.maxWords) continue;
    if (/[؟?]/.test(s.text)) continue;
    if (PLACEHOLDER_RE.test(s.text)) continue;
    if (/[«»"]/.test(s.text)) continue;
    const minW = doc.stats.words < 1200 ? Math.min(cfg.minWords, 6) : cfg.minWords;
    if (s.wordCount < minW) continue;
    const sq = sentenceQuality(s);
    if (sq < 0.2) continue;
    for (const term of terms) {
      if (term.count < cfg.minTermFreq) continue;
      if (term.isBigram === false && term.key.length < 4) continue;
      const occ = termOccurrences(s, term);
      if (occ.length !== 1) continue;
      if (occ[0].prefixed) continue;
      const parts = term.key.split(' ');
      const first = s.tokens[occ[0].at], last = s.tokens[occ[0].at + parts.length - 1];
      const a = first.a - s.oa, b = last.b - s.oa;
      if (a < 2) continue;
      const stem = cleanStem(s.text.slice(0, a) + '______' + s.text.slice(b));
      if (stem.split(/\s+/).length < 6) continue;
      clozeCands.push({ s, term, stem, answer: s.text.slice(a, b).trim(), score: term.score + sq * 1.5, at: occ[0].at, len: parts.length });
    }
  }

  // احذف الكلمة المفردة إذا كان هناك مصطلح مركّب يغطي الموضع نفسه (أفضل سؤالاً)
  const kept0 = clozeCands.filter(c => !clozeCands.some(o => o !== c && o.s.index === c.s.index
    && o.len > c.len && o.at <= c.at && o.at + o.len >= c.at + c.len));
  const seenText = new Set();
  const kept = [];
  for (const c of kept0.sort((a, b) => b.score - a.score)) {
    const key = c.s.text.replace(/\s+/g, '');
    if (seenText.has(key)) continue;
    seenText.add(key);
    kept.push(c);
  }
  clozeCands.length = 0;
  clozeCands.push(...kept.sort((a, b) => b.score - a.score));

  const usedAnswers = new Map();
  const answerFree = (k) => (usedAnswers.get(k) || 0) < 2;
  const answerFreeOnce = (k) => (usedAnswers.get(k) || 0) < 1;
  const useAnswer = (k) => usedAnswers.set(k, (usedAnswers.get(k) || 0) + 1);

  const distractorsFor = (ansTerm, sentenceText, need) => {
    const ansLen = ansTerm.display.length;
    const isBi = ansTerm.isBigram;
    const norm = (x) => x.replace(/\s+/g, ' ');
    const ansBase = t => t.key.split(' ').map(x => baseNorm(x).replace(/^ال/, '')).join(' ');
    const seenBase = new Set([ansBase(ansTerm)]);
    const stemNorm = normalizeWord(sentenceText);
    const lightStem = (x) => String(x).replace(/^ال/, '').replace(/(ات|ون|ين|ان|تان|ة|ه)$/, '');
    const ansNorm = normalizeWord(ansTerm.display);
    const ansWords = ansTerm.key.split(' ');
    const sameConcept = (t) => {
      const tn = normalizeWord(t.display);
      if (!tn) return true;
      if (tn.includes(ansNorm) || ansNorm.includes(tn)) return true;
      if (lightStem(tn) === lightStem(ansNorm)) return true;
      const tw = t.key.split(' ');
      if (ansWords.length > 1 && tw.length > 1 && ansWords.some(w => tw.includes(w))) return true;
      if (aliases.has(ansTerm.key + '|' + t.key) || aliases.has(ansBase(ansTerm) + '|' + ansBase(t))) return true;
      return false;
    };
    const pool = topTerms.filter(t => {
      if (t.key === ansTerm.key) return false;
      if (seenBase.has(ansBase(t))) return false;
      if (sameConcept(t)) return false;
      if (stemNorm.includes(normalizeWord(t.display))) return false;
      if (t.isBigram !== isBi) return false;
      const lr = t.display.length / ansLen;
      return lr >= 0.6 && lr <= 1.7;
    });
    const tail = (x, n) => x.slice(-n);
    const ranked = shuffle(pool, rnd).map(t => {
      let sc = Math.min(t.score, 12) * 0.2;
      if (t.count < 2) sc -= 2.5;
      sc -= (usedDistractors.get(t.key) || 0) * 1.1;
      if (tail(t.key, 3) === tail(ansTerm.key, 3)) sc += 3;
      else if (tail(t.key, 2) === tail(ansTerm.key, 2)) sc += 2;
      const lr = t.display.length / ansLen;
      sc += 1.6 - Math.abs(1 - lr) * 1.2;
      return { t, sc };
    }).sort((a, b) => b.sc - a.sc).map(x => x.t);
    const uniq = [];
    for (const t of ranked) {
      if (uniq.length >= need) break;
      const b = ansBase(t);
      if (seenBase.has(b)) continue;
      seenBase.add(b);
      usedDistractors.set(t.key, (usedDistractors.get(t.key) || 0) + 1);
      uniq.push(t);
    }
    if (uniq.length < need) {
      for (const t of topTerms) {
        if (uniq.length >= need) break;
        if (t.key === ansTerm.key) continue;
        if (sameConcept(t)) continue;
        if (stemNorm.includes(normalizeWord(t.display))) continue;
        if (seenBase.has(ansBase(t))) continue;
        seenBase.add(ansBase(t));
        uniq.push(t);
      }
    }
    let pick = uniq;
    if (pick.length < need) {
      const more = topTerms.filter(t => t.key !== ansTerm.key && !sentenceText.includes(norm(t.display)) && !pick.some(p => p.key === t.key));
      pick = pick.concat(shuffle(more, rnd).slice(0, need - pick.length));
    }
    return pick;
  };

  {
    const sortedAll = clozeCands.slice().sort((a, b) => b.score - a.score);
    const near = (c) => { for (const u of usedSentences) if (Math.abs(u - c.s.index) < 2) return true; return false; };
    const accepted = [];
    for (const strict of [true, false]) {
      for (const c of sortedAll) {
        if (accepted.length >= counts.mcq) break;
        if (accepted.some(a => a.s.index === c.s.index)) continue;
        if (usedSentences.has(c.s.index)) continue;
        if (!answerFreeOnce(c.term.key)) continue;
        if (strict && near(c)) continue;
        const ds = distractorsFor(c.term, c.s.text, 3);
        if (ds.length < 3) continue;
        useAnswer(c.term.key);
        accepted.push({ ...c, distractors: ds });
      }
      if (accepted.length >= counts.mcq) break;
    }
    const letters = ['أ', 'ب', 'ج', 'د'];
    let produced = 0;
    for (const c of accepted) {
      const opts = shuffle([{ text: c.answer, correct: true }, ...c.distractors.map(d => ({ text: d.display, correct: false }))], rnd);
      if (addQ({
        type: 'mcq', stem: c.stem, answer: c.answer, source: c.s.text.trim(),
        options: opts.map((o, i) => ({ id: letters[i], text: o.text, correct: o.correct }))
      })) { usedSentences.add(c.s.index); produced++; }
    }
    diag.mcq = {
      requested: counts.mcq, produced,
      note: produced < counts.mcq
        ? `النص يوفّر ${clozeCands.length} جملة تصلح للحذف، لكن المصطلحات المتكررة فيه قليلة، والبدائل المعقولة تحتاج مصطلحات من نفس النوع.`
        : ''
    };
  }

  /* ------------------------- 3) أكمل الفراغ ------------------------- */
  {
    const sortedAll = clozeCands.slice().sort((a, b) => b.score - a.score);
    let produced = 0;
    for (const c of sortedAll) {
      if (produced >= counts.blank) break;
      if (usedSentences.has(c.s.index)) continue;
      if (!answerFree(c.term.key)) continue;
      if (addQ({ type: 'blank', stem: c.stem, answer: c.answer, source: c.s.text.trim(), options: [] })) {
        usedSentences.add(c.s.index); useAnswer(c.term.key); produced++;
      }
    }
    diag.blank = {
      requested: counts.blank, produced,
      note: produced < counts.blank
        ? `النص يوفّر ${clozeCands.length} جملة يمكن حذف كلمة مفتاحية منها بلا لبس.`
        : ''
    };
  }

  /* ------------------------- 4) صواب / خطأ ------------------------- */
  const NEG_TOKENS = new Set(['لا', 'لم', 'لن', 'ليس', 'ليست', 'دون']);
  const tfTrue = [];
  const tfFalse = [];
  for (const s of doc.sentences) {
    if (JUNK_RE.test(s.text)) continue;
    if (s.wordCount < cfg.minWords - 1 || s.wordCount > cfg.maxWords + 4) continue;
    if (/[؟?]/.test(s.text)) continue;
    if (/[«»"]/.test(s.text)) continue;
    if (/مثل\s*[:：]/.test(s.text)) continue;
    if (/[:：]/.test(s.text) && !/[:：]\s*(هو|هي)\s/.test(s.text)) continue;
    if (startsMidThought(s)) continue;
    const toks = s.tokens.map(t => t.norm);
    const hasVerb = toks.some(t => isVerb(t)) || toks.includes('هو') || toks.includes('هي');
    if (!hasVerb) continue;
    if (/\s[-–—]\s/.test(s.text)) continue;
    const negCount = toks.filter(t => NEG_TOKENS.has(t)).length;
    let base = sentenceQuality(s);
    if (!/^ال/.test(s.text.trim()) && !isVerb(toks[0])) base -= 1.2;
    if (base < 0.5) continue;

    if (negCount <= 1) tfTrue.push({ s, stem: s.text.trim(), answer: 'صواب', score: base + (negCount ? 0.4 : 0) });

    let falseStem = null;
    if (negCount === 1 && !/إلا/.test(s.text)) {
      const tok = s.tokens.find(t => NEG_TOKENS.has(t.norm));
      if (tok) {
        const a = tok.a - s.oa, b = tok.b - s.oa;
        const cand = (s.text.slice(0, a) + s.text.slice(b)).replace(/\s+/g, ' ').replace(/\s+([،.:؛])/g, '$1').trim();
        if (cand.split(/\s+/).length >= 6) falseStem = cand;
      }
    } else if (negCount === 0) {
      const copulaIdx = toks.indexOf('هو') >= 0 ? toks.indexOf('هو') : toks.indexOf('هي');
      const subjTok = copulaIdx > 0 ? s.tokens[copulaIdx - 1] : null;
      // «ليس/ليست» لا تصلح مع مثنى أو جمع: الشهادتان ليستا، المسلمون ليسوا
      const badCopula = subjTok && /(ان|تان|ون|ين|ات)$/.test(subjTok.norm);
      const mDef = s.text.match(/^(.{4,80}?)\s*[:：]\s*(هو|هي)\s+(.+)$/);
      if (mDef && !badCopula) {
        falseStem = `${mDef[1].trim()} ${mDef[2] === 'هو' ? 'ليس' : 'ليست'} ${mDef[3]}`;
      } else if (/\sهو\s/.test(s.text) && !badCopula) {
        falseStem = s.text.replace(/\sهو\s/, ' ليس ');
      } else if (/\sهي\s/.test(s.text) && !badCopula) {
        falseStem = s.text.replace(/\sهي\s/, ' ليست ');
      } else if (isVerb(toks[0]) && /^[يتأن]/.test(toks[0])) {
        falseStem = 'لا ' + s.text;
      } else {
        const yr = s.text.match(/(1[0-9]{3}|20[0-9]{2})/);
        if (yr) {
          const y = parseInt(yr[1], 10);
          falseStem = s.text.replace(yr[1], String(y + (y % 2 === 0 ? 13 : 12)));
        }
      }
    }
    if (falseStem) tfFalse.push({ s, stem: falseStem.trim(), answer: 'خطأ', score: base + 0.2 });
  }
  {
    const want = counts.tf;
    const halfTrue = Math.ceil(want / 2);
    const halfFalse = want - halfTrue;
    // قاعدة صارمة: الجملة لا تُستخدم في أكثر من نوع واحد
    const freeT = tfTrue.filter(c => !usedSentences.has(c.s.index));
    const freeF = tfFalse.filter(c => !usedSentences.has(c.s.index));
    const tfUsed = new Set();
    const tPick = pickSpread(freeT, halfTrue, tfUsed);
    for (const p of tPick) tfUsed.add(p.s.index);
    const fPick = pickSpread(freeF, halfFalse, tfUsed);
    const merged = [];
    const maxLen = Math.max(tPick.length, fPick.length);
    for (let i = 0; i < maxLen; i++) {
      if (fPick[i]) merged.push(fPick[i]);
      if (tPick[i]) merged.push(tPick[i]);
    }
    let produced = 0;
    for (const c of merged) {
      if (produced >= want) break;
      if (addQ({ type: 'tf', stem: cleanStem(c.stem), answer: c.answer, source: c.s.text.trim(),
        options: [{ text: 'صواب', correct: c.answer === 'صواب' }, { text: 'خطأ', correct: c.answer === 'خطأ' }] })) {
        produced++;
      }
    }
    diag.tf = {
      requested: want, produced,
      note: produced < want
        ? `النص يوفّر ${tfTrue.length} عبارة صحيحة و${tfFalse.length} عبارة يمكن قلبها إلى خطأ بأمان.`
        : ''
    };
  }

  /* ---- تمريرة أخيرة: ارفض السؤال المكرر (نفس الجملة بصياغتين) ---- */
  {
    const wordsOf = (q) => new Set(q.stem.replace(/_{3,}/g, ' ')
      .split(/[^\u0621-\u064A]+/).filter(w => w.length > 2 && !STOP.has(normalizeWord(w))).map(normalizeWord));
    const keptSets = [];
    const kept = [];
    for (const q of questions) {
      const w = wordsOf(q);
      let dup = false;
      for (const k of keptSets) {
        if (!w.size || !k.size) continue;
        let inter = 0;
        for (const x of w) if (k.has(x)) inter++;
        const jac = inter / (w.size + k.size - inter);
        if (jac > 0.7) { dup = true; break; }
      }
      if (dup) continue;
      keptSets.push(w);
      kept.push(q);
    }
    questions.length = 0;
    questions.push(...kept);
  }

  /* ---------------------------- ترتيب ودرجات ---------------------------- */
  const order = { mcq: 0, tf: 1, blank: 2, short: 3 };
  questions.sort((a, b) => order[a.type] - order[b.type]);

  const weight = { mcq: 1, tf: 1, blank: 1, short: 2 };
  const units = Math.max(questions.length, Math.round(opts.totalMarks * 2));
  const sumW = questions.reduce((s, q) => s + weight[q.type], 0) || 1;
  const shares = questions.map(q => (weight[q.type] * units) / sumW);
  const base = shares.map(v => Math.floor(v));
  let left = units - base.reduce((a, b) => a + b, 0);
  const order2 = shares.map((v, i) => ({ i, rem: v - Math.floor(v) })).sort((a, b) => b.rem - a.rem);
  for (let k = 0; k < left; k++) base[order2[k % order2.length].i]++;
  questions.forEach((q, i) => {
    q.id = 'q' + (i + 1);
    q.number = i + 1;
    q.marks = Math.max(0.5, base[i] / 2);
  });

  const marksSum = questions.reduce((s, q) => s + q.marks, 0);
  return {
    questions,
    diagnostics: diag,
    stats: doc.stats,
    terms: topTerms.slice(0, 20).map(t => ({ display: t.display, count: t.count })),
    totalMarks: marksSum,
    difficulty: opts.difficulty
  };
}

/* ------------------------------ مفتاح Pro ------------------------------ */

const SALT = 'E3x4mP4p3r-2026';
const B32 = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function checksum4(body) {
  let h = hashStr(SALT + '#' + body);
  let out = '';
  for (let i = 0; i < 4; i++) { out += B32[h % B32.length]; h = Math.floor(h / B32.length) + 104729 * (i + 1); }
  return out;
}

export function licenseKeyFor(seedStr) {
  const h = hashStr(SALT + '|' + String(seedStr).toUpperCase());
  let s = '';
  let v = h;
  for (let i = 0; i < 8; i++) { s += B32[v % B32.length]; v = Math.floor(v / B32.length) + 7919 * (i + 1); }
  return s.slice(0, 4) + '-' + s.slice(4, 8) + '-' + checksum4(s);
}

export function validateLicenseKey(key) {
  const k = String(key || '').toUpperCase().trim();
  const m = k.match(/^([A-Z0-9]{4})-([A-Z0-9]{4})-([A-Z0-9]{4})$/);
  if (!m) return false;
  return checksum4(m[1] + m[2]) === m[3];
}
