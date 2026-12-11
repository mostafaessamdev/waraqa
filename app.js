/* ورقة — منطق التطبيق */
import { generateExam, validateLicenseKey, parseDoc } from './engine.js';
import { paperBody, paperStyles } from './paper.js';

const LS_KEY = 'waraqa.v1';

/* بيانات التواصل لطلب مفتاح التفعيل — يضعها البائع هنا.
   مثال: { whatsapp: '201234567890', email: 'you@example.com' }
   اتركها فارغة إن لم ترد إظهار أي رابط تواصل. */
const CONTACT = { whatsapp: '', email: '' };
const FREE_MAX = 8;

/* ------------------------------- الحالة ------------------------------- */
function todayStr() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getDate())} / ${p(d.getMonth() + 1)} / ${d.getFullYear()}`;
}
function uid() { return Math.random().toString(36).slice(2, 10); }

const DEFAULTS = () => ({
  view: 'lesson',
  lesson: { text: '' },
  settings: {
    centre: '', teacher: '', subject: '', grade: '', title: '',
    duration: '45 دقيقة', date: todayStr(), totalMarks: 20,
    counts: { mcq: 5, tf: 4, blank: 4, short: 2 },
    difficulty: 'medium'
  },
  exam: null,
  papers: [],
  genCount: 0,
  currentPaperId: '',
  students: [],
  scores: {},
  license: '',
  showKey: true,
  seed: 7
});

let state = DEFAULTS();
try {
  const raw = localStorage.getItem(LS_KEY);
  if (raw) state = { ...DEFAULTS(), ...JSON.parse(raw) };
} catch (e) { /* وضع المعاينة بلا تخزين */ }

function save() {
  try {
    if (state.exam && state.exam.id) savePaper(state.exam);
    localStorage.setItem(LS_KEY, JSON.stringify(state));
  } catch (e) {}
}
const isPro = () => !!state.license && validateLicenseKey(state.license);
const canCreate = () => isPro() || (state.genCount || 0) < 1;
const clone = (o) => JSON.parse(JSON.stringify(o));
function paperTitle(meta) {
  return [meta.subject || 'ورقة', meta.grade || '', meta.date || ''].filter(Boolean).join(' — ');
}
function savePaper(exam) {
  const p = clone(exam);
  p.totalMarks = (p.questions || []).reduce((a, q) => a + Number(q.marks || 0), 0);
  p.id = p.id || uid();
  p.createdAt = p.createdAt || new Date().toISOString();
  p.title = paperTitle(p.meta || {});
  p.total = (p.questions || []).reduce((a, q) => a + Number(q.marks || 0), 0);
  p.date = (p.meta && p.meta.date) || p.date || '';
  const i = state.papers.findIndex(x => x.id === p.id);
  if (i >= 0) state.papers[i] = p; else state.papers.unshift(p);
  state.currentPaperId = p.id;
  return p;
}
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function toast(msg, ms = 2200) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { t.hidden = true; }, ms);
}

/* ------------------------------ الأنماط ------------------------------ */
const styleTag = document.createElement('style');
styleTag.textContent = paperStyles('fonts/');
document.head.appendChild(styleTag);

/* ------------------------------ التنقّل ------------------------------ */
function showView(v) {
  state.view = v; save();
  $$('.view').forEach(s => { s.hidden = s.dataset.view !== v; });
  $$('#tabs button').forEach(b => b.classList.toggle('active', b.dataset.view === v));
  if (v === 'questions') renderQuestions();
  if (v === 'paper') renderPaper();
  if (v === 'students') renderStudents();
  if (v === 'papers') renderPapers();
  if (v === 'settings') { fillSettings(); renderCapacity(); }
  if (v === 'lesson') renderLessonStats();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

/* ------------------------------- الدرس ------------------------------- */
const SAMPLES = [
`التمثيل الضوئي هو العملية التي تصنع بها النباتات الخضراء غذاءها بنفسها. تحدث عملية التمثيل الضوئي في البلاستيدات الخضراء التي توجد بكثرة في خلايا الورقة. تحتوي البلاستيدة الخضراء على صبغة اليخضور التي تعطي النبات لونه الأخضر. يمتص اليخضور ضوء الشمس ويستخدم طاقته في تحويل الماء وثاني أكسيد الكربون إلى سكر الجلوكوز. يدخل الماء إلى النبات عن طريق الجذور، ثم يسير في ساق النبات خلال الأوعية الخشبية حتى يصل إلى الأوراق. يدخل ثاني أكسيد الكربون إلى الورقة من الهواء عن طريق الثغور الموجودة في سطحها السفلي. ينتج عن عملية التمثيل الضوئي سكر الجلوكوز، وينطلق غاز الأكسجين إلى الهواء خلال الثغور. يخزن النبات السكر الزائد على صورة نشا في الجذور والسيقان والأوراق. تحتاج عملية التمثيل الضوئي إلى الضوء والماء وثاني أكسيد الكربون واليخضور. تزداد سرعة التمثيل الضوئي في ضوء الشمس القوي وفي درجة الحرارة المعتدلة، وتقل عند ارتفاع درجة الحرارة كثيرًا. تسمى العملية التي تتنفس بها الخلايا لتحرير الطاقة من الجلوكوز عملية التنفس الخلوي. في عملية التنفس الخلوي يستهلك النبات الأكسجين وينتج ثاني أكسيد الكربون وبخار الماء. لذلك فإن النبات الأخضر ينتج الأكسجين في النهار أثناء التمثيل الضوئي، ويستهلك جزءًا منه في التنفس الخلوي ليلًا ونهارًا. تحمل الأوعية اللحائية السكر الجلوكوز من الأوراق إلى بقية أجزاء النبات. توجد الثغور في البشرة السفلية للورقة، وتُفتح وتُغلق لتنظيم دخول الهواء وخروج بخار الماء. يسمى فقدان الماء في صورة بخار من سطح الورقة عملية النتح. يزيد النتح في الجو الجاف والحار، ويقل في الجو الرطب. صبغة اليخضور توجد داخل البلاستيدات الخضراء وتمتص الضوء الأزرق والأحمر أكثر من غيرهما. النباتات الخضراء تسمى المنتجات لأنها تصنع غذاءها بنفسها. تعتمد كل الكائنات الحية على النباتات الخضراء في الحصول على الغذاء والأكسجين.`,
`الفعل المضارع هو الفعل الذي يدل على حدث يجري في زمن الحاضر أو المستقبل. يبدأ الفعل المضارع بأحد حروف المضارعة الأربعة وهي الهمزة والنون والتاء والياء. يُرفع الفعل المضارع إذا لم يسبقه ناصب ولا جازم، وعلامة رفعه الضمة الظاهرة على آخره. يُنصب الفعل المضارع إذا سبقه حرف من حروف النصب مثل أن ولن وكي وحتى. يُجزم الفعل المضارع إذا سبقه حرف من حروف الجزم مثل لم ولا الناهية ولام الأمر. يُبنى الفعل المضارع على السكون إذا اتصلت به نون النسوة، مثل قوله تعالى: والوالدات يرضعن أولادهن. تُعرب الأفعال الخمسة برفع ثبوت النون، وتُنصب وتُجزم بحذف النون. الأفعال الخمسة هي كل فعل مضارع اتصل به ألف الاثنين أو واو الجماعة أو ياء المخاطبة. من أمثلة الأفعال الخمسة: يلعبان ويلعبون وتلعبين. ينصب الفعل المضارع بعد أن المضمرة، ويكون النصب ظاهرًا في آخره بالفتحة. يجزم الفعل المضارع في جواب الطلب إذا كان الطلب أمرًا أو نهيًا. علامة جزم الفعل المضارع الصحيح الآخر السكون، وعلامة جزم المعتل الآخر حذف حرف العلة من آخره. يُرفع الفعل المضارع بالضمة الظاهرة إذا كان صحيح الآخر، وبثبوت النون إذا كان من الأفعال الخمسة. ينصب الفعل المضارع بالفتحة الظاهرة، وبحذف النون إذا كان من الأفعال الخمسة. حروف النصب تنصب الفعل المضارع، وحروف الجزم تجزمه. لا الناهية تجزم الفعل المضارع وتدل على النهي عن فعل الشيء. لام الأمر تجزم الفعل المضارع وتدل على طلب فعل الشيء. من علامات إعراب الفعل المضارع أن يكون معربًا إلا إذا اتصلت به نون النسوة أو نون التوكيد.`
];

function renderLessonStats() {
  const host = $('#lesson-stats');
  const text = state.lesson.text.trim();
  if (!text) { host.innerHTML = ''; return; }
  const doc = parseDoc(text);
  const s = doc.stats;
  host.innerHTML = `
    <span>${s.words} كلمة</span>
    <span>${s.sentences} جملة</span>
    <span>${s.headings} عنوان</span>
    ${s.words < 120 ? '<span class="warn">النص قصير: الأسئلة ستكون قليلة</span>' : ''}
    ${s.words > 2500 ? '<span class="warn">نص طويل: قد تحتاج لاختيار درس أقصر</span>' : ''}`;
}

/* ------------------------------ الإعدادات ------------------------------ */
function fillSettings() {
  const s = state.settings;
  $('#s-centre').value = s.centre; $('#s-teacher').value = s.teacher;
  $('#s-subject').value = s.subject; $('#s-grade').value = s.grade;
  $('#s-title').value = s.title; $('#s-duration').value = s.duration;
  $('#s-date').value = s.date; $('#s-marks').value = s.totalMarks;
  renderCounters();
  $$('#difficulty button').forEach(b => b.classList.toggle('on', b.dataset.diff === s.difficulty));
}

const TYPES = [
  ['mcq', 'اختيار من متعدد'], ['tf', 'صواب / خطأ'],
  ['blank', 'أكمل الفراغ'], ['short', 'إجابة قصيرة']
];

function renderCounters() {
  const host = $('#counters');
  host.innerHTML = TYPES.map(([k, label]) => `
    <div class="counter">
      <div class="t">${label}</div>
      <div class="ctl">
        <button data-count="${k}" data-step="-1" aria-label="أنقص">−</button>
        <input type="number" min="0" max="30" step="1" value="${state.settings.counts[k] || 0}" data-count-input="${k}">
        <button data-count="${k}" data-step="1" aria-label="زد">+</button>
      </div>
    </div>`).join('');
  $$('[data-count]').forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.count, step = Number(b.dataset.step);
    const cur = Number(state.settings.counts[k] || 0);
    state.settings.counts[k] = Math.max(0, Math.min(30, cur + step));
    save(); renderCounters(); renderCapacity();
  }));
  $$('[data-count-input]').forEach(inp => inp.addEventListener('change', () => {
    const k = inp.dataset.countInput;
    state.settings.counts[k] = Math.max(0, Math.min(30, Number(inp.value) || 0));
    save(); renderCapacity();
  }));
}

function renderCapacity() {
  const host = $('#capacity');
  const total = Object.values(state.settings.counts).reduce((a, b) => a + Number(b || 0), 0);
  if (!state.lesson.text.trim()) { host.innerHTML = '<span class="warn">لم تلصق نص الدرس بعد</span>'; return; }
  const parts = [`<span>إجمالي الأسئلة: ${total}</span>`];
  if (!isPro()) parts.push(`<span class="warn">${canCreate() ? 'المجاني: ورقة واحدة كاملة — جرّبها بكل المزايا' : 'استخدمت الورقة المجانية — فعّل Pro لعمل المزيد'}</span>`);
  host.innerHTML = parts.join('');
}

/* ------------------------------ التوليد ------------------------------ */
function currentMeta() {
  const s = state.settings;
  return {
    centre: s.centre, teacher: s.teacher, subject: s.subject, grade: s.grade,
    title: s.title, duration: s.duration, date: s.date, watermark: !isPro()
  };
}

function doGenerate(seedBump = 0) {
  const text = state.lesson.text.trim();
  if (!text) { toast('الصق نص الدرس أولًا'); showView('lesson'); return; }
  if (parseDoc(text).stats.words < 40) { toast('النص قصير جدًا — الصق درسًا كاملًا'); return; }
  if (!canCreate()) {
    openPro();
    toast('النسخة المجانية ورقة واحدة كاملة. فعّل Pro لعمل ورقات بلا حد.', 4200);
    return;
  }
  const counts = { ...state.settings.counts };
  state.seed = (state.seed || 7) + seedBump;
  const res = generateExam(text, {
    counts, difficulty: state.settings.difficulty,
    totalMarks: Number(state.settings.totalMarks) || 20, seed: state.seed
  });
  const meta = currentMeta();
  state.exam = { ...res, meta, createdAt: new Date().toISOString(), id: uid(), lessonText: text.slice(0, 4000) };
  state.genCount = (state.genCount || 0) + 1;
  savePaper(state.exam);
  save();
  showView('questions');
  const missing = Object.entries(res.diagnostics)
    .filter(([, d]) => d.produced < d.requested)
    .map(([k, d]) => `${TYPES.find(t => t[0] === k)[1]}: ${d.produced}/${d.requested}`);
  if (missing.length) toast('النص لم يكفِ لكل المطلوب — ' + missing.join('، '), 3600);
}

/* ------------------------------ الأسئلة ------------------------------ */
function renderQuestions() {
  const host = $('#q-list');
  const head = $('#q-head');
  const exam = state.exam;
  if (!exam || !exam.questions.length) {
    head.innerHTML = '<p class="muted">لا توجد أسئلة بعد. اذهب إلى «الإعدادات» واضغط «ولّد الأسئلة».</p>';
    host.innerHTML = '';
    return;
  }
  const total = exam.questions.reduce((s, q) => s + Number(q.marks || 0), 0);
  head.innerHTML = `<div class="row wrap between gap">
      <div><strong>${exam.questions.length}</strong> سؤال — <strong>${total}</strong> درجة</div>
      <div class="muted">${exam.meta && exam.meta.subject ? esc(exam.meta.subject) : ''} ${exam.meta && exam.meta.date ? '— ' + esc(exam.meta.date) : ''}</div>
    </div>`;

  host.innerHTML = exam.questions.map((q, i) => qCard(q, i)).join('');
  $$('.qcard', host).forEach(card => bindQCard(card, exam));
}

const TYPE_NAME = { mcq: 'اختيار من متعدد', tf: 'صواب / خطأ', blank: 'أكمل الفراغ', short: 'إجابة قصيرة' };

function qCard(q, i) {
  const opts = q.type === 'mcq'
    ? `<div class="opts">${(q.options || []).map((o, k) => `
        <div class="opt">
          <input type="radio" name="c${i}" ${o.correct ? 'checked' : ''} data-opt-correct="${k}">
          <input type="text" value="${esc(o.text)}" data-opt-text="${k}" placeholder="البديل ${k + 1}">
        </div>`).join('')}</div>`
    : q.type === 'tf'
      ? `<div class="muted" style="margin-top:6px">الإجابة: <strong>${esc(q.answer)}</strong> (اقلبها من الزر أدناه)</div>`
      : '';
  return `<div class="qcard" data-i="${i}">
    <div class="qh">
      <span class="badge num">${i + 1}</span>
      <span class="badge">${TYPE_NAME[q.type]}</span>
      <span class="badge mk"><input class="marks" type="number" min="0.5" step="0.5" value="${q.marks}" data-marks> درجة</span>
      <span class="spacer"></span>
      <button class="ghost" data-act="up" title="حرّك لأعلى" style="padding:5px 9px">↑</button>
      <button class="ghost" data-act="down" title="حرّك لأسفل" style="padding:5px 9px">↓</button>
      <button class="ghost" data-act="flip" title="اعكس الإجابة" style="padding:5px 10px">عكس</button>
      <button class="danger" data-act="del" style="padding:5px 10px">حذف</button>
    </div>
    <textarea data-stem rows="2">${esc(q.stem)}</textarea>
    ${opts}
    <div class="src">النص الأصلي: ${esc(q.source || '—')}</div>
  </div>`;
}

function bindQCard(card, exam) {
  const i = Number(card.dataset.i);
  const q = exam.questions[i];
  const stem = $('[data-stem]', card);
  stem.addEventListener('input', () => { q.stem = stem.value; save(); });
  const mk = $('[data-marks]', card);
  mk.addEventListener('input', () => {
    q.marks = Math.max(0.5, Number(mk.value) || 0.5); save();
    const total = exam.questions.reduce((s, x) => s + Number(x.marks || 0), 0);
    $('#q-head').innerHTML = `<div class="row wrap between gap"><div><strong>${exam.questions.length}</strong> سؤال — <strong>${total}</strong> درجة</div><div class="muted">${esc((exam.meta && exam.meta.subject) || '')}</div></div>`;
  });
  $$('[data-opt-text]', card).forEach(inp => inp.addEventListener('input', () => {
    const k = Number(inp.dataset.optText);
    q.options[k].text = inp.value;
    if (q.options[k].correct) q.answer = inp.value;
    save();
  }));
  $$('[data-opt-correct]', card).forEach(r => r.addEventListener('change', () => {
    const k = Number(r.dataset.optCorrect);
    q.options.forEach((o, j) => { o.correct = j === k; });
    q.answer = q.options[k].text;
    save();
  }));
  $('[data-act="del"]', card).addEventListener('click', () => {
    exam.questions.splice(i, 1);
    exam.questions.forEach((x, j) => { x.number = j + 1; });
    save(); renderQuestions();
  });
  const move = (dir) => {
    const j = i + dir;
    if (j < 0 || j >= exam.questions.length) return;
    const arr = exam.questions;
    const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    arr.forEach((x, k) => { x.number = k + 1; });
    save(); renderQuestions();
  };
  $('[data-act="up"]', card).addEventListener('click', () => move(-1));
  $('[data-act="down"]', card).addEventListener('click', () => move(1));
  $('[data-act="flip"]', card).addEventListener('click', () => {
    if (q.type === 'tf') {
      q.answer = q.answer === 'صواب' ? 'خطأ' : 'صواب';
      q.options = [{ text: 'صواب', correct: q.answer === 'صواب' }, { text: 'خطأ', correct: q.answer === 'خطأ' }];
      save(); renderQuestions();
    } else if (q.type === 'mcq') {
      const k = (q.options.findIndex(o => o.correct) + 1) % q.options.length;
      q.options.forEach((o, j) => { o.correct = j === k; });
      q.answer = q.options[k].text;
      save(); renderQuestions();
    } else {
      toast('العكس متاح لصواب/خطأ والاختيار من متعدد');
    }
  });
}

function appendFromPaper(id) {
  const p = state.papers.find(x => x.id === id);
  if (!p || !state.exam) return;
  const order = { mcq: 0, tf: 1, blank: 2, short: 3 };
  const add = clone(p.questions || []).map(q => ({ ...q, id: 'q' + uid() }));
  state.exam.questions = [...state.exam.questions, ...add]
    .sort((a, b) => order[a.type] - order[b.type])
    .map((q, i) => ({ ...q, number: i + 1 }));
  savePaper(state.exam); save(); renderQuestions();
  toast('أُضيفت ' + add.length + ' سؤالًا من: ' + (p.title || 'ورقة سابقة'));
}

/* ------------------------------ الورقات ------------------------------ */
function renderPapers() {
  const host = $('#papers-list');
  if (!state.papers.length) { host.innerHTML = '<p class="empty">لا توجد ورقات محفوظة بعد.</p>'; return; }
  host.innerHTML = state.papers.map(p => `
    <div class="card tight" data-paper="${p.id}">
      <div class="row wrap between gap">
        <label style="margin:0;display:flex;align-items:center;gap:8px;font-size:.95rem;color:var(--ink)">
          <input type="checkbox" data-pick="${p.id}" style="width:auto;margin:0">
          <span><strong>${esc(p.title || 'ورقة')}</strong>
          <span class="muted"> — ${(p.questions || []).length} سؤال، ${p.total || 0} درجة</span></span>
        </label>
        <div class="row gap wrap">
          <button class="ghost" data-paper-act="open" data-id="${p.id}" style="padding:6px 12px">فتح</button>
          <button class="ghost" data-paper-act="dup" data-id="${p.id}" style="padding:6px 12px">نسخ</button>
          <button class="danger" data-paper-act="del" data-id="${p.id}" style="padding:6px 12px">حذف</button>
        </div>
      </div>
    </div>`).join('');
}

function openPaper(id) {
  const p = state.papers.find(x => x.id === id);
  if (!p) return;
  state.exam = clone(p);
  const m = p.meta || {};
  state.settings = { ...state.settings, centre: m.centre || '', teacher: m.teacher || '', subject: m.subject || '',
    grade: m.grade || '', title: m.title || '', duration: m.duration || state.settings.duration,
    date: m.date || state.settings.date };
  save(); showView('questions');
}

function duplicatePaper(id) {
  if (!canCreate()) { openPro(); toast('النسخة المجانية ورقة واحدة كاملة — Pro لنسخ ودمج الورقات.', 4000); return; }
  const p = state.papers.find(x => x.id === id);
  if (!p) return;
  const copy = clone(p);
  copy.id = uid();
  copy.createdAt = new Date().toISOString();
  copy.meta = { ...(copy.meta || {}), title: ((copy.meta && copy.meta.title) || '') + ' (نسخة)' };
  copy.title = paperTitle(copy.meta);
  state.papers.unshift(copy);
  state.genCount = (state.genCount || 0) + 1;
  save(); renderPapers(); toast('تم إنشاء نسخة');
}

function mergePapers(ids) {
  if (ids.length !== 2) { toast('اختر ورقتين لدمجهما'); return; }
  if (!canCreate()) { openPro(); toast('الدمج يحتاج نسخة Pro.', 4000); return; }
  const pair = ids.map(id => state.papers.find(p => p.id === id));
  const a = pair[0], b = pair[1];
  if (!a || !b) return;
  const order = { mcq: 0, tf: 1, blank: 2, short: 3 };
  const qs = [...(a.questions || []), ...(b.questions || [])]
    .sort((x, y) => order[x.type] - order[y.type])
    .map((q, i) => ({ ...clone(q), number: i + 1, id: 'q' + uid() }));
  const merged = {
    id: uid(), createdAt: new Date().toISOString(),
    meta: { ...(a.meta || {}), title: ((a.meta && a.meta.title) || '') + (a.title === b.title ? '' : ' + ' + ((b.meta && b.meta.title) || '')) },
    questions: qs, diagnostics: {}, stats: a.stats || {}
  };
  merged.totalMarks = qs.reduce((x, q) => x + Number(q.marks || 0), 0);
  merged.total = merged.totalMarks;
  merged.date = merged.meta.date || '';
  merged.title = paperTitle(merged.meta) + (a.title === b.title ? ' (مدموجة)' : '');
  state.papers.unshift(merged);
  state.genCount = (state.genCount || 0) + 1;
  save(); renderPapers(); toast('تم الدمج في ورقة واحدة');
}

/* ------------------------------- الورقة ------------------------------- */
function renderPaper() {
  const host = $('#paper-host');
  const exam = state.exam;
  if (!exam || !exam.questions.length) {
    host.innerHTML = '<p class="empty">لا توجد ورقة بعد.</p>';
    $('#print-area').innerHTML = '';
    return;
  }
  const meta = { ...exam.meta, ...currentMeta(), watermark: !isPro() };
  const body = paperBody(exam, meta) + (state.showKey ? '' : '');
  // النموذج يظهر دائمًا في الطباعة إن كان مفعّلًا
  const html = state.showKey ? body : body.split('<div class="sheet pagebreak">')[0];
  host.innerHTML = `<div class="paper-scale"><div class="exam-paper">${html}</div></div>`;
  $('#print-area').innerHTML = `<div class="exam-paper">${html}</div>`;
  const scaleWrap = $('.paper-scale', host);
  const paper = $('.exam-paper', host);
  const fit = () => {
    const avail = host.clientWidth - 28;
    const w = paper.offsetWidth || 794;
    const s = Math.min(1, avail / w);
    paper.style.transform = `scale(${s})`;
    paper.style.transformOrigin = 'top center';
    scaleWrap.style.height = (paper.offsetHeight * s) + 'px';
  };
  requestAnimationFrame(fit);
  window.addEventListener('resize', fit, { once: true });
  $('#paper-note').textContent = isPro() ? 'نسخة Pro' : 'نسخة مجانية — علامة مائية';
  $('[data-action="toggle-key"]').textContent = state.showKey ? 'إخفاء نموذج الإجابة' : 'إظهار نموذج الإجابة';
}

/* ------------------------------ الطلبة ------------------------------ */
function renderStudents() {
  const sc = $('#scores-card');
  const st = $('#students-card');
  if (!state.students.length) {
    sc.innerHTML = '<p class="empty">أضف طالبًا أولًا.</p>';
  } else if (!state.papers.length) {
    sc.innerHTML = '<p class="empty">ولّد ورقة امتحان أولًا لتسجيل الدرجات.</p>';
  } else {
    const examId = state._scoreExam || state.papers[0].id;
    const ex = state.papers.find(e => e.id === examId) || state.papers[0];
    sc.innerHTML = `
      <h2>تسجيل الدرجات</h2>
      <label>الامتحان
        <select id="score-exam">${state.papers.map(e => `<option value="${e.id}" ${e.id === ex.id ? 'selected' : ''}>${esc(e.title)} (من ${e.total})</option>`).join('')}</select>
      </label>
      <table class="students-table">
        <thead><tr><th>الطالب</th><th style="width:92px">الدرجة</th><th style="width:52px">من</th><th style="width:64px">النسبة</th></tr></thead>
        <tbody>${state.students.map(s => {
          const v = (state.scores[ex.id] || {})[s.id];
          const pct = v == null ? '' : Math.round((Number(v) / (ex.total || ex.totalMarks || 1)) * 100) + '%';
          return `<tr><td>${esc(s.name)}</td>
            <td><input type="number" min="0" max="${ex.total}" step="0.5" value="${v == null ? '' : v}" data-score="${s.id}" style="margin:0;padding:6px 4px;text-align:center"></td>
            <td>${ex.total || ex.totalMarks || 0}</td><td>${pct}</td></tr>`;
        }).join('')}</tbody>
      </table>`;
    $('#score-exam').addEventListener('change', (e) => { state._scoreExam = e.target.value; renderStudents(); });
    $$('[data-score]').forEach(inp => inp.addEventListener('change', () => {
      const sid = inp.dataset.score;
      const val = inp.value === '' ? null : Number(inp.value);
      state.scores[ex.id] = state.scores[ex.id] || {};
      if (val == null) delete state.scores[ex.id][sid];
      else state.scores[ex.id][sid] = val;
      save(); renderStudents();
    }));
  }

  if (!state.students.length) { st.innerHTML = ''; return; }
  st.innerHTML = `<h2>تقدّم الطلبة</h2>` + state.students.map(s => {
    const rows = state.papers.map(e => {
      const v = (state.scores[e.id] || {})[s.id];
      if (v == null) return '';
      const tot = e.total || e.totalMarks || 1;
      const pct = Math.round((Number(v) / tot) * 100);
      return `<tr><td>${esc(e.title)}</td><td>${v} / ${tot}</td>
        <td><div class="bar"><i style="width:${pct}%"></i></div></td><td>${pct}%</td></tr>`;
    }).filter(Boolean).join('');
    const all = state.papers.map(e => (state.scores[e.id] || {})[s.id]).filter(v => v != null);
    const avg = all.length ? Math.round(all.reduce((a, b) => a + Number(b), 0) / all.length) : null;
    return `<div style="margin-bottom:14px">
      <div class="row between"><strong>${esc(s.name)}</strong>
        <span class="muted">${avg != null ? 'متوسط الدرجات: ' + avg : 'لا درجات بعد'}</span></div>
      ${rows ? `<table class="students-table"><tbody>${rows}</tbody></table>` : ''}
    </div>`;
  }).join('');
}

function exportCSV() {
  if (!isPro()) { toast('تصدير CSV في نسخة Pro'); openPro(); return; }
  const lines = [['الطالب', 'الامتحان', 'التاريخ', 'الدرجة', 'من', 'النسبة']];
  for (const s of state.students) {
    for (const e of state.papers) {
      const v = (state.scores[e.id] || {})[s.id];
      if (v == null) continue;
      lines.push([s.name, e.title, e.date || (e.meta && e.meta.date) || '', v, e.total, Math.round((Number(v) / e.total) * 100) + '%']);
    }
  }
  if (lines.length === 1) { toast('لا توجد درجات لتصديرها'); return; }
  const csv = lines.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const body = new TextEncoder().encode(csv);
  const bytes = new Uint8Array(body.length + 3);
  bytes[0] = 0xEF; bytes[1] = 0xBB; bytes[2] = 0xBF;  // BOM ليفتح Excel العربي بشكل صحيح
  bytes.set(body, 3);
  const blob = new Blob([bytes], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'درجات-ورقة.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/* -------------------------------- PDF -------------------------------- */
/* بعض ملفات PDF العربية تُستخرج حرفًا حرفًا بترتيب بصري معكوس. */
function fixGlyphSplit(text) {
  const PRES = /[\uFE70-\uFEFF]/;
  const AR = /[\u0621-\u064A\u0671-\u06D3\uFE70-\uFEFF]/;
  const isGlyph = (t) => /^[\u0621-\u064A\u0671-\u06D3\uFE70-\uFEFF]$/.test(t);
  return String(text).split('\n').map((line) => {
    const toks = line.split(/\s+/).filter(Boolean);
    if (toks.length < 2) return line;
    const pres = toks.filter((t) => PRES.test(t)).length;
    const singles = toks.filter(isGlyph).length;
    if (pres / toks.length > 0.3) {
      return toks.slice().reverse().map((t) => {
        if (!AR.test(t)) return t;
        return Array.from(t).reverse().join('').normalize('NFKC');
      }).join(' ');
    }
    if (singles / toks.length > 0.35) {
      const rev = toks.slice().reverse();
      const out = [];
      let run = [];
      const flush = () => { if (run.length) { out.push(run.join('').normalize('NFKC')); run = []; } };
      for (const t of rev) { if (isGlyph(t)) run.push(t); else { flush(); out.push(t); } }
      flush();
      return out.join(' ');
    }
    return line;
  }).join('\n');
}

async function importPDF(file) {
  try {
    toast('جاري قراءة الملف...', 4000);
    const pdfjs = await import('./vendor/pdf.min.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdf.worker.min.mjs', import.meta.url).href;
    const buf = await file.arrayBuffer();
    const doc = await pdfjs.getDocument({ data: buf }).promise;
    let out = '';
    for (let p = 1; p <= Math.min(doc.numPages, 40); p++) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      let lastY = null, line = '', prevX = null, prevW = 0, prevH = 10;
      for (const item of content.items) {
        const tr = item.transform || [1, 0, 0, 1, 0, 0];
        const x = tr[4], y = tr[5];
        const h = Math.abs(tr[3]) || item.height || 10;
        if (lastY != null && Math.abs(y - lastY) > Math.max(3, h * 0.4)) {
          out += line.trim() + '\n'; line = ''; prevX = null;
        }
        if (prevX != null) {
          // فاصل أكبر من المعتاد بين الحروف = مسافة بين كلمتين
          const gap = x - (prevX + prevW);
          if (gap > h * 0.18) line += ' ';
        }
        line += item.str;
        prevX = x; prevW = item.width || 0; prevH = h; lastY = y;
      }
      out += line.trim() + '\n\n';
    }
    const text = fixGlyphSplit(out).replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
    if (text.length < 40) { toast('لم أجد نصًا في هذا الملف (قد يكون صورة)'); return; }
    state.lesson.text = text;
    $('#lesson-text').value = text;
    save(); renderLessonStats();
    toast('تم استيراد النص — راجعه ثم اضغط تحليل');
  } catch (e) {
    console.error(e);
    toast('تعذّر قراءة ملف PDF');
  }
}

/* -------------------------------- Pro -------------------------------- */
function renderContact() {
  const host = $('#contact-actions');
  if (!host) return;
  const msg = 'أريد مفتاح تفعيل نسخة Pro من تطبيق ورقة';
  const links = [];
  if (CONTACT.whatsapp) {
    links.push(`<a class="ghost" style="text-decoration:none;display:inline-block" target="_blank" rel="noopener"
      href="https://wa.me/${encodeURIComponent(CONTACT.whatsapp)}?text=${encodeURIComponent(msg)}">اطلب مفتاحًا على واتساب</a>`);
  }
  if (CONTACT.email) {
    links.push(`<a class="ghost" style="text-decoration:none;display:inline-block"
      href="mailto:${encodeURIComponent(CONTACT.email)}?subject=${encodeURIComponent('طلب مفتاح ورقة Pro')}&body=${encodeURIComponent(msg)}">اطلب مفتاحًا بالبريد</a>`);
  }
  host.innerHTML = links.length ? links.join('') : '<span class="muted">اطلب المفتاح ممن أعطاك التطبيق.</span>';
}

function openPro() { $('#pro-modal').hidden = false; $('#license-input').value = state.license || ''; renderContact(); }
function closePro() { $('#pro-modal').hidden = true; }

/* ------------------------------ الأحداث ------------------------------ */
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-action]');
  const v = e.target.closest('#tabs button');
  if (v) { showView(v.dataset.view); return; }
  if (!t) return;
  const a = t.dataset.action;
  if (a === 'open-pro') openPro();
  else if (a === 'close-pro') closePro();
  else if (a === 'activate') {
    const key = $('#license-input').value.trim();
    if (validateLicenseKey(key)) {
      state.license = key.toUpperCase(); save();
      $('#license-msg').textContent = 'تم التفعيل. شكرًا لك.';
      toast('نسخة Pro مفعّلة');
      setTimeout(() => { closePro(); if (state.exam) renderPaper(); }, 700);
    } else {
      $('#license-msg').textContent = 'المفتاح غير صحيح. تأكد من الصيغة XXXX-XXXX-XXXX.';
    }
  }
  else if (a === 'analyze') {
    const text = $('#lesson-text').value;
    state.lesson.text = text; save(); renderLessonStats();
    const s = parseDoc(text).stats;
    if (!text.trim()) toast('الصق نص الدرس أولًا');
    else toast(`${s.words} كلمة و${s.sentences} جملة — اضبط الإعدادات ثم ولّد`);
  }
  else if (a === 'sample') {
    const idx = (state._sampleIdx = ((state._sampleIdx ?? -1) + 1) % SAMPLES.length);
    $('#lesson-text').value = SAMPLES[idx];
    state.lesson.text = SAMPLES[idx]; save(); renderLessonStats();
  }
  else if (a === 'clear-lesson') {
    $('#lesson-text').value = ''; state.lesson.text = ''; save(); renderLessonStats();
  }
  else if (a === 'generate') doGenerate(0);
  else if (a === 'regenerate') { doGenerate(1); }
  else if (a === 'goto-paper') { if (!state.exam) { toast('ولّد الأسئلة أولًا'); return; } showView('paper'); }
  else if (a === 'from-paper') {
    if (!state.exam) { toast('ولّد الأسئلة أولًا'); return; }
    const others = state.papers.filter(p => p.id !== state.currentPaperId);
    if (!others.length) { toast('لا توجد ورقات سابقة — اعمل ورقة أخرى أولًا'); return; }
    appendFromPaper(others[0].id);
  }
  else if (a === 'add-q') {
    if (!state.exam) { toast('ولّد الأسئلة أولًا'); return; }
    state.exam.questions.push({
      type: 'short', stem: 'اكتب السؤال هنا', answer: '', source: '', options: [],
      marks: 1, number: state.exam.questions.length + 1, id: 'q' + uid()
    });
    save(); renderQuestions();
  }
  else if (a === 'print') {
    if (!state.exam) { toast('لا توجد ورقة'); return; }
    renderPaper();
    document.fonts.ready.then(() => window.print());
  }
  else if (a === 'toggle-key') { state.showKey = !state.showKey; save(); renderPaper(); }
  else if (a === 'add-student') {
    const name = $('#student-name').value.trim();
    if (!name) { toast('اكتب اسم الطالب'); return; }
    state.students.push({ id: uid(), name });
    $('#student-name').value = ''; save(); renderStudents();
  }
  else if (a === 'export-csv') exportCSV();
  else if (a === 'dup-paper') {
    if (!state.exam) { toast('لا توجد ورقة'); return; }
    savePaper(state.exam);
    duplicatePaper(state.currentPaperId);
  }
  else if (a === 'merge') {
    const ids = $$('[data-pick]').filter(i => i.checked).map(i => i.dataset.pick);
    mergePapers(ids);
  }
  else if (a === 'auto-counts') {
    if (!state.lesson.text.trim()) { toast('الصق نص الدرس أولًا'); return; }
    const res = generateExam(state.lesson.text, {
      counts: { mcq: 30, tf: 30, blank: 30, short: 30 },
      difficulty: state.settings.difficulty, totalMarks: 20, seed: 3
    });
    const c = {};
    Object.entries(res.diagnostics).forEach(([k, d]) => { c[k] = d.produced; });
    state.settings.counts = c; save(); renderCounters(); renderCapacity();
    toast('عدد يناسب حجم نصك');
  }
});

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-paper-act]');
  if (!b) return;
  const id = b.dataset.id;
  if (b.dataset.paperAct === 'open') openPaper(id);
  else if (b.dataset.paperAct === 'dup') duplicatePaper(id);
  else if (b.dataset.paperAct === 'del') {
    if (confirm('حذف هذه الورقة؟')) {
      state.papers = state.papers.filter(p => p.id !== id);
      delete state.scores[id];
      save(); renderPapers();
    }
  }
});

document.addEventListener('input', (e) => {
  const id = e.target.id;
  const map = { 's-centre': 'centre', 's-teacher': 'teacher', 's-subject': 'subject', 's-grade': 'grade', 's-title': 'title', 's-duration': 'duration', 's-date': 'date' };
  if (map[id]) { state.settings[map[id]] = e.target.value; save(); }
  if (id === 's-marks') { state.settings.totalMarks = Number(e.target.value) || 20; save(); }
  if (id === 'lesson-text') { state.lesson.text = e.target.value; }
});

$('#lesson-text').addEventListener('change', () => { state.lesson.text = $('#lesson-text').value; save(); renderLessonStats(); });
$('#pdf-input').addEventListener('change', (e) => { if (e.target.files[0]) importPDF(e.target.files[0]); e.target.value = ''; });

$('#difficulty').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-diff]');
  if (!b) return;
  state.settings.difficulty = b.dataset.diff; save(); fillSettings();
});

/* -------------------------------- بدء -------------------------------- */
if (!state.lesson.text) state.lesson.text = SAMPLES[0];
$('#lesson-text').value = state.lesson.text || '';
renderLessonStats();
if (isPro()) $('#pro-btn').textContent = 'نسخة Pro ✓';
showView(state.view || 'lesson');

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
