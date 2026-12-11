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

/* صيغة الجمع العربية: forms = [مفرد، مثنى، ٣-١٠، ١١+] */
function arPlural(n, forms) {
  n = Number(n) || 0;
  if (n === 1) return forms[0];
  if (n === 2) return forms[1];
  if (n >= 3 && n <= 10) return n + ' ' + forms[2];
  return n + ' ' + forms[3];
}
/* تاريخ أو رقم لاتيني داخل نص عربي: عزله يمنع انقلاب الترتيب */
const dt = (s) => `<span class="dt">${esc(s)}</span>`;
/* عنوان الورقة كما يظهر في الواجهة (بلا تاريخ مكرر) */
function displayTitle(p) {
  const m = p.meta || {};
  const t = (m.title || '').trim();
  const main = t || [m.subject, m.grade].filter(Boolean).join(' — ') || 'ورقة';
  const sub = (t ? [m.subject, m.grade, m.teacher] : [m.teacher]).filter(Boolean).map(esc).join(' · ');
  return { main: esc(main), sub };
}
const Q_WORD = (n) => arPlural(n, ['سؤال واحد', 'سؤالان', 'أسئلة', 'سؤالًا']);
const M_WORD = (n) => arPlural(n, ['درجة', 'درجتان', 'درجات', 'درجة']);
const G_WORD = (n) => arPlural(n, ['درجة مسجّلة', 'درجتان مسجلتان', 'درجات مسجّلة', 'درجة مسجّلة']);
const P_WORD = (n) => arPlural(n, ['ورقة واحدة', 'ورقتان', 'ورقات', 'ورقة']);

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
const VIEW_META = {
  dashboard: ['الرئيسية', 'كل ورقاتك وطلبتك في مكان واحد'],
  lesson: ['نص الدرس', 'الخطوة ١ من ٣ — الصق الدرس الذي ستُبنى منه الورقة'],
  settings: ['البيانات والعدد', 'الخطوة ٢ من ٣ — ترويسة الورقة وعدد الأسئلة'],
  questions: ['الأسئلة', 'الخطوة ٣ من ٣ — راجع كل سؤال قبل الطباعة'],
  paper: ['الورقة', 'معاينة الطباعة ونموذج الإجابة'],
  papers: ['الورقات', 'كل ورقة حفظتها على هذا الجهاز'],
  students: ['الطلبة', 'سجل الدرجات وتقدّم كل طالب']
};

function showView(v) {
  if (!VIEW_META[v]) v = 'dashboard';
  state.view = v; save();
  $$('.view').forEach(s => { s.hidden = s.dataset.view !== v; });
  $$('#tabs button').forEach(b => b.classList.toggle('active', b.dataset.view === v));
  const meta = VIEW_META[v];
  const tEl = $('#page-title'), sEl = $('#page-sub');
  if (tEl) tEl.textContent = meta[0];
  if (sEl) sEl.textContent = meta[1];
  if (v === 'dashboard') renderDashboard();
  if (v === 'questions') renderQuestions();
  if (v === 'paper') renderPaper();
  if (v === 'students') renderStudents();
  if (v === 'papers') renderPapers();
  if (v === 'settings') { fillSettings(); renderCapacity(); }
  if (v === 'lesson') renderLessonStats();
  renderRail();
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
  if (host) {
    if (!state.lesson.text.trim()) {
      host.innerHTML = '<span class="warn">لم تلصق نص الدرس بعد</span>';
    } else {
      const parts = [`<span>إجمالي الأسئلة: ${total}</span>`];
      if (!isPro()) parts.push(`<span class="warn">${canCreate() ? 'المجاني: ورقة واحدة كاملة — جرّبها بكل المزايا' : 'استخدمت الورقة المجانية — فعّل Pro لعمل المزيد'}</span>`);
      host.innerHTML = parts.join('');
    }
  }
  renderRail();
}

/* ملخص الورقة في الشريط الجانبي لخطوات الإنشاء */
function renderRail() {
  const c = state.settings.counts || {};
  const total = Object.values(c).reduce((a, b) => a + Number(b || 0), 0);
  const diff = { easy: 'سهل', medium: 'متوسط', hard: 'متقدم' }[state.settings.difficulty] || 'متوسط';
  const marks = Number(state.settings.totalMarks) || 20;
  const rows = TYPES.map(([k, label]) =>
    `<div class="rail-row"><span>${label}</span><b>${Number(c[k] || 0)}</b></div>`).join('');
  const html = `${rows}
    <div class="rail-row"><span>الصعوبة</span><b>${diff}</b></div>
    <div class="rail-row"><span>الدرجة النهائية</span><b>${marks}</b></div>
    <div class="rail-total"><span>إجمالي الأسئلة</span><b class="num">${total}</b></div>
    ${state.lesson.text.trim() ? '' : '<p class="tiny" style="margin:8px 0 0;color:var(--amber)">لم تلصق نص الدرس بعد</p>'}`;
  $$('.js-rail').forEach(el => { el.innerHTML = html; });
}

/* ------------------------------ الرئيسية ------------------------------ */
function dashNumbers() {
  const papers = state.papers || [];
  const qCount = papers.reduce((a, p) => a + ((p.questions || []).length), 0);
  const students = state.students || [];
  let vals = [], entries = 0;
  papers.forEach(p => {
    const sc = state.scores[p.id] || {};
    Object.values(sc).forEach(v => {
      if (v == null) return;
      entries++;
      const tot = p.total || p.totalMarks || 0;
      if (tot) vals.push((Number(v) / tot) * 100);
    });
  });
  const avg = vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
  const week = Date.now() - 7 * 24 * 3600 * 1000;
  const thisWeek = papers.filter(p => p.createdAt && new Date(p.createdAt).getTime() >= week).length;
  const awaiting = papers.filter(p => (p.questions || []).length && !Object.keys(state.scores[p.id] || {}).length).length;
  return { papers: papers.length, qCount, students: students.length, avg, entries, thisWeek, awaiting };
}

function paperStatus(p) {
  const n = (p.questions || []).length;
  const graded = Object.keys(state.scores[p.id] || {}).length;
  if (graded) return '<span class="chip green"><i class="dot"></i>مصححة</span>';
  if (n) return '<span class="chip blue"><i class="dot"></i>جاهزة</span>';
  return '<span class="chip amber"><i class="dot"></i>مسودة</span>';
}

function renderDashboard() {
  const n = dashNumbers();
  const hour = new Date().getHours();
  const teacher = (state.settings.teacher || '').trim();
  const name = teacher ? (/^(أ\.|م\.|د\.)/.test(teacher) ? teacher : 'أ. ' + teacher) : '';
  const hello = (hour < 12 ? 'صباح الخير' : 'مساء الخير') + (name ? '، ' + esc(name) : '');
  const lead = n.papers
    ? `عندك ${P_WORD(n.papers)} و${arPlural(n.students, ['طالب واحد', 'طالبان', 'طلبة', 'طالبًا'])} في السجل`
    : 'لم تُنشئ أي ورقة بعد. ابدأ من درسك.';

  const top = $('#dash-top');
  if (top) {
    top.innerHTML = `
      <div class="greet">
        <div class="greet-av">${name
          ? esc(name.replace(/^(أ\.|م\.|د\.)\s*/, '').charAt(0) || 'م')
          : '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8.5" r="3.6"/><path d="M4.5 20.5c0-3.9 3.4-6.5 7.5-6.5s7.5 2.6 7.5 6.5"/></svg>'}</div>
        <div>
          <div class="greet-hi">${hello}</div>
          <div class="tiny">${lead}</div>
        </div>
      </div>
      <div class="hero">
        <div style="position:relative;z-index:1">
          <h2>أنشئ ورقة امتحانك في دقيقة</h2>
          <p>الصق نص الدرس، اختر عدد الأسئلة، واطبع ورقة A4 بترويسة المركز ومعها نموذج إجابة.</p>
          <button class="btn hero-btn" data-action="go-create">
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>
            <span>ابدأ الآن</span>
          </button>
        </div>
        <svg class="hero-art" viewBox="0 0 168 132" fill="none" aria-hidden="true">
          <rect x="34" y="8" width="96" height="120" rx="8" fill="#ffffff" opacity=".22"/>
          <rect x="46" y="22" width="72" height="7" rx="3.5" fill="#ffffff" opacity=".55"/>
          <rect x="46" y="40" width="52" height="5" rx="2.5" fill="#ffffff" opacity=".35"/>
          <rect x="46" y="54" width="62" height="5" rx="2.5" fill="#ffffff" opacity=".35"/>
          <rect x="46" y="68" width="44" height="5" rx="2.5" fill="#ffffff" opacity=".35"/>
          <circle cx="112" cy="96" r="24" fill="#ffffff" opacity=".28"/>
          <path d="m102 96 7 7 14-15" stroke="#ffffff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" opacity=".9"/>
        </svg>
      </div>`;
  }

  const kpis = $('#dash-kpis');
  if (kpis) {
    kpis.innerHTML = `
      <div class="kpi k-blue">
        <div class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/></svg></div>
        <div class="v num">${n.thisWeek}</div>
        <div class="s">${n.thisWeek === 0
          ? 'لا ورقات هذا الأسبوع'
          : arPlural(n.thisWeek, ['ورقة واحدة هذا الأسبوع', 'ورقتان هذا الأسبوع', 'ورقات هذا الأسبوع', 'ورقة هذا الأسبوع'])}</div>
      </div>
      <div class="kpi k-mint">
        <div class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M2.5 20c0-3.3 2.9-5.5 6.5-5.5s6.5 2.2 6.5 5.5"/><path d="M17 5.2a3 3 0 0 1 0 5.6"/></svg></div>
        <div class="v num">${n.students}</div>
        <div class="s">الطلبة<br>${n.students ? 'في سجل الدرجات' : 'أضف طلبتك'}</div>
      </div>
      <div class="kpi k-lilac">
        <div class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19V9"/><path d="M10 19V5"/><path d="M16 19v-7"/><path d="M21 19H3"/></svg></div>
        <div class="v num">${n.avg == null ? '<span style="font-size:15px;font-weight:500">لا درجات</span>' : n.avg + '<small>%</small>'}</div>
        <div class="s">متوسط الدرجات<br>${n.entries ? G_WORD(n.entries) : 'سجّل أول درجة من «الطلبة»'}</div>
      </div>
      <div class="kpi k-amber">
        <div class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 1.8"/></svg></div>
        <div class="v num">${n.awaiting}</div>
        <div class="s">تنتظر التصحيح<br>${n.awaiting ? 'ورقة بلا درجات مسجّلة' : (n.papers ? 'كل الورقات مصحّحة' : 'لا ورقات بعد')}</div>
      </div>`;
  }

  const quick = $('#dash-quick');
  if (quick) {
    quick.innerHTML = `
      <h3 class="sec-t">أدوات سريعة</h3>
      <div class="qa-grid">
        <button class="qa" data-action="go-create">
          <span class="qa-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5"/><path d="M12 12v5M9.5 14.5h5"/></svg></span>
          <span class="qa-l">امتحان جديد</span>
        </button>
        <button class="qa green" data-action="goto-papers">
          <span class="qa-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/></svg></span>
          <span class="qa-l">ورقاتي المحفوظة</span>
        </button>
        <button class="qa violet" data-action="goto-students">
          <span class="qa-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M2.5 20c0-3.3 2.9-5.5 6.5-5.5s6.5 2.2 6.5 5.5"/><path d="M17 5.2a3 3 0 0 1 0 5.6"/><path d="M19 14.6c1.8.7 2.9 2 2.9 3.9"/></svg></span>
          <span class="qa-l">الطلبة والدرجات</span>
        </button>
        <button class="qa" data-action="goto-paper">
          <span class="qa-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 15h12v6H6z"/></svg></span>
          <span class="qa-l">معاينة وطباعة</span>
        </button>
        <button class="qa amber" data-action="import-pdf">
          <span class="qa-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg></span>
          <span class="qa-l">استيراد درس PDF</span>
        </button>
        <button class="qa green" data-action="try-sample">
          <span class="qa-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v18H6.5A2.5 2.5 0 0 1 4 18.5Z"/><path d="M8 7h7M8 11h5"/></svg></span>
          <span class="qa-l">درس تجريبي</span>
        </button>
      </div>`;
  }

  const body = $('#dash-body');
  if (!body) return;
  const papers = state.papers || [];

  const rows = papers.slice(0, 5).map(p => {
    const t = displayTitle(p);
    return `
    <tr data-dash-paper="${p.id}">
      <td class="c-title"><div class="t-title">${t.main}</div><div class="t-sub">${t.sub ? t.sub + ' · ' : ''}${Q_WORD((p.questions || []).length)}</div></td>
      <td class="c-hide num">${dt(p.date || '')}</td>
      <td class="c-status">${paperStatus(p)}</td>
      <td class="c-act"><button class="btn ghost sm" data-paper-act="open" data-id="${p.id}">فتح</button></td>
    </tr>`;
  }).join('');

  const topStudents = (state.students || []).map(s => {
    const pcts = papers.map(p => {
      const v = (state.scores[p.id] || {})[s.id];
      const tot = p.total || p.totalMarks || 0;
      return (v == null || !tot) ? null : (Number(v) / tot) * 100;
    }).filter(v => v != null);
    const avg = pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : null;
    return { s, avg, n: pcts.length };
  }).sort((a, b) => (b.avg == null ? -1 : b.avg) - (a.avg == null ? -1 : a.avg)).slice(0, 4);

  const studentsHtml = topStudents.length
    ? topStudents.map(({ s, avg, n }) => `
      <div class="row between" style="padding:8px 0;border-bottom:1px dashed var(--line)">
        <div style="min-width:0">
          <div style="font-size:13.5px;font-weight:500">${esc(s.name)}</div>
          <div class="tiny">${n ? G_WORD(n) : 'لا درجات بعد'}</div>
        </div>
        <div class="row gap-sm" style="flex:none">
          <div class="bar" style="width:56px"><i style="width:${avg == null ? 0 : Math.min(100, avg)}%"></i></div>
          <b class="num" style="font-size:12.5px;min-width:34px;text-align:end">${avg == null ? 'لا درجات' : avg + '%'}</b>
        </div>
      </div>`).join('')
    : '<p class="empty" style="padding:16px 0">لا طلبة بعد. أضف طلبتك من «الطلبة والدرجات».</p>';

  body.innerHTML = `
    <div class="dash-grid">
      <div class="panel">
        <div class="panel-head">
          <h2>أحدث الورقات</h2>
          <button class="btn ghost sm" data-action="goto-papers">كل الورقات</button>
        </div>
        ${rows ? `<table class="tbl resp"><tbody>${rows}</tbody></table>`
          : '<p class="empty"><b>لا ورقات بعد</b>اضغط «ابدأ الآن» فوق وستُحفظ ورقتك هنا تلقائيًا.</p>'}
        <div class="panel-foot row between wrap gap">
          <span class="tiny">الورقة تُحفظ تلقائيًا عند كل تعديل</span>
          <button class="btn primary sm" data-action="go-create">ورقة جديدة</button>
        </div>
      </div>
      <div class="stack">
        <div class="panel">
          <div class="panel-head"><h2>الطلبة</h2><button class="btn ghost sm" data-action="goto-students">السجل</button></div>
          <div class="panel-body" style="padding:6px 18px 12px">${studentsHtml}</div>
        </div>
        ${isPro() ? `
        <div class="card flat">
          <h3 style="font-size:13.5px;margin-bottom:5px">الورقة المطبوعة هي المنتج</h3>
          <p class="muted" style="margin:0;font-size:12.5px">كل ورقة تُطبع بترويسة المركز والمادة والمدة والدرجة، وبعدها نموذج إجابة في صفحة منفصلة.</p>
        </div>` : `
        <div class="pro-banner">
          <div>
            <b>نسخة Pro — دفعة واحدة</b>
            <span>ورقات بلا حد، بلا علامة مائية، وتصدير درجات CSV.</span>
          </div>
          <button class="btn sm" data-action="open-pro">اطلب مفتاحك</button>
        </div>`}
      </div>
    </div>`;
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
function qHeadHTML(exam) {
  const total = exam.questions.reduce((s, q) => s + Number(q.marks || 0), 0);
  const bits = [exam.meta && exam.meta.subject, exam.meta && exam.meta.grade].filter(Boolean).map(esc);
  const sub = bits.join(' · ') + (exam.meta && exam.meta.date ? (bits.length ? ' · ' : '') + dt(exam.meta.date) : '');
  return `<div class="row wrap between gap">
      <div><strong class="num" style="font-size:17px">${Q_WORD(exam.questions.length)}</strong>
        <span class="muted">·</span> <strong class="num" style="font-size:17px">${M_WORD(total)}</strong></div>
      <div class="muted">${sub}</div>
    </div>`;
}

function renderQuestions() {
  const host = $('#q-list');
  const head = $('#q-head');
  const chips = $('#q-chips');
  const exam = state.exam;
  if (!exam || !exam.questions.length) {
    if (head) head.innerHTML = '<p class="empty" style="padding:10px"><b>لا توجد أسئلة بعد</b>الصق درسك ثم اضغط «ولّد الأسئلة».</p>';
    if (host) host.innerHTML = '';
    if (chips) chips.innerHTML = '';
    paintPreview();
    return;
  }
  if (head) head.innerHTML = qHeadHTML(exam);
  if (host) {
    host.innerHTML = exam.questions.map((q, i) => qCard(q, i)).join('');
    $$('.qcard', host).forEach(card => bindQCard(card, exam));
  }
  if (chips) {
    chips.innerHTML = exam.questions.map((q, i) =>
      `<button class="qchip ${q.type}" data-chip="${i}" title="${TYPE_NAME[q.type]}">${i + 1}</button>`).join('');
  }
  paintPreview();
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
  return `<div class="qcard" data-i="${i}" id="q-${i}">
    <div class="qh">
      <span class="badge num">${i + 1}</span>
      <span class="badge">${TYPE_NAME[q.type]}</span>
      <span class="badge mk"><input class="marks" type="number" min="0.5" step="0.5" value="${q.marks}" data-marks aria-label="الدرجة"> درجة</span>
      <span class="spacer"></span>
      <button class="btn ghost icon" data-act="up" title="حرّك لأعلى" aria-label="حرّك لأعلى">↑</button>
      <button class="btn ghost icon" data-act="down" title="حرّك لأسفل" aria-label="حرّك لأسفل">↓</button>
      <button class="btn ghost sm" data-act="flip" title="اعكس الإجابة">عكس</button>
      <button class="btn danger sm" data-act="del">حذف</button>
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
    const head = $('#q-head');
    if (head) head.innerHTML = qHeadHTML(exam);
    paintPreview();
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
  if (!host) return;
  if (!state.papers.length) {
    host.innerHTML = '<p class="empty"><b>لا توجد ورقات محفوظة بعد</b>ابدأ بورقة من درسك وستُحفظ هنا تلقائيًا.</p>';
    return;
  }
  host.innerHTML = `<table class="tbl resp"><thead><tr>
      <th style="width:34px"></th><th>العنوان</th><th>الأسئلة والدرجة</th><th class="num">التاريخ</th><th>الحالة</th><th></th>
    </tr></thead><tbody>${state.papers.map(p => {
      const n = (p.questions || []).length;
      const sub = (p.meta && p.meta.teacher) ? esc(p.meta.teacher) : (n ? 'ورقة من درس' : 'لم تُولد بعد');
      const t = displayTitle(p);
      return `<tr data-paper="${p.id}">
        <td class="c-pick"><input class="pick" type="checkbox" data-pick="${p.id}" aria-label="اختر الورقة"></td>
        <td class="c-title"><div class="t-title">${t.main}</div><div class="t-sub">${t.sub || sub}</div></td>
        <td class="c-meta num">${Q_WORD(n)} · ${M_WORD(p.total || 0)}</td>
        <td class="c-hide num">${dt(p.date || '')}</td>
        <td class="c-status">${paperStatus(p)}</td>
        <td class="c-act">
          <button class="btn ghost sm" data-paper-act="open" data-id="${p.id}">فتح</button>
          <button class="btn ghost sm" data-paper-act="dup" data-id="${p.id}">نسخ</button>
          <button class="btn danger sm" data-paper-act="del" data-id="${p.id}">حذف</button>
        </td></tr>`;
    }).join('')}</tbody></table>`;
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
function paperHTMLString() {
  const exam = state.exam;
  if (!exam || !exam.questions.length) return '';
  const meta = { ...exam.meta, ...currentMeta(), watermark: !isPro() };
  const body = paperBody(exam, meta);
  // النموذج يظهر دائمًا في الطباعة إن كان مفعّلًا
  return state.showKey ? body : body.split('<div class="sheet pagebreak">')[0];
}

function fitPaper(host) {
  if (!host) return;
  const paper = host.querySelector('.exam-paper');
  const wrap = host.querySelector('.paper-scale');
  if (!paper || !wrap) return;
  const canvas = host.closest('.preview-canvas') || host.closest('.paper-host') || host;
  const avail = canvas.clientWidth - 26;
  if (avail < 80) return;               // مخفي أو ضيق جدًا: لا نُصغّر
  const w = paper.offsetWidth || 794;
  if (!w) return;
  const s = Math.min(1, Math.max(avail / w, 0.52));
  paper.style.transform = `scale(${s})`;
  paper.style.transformOrigin = 'top center';
  paper.style.margin = '0 auto';
  wrap.style.height = (paper.offsetHeight * s) + 'px';
  wrap.style.width = '100%';
}

function paintPreview() {
  const host = $('#editor-paper');
  if (!host) return;
  const html = paperHTMLString();
  if (!html) {
    host.innerHTML = '<p class="empty" style="padding:24px">لا توجد ورقة بعد.</p>';
    return;
  }
  host.innerHTML = `<div class="paper-scale"><div class="exam-paper">${html}</div></div>`;
  requestAnimationFrame(() => fitPaper(host));
  const note = $('#editor-note');
  if (note) note.textContent = `معاينة مباشرة · ${(state.exam.questions || []).length} سؤال`;
}

function renderPaper() {
  const host = $('#paper-host');
  const html = paperHTMLString();
  if (!html) {
    if (host) host.innerHTML = '<p class="empty"><b>لا توجد ورقة بعد</b>ولّد الأسئلة أولًا ثم ارجع إلى هنا.</p>';
    $('#print-area').innerHTML = '';
    paintPreview();
    return;
  }
  if (host) {
    host.innerHTML = `<div class="paper-scale"><div class="exam-paper">${html}</div></div>`;
    requestAnimationFrame(() => fitPaper(host));
  }
  $('#print-area').innerHTML = `<div class="exam-paper">${html}</div>`;
  const note = $('#paper-note');
  if (note) note.textContent = isPro() ? 'نسخة Pro' : 'نسخة مجانية — علامة مائية';
  const tk = $('[data-action="toggle-key"]');
  if (tk) tk.textContent = state.showKey ? 'إخفاء نموذج الإجابة' : 'إظهار نموذج الإجابة';
  paintPreview();
}

/* ------------------------------ الطلبة ------------------------------ */
function renderStudents() {
  const sc = $('#scores-card');
  const st = $('#students-card');
  if (!sc || !st) return;
  if (!state.students.length) {
    sc.innerHTML = '<p class="empty"><b>أضف طالبًا أولًا</b>اكتب اسمه في الأعلى واضغط «إضافة طالب».</p>';
  } else if (!state.papers.length) {
    sc.innerHTML = '<p class="empty"><b>لا توجد ورقة بعد</b>ولّد ورقة امتحان أولًا لتسجيل الدرجات.</p>';
  } else {
    const examId = state._scoreExam || state.papers[0].id;
    const ex = state.papers.find(e => e.id === examId) || state.papers[0];
    const filled = Object.values(state.scores[ex.id] || {}).filter(v => v != null);
    const avg = filled.length ? Math.round(filled.reduce((a, b) => a + Number(b), 0) / filled.length) : null;
    sc.innerHTML = `
      <div class="panel-head">
        <div><h2>تسجيل الدرجات</h2>
          <p class="tiny" style="margin:2px 0 0">الدرجات المسجّلة: ${filled.length} من ${state.students.length}</p></div>
        <span class="chip grey">${avg == null ? 'لا درجات مسجّلة بعد' : 'المتوسط: <b class="num" style="margin-inline-start:3px">' + dt(avg + ' / ' + (ex.total || 0)) + '</b>'}</span>
      </div>
      <div class="panel-body">
        <div class="row wrap between gap" style="margin-bottom:14px">
          <label class="fld" style="margin:0;flex:1;min-width:240px;max-width:420px">الامتحان
            <select id="score-exam">${state.papers.map(e => `<option value="${e.id}" ${e.id === ex.id ? 'selected' : ''}>${displayTitle(e).main} — من ${e.total}</option>`).join('')}</select>
          </label>
          <span class="tiny">اختر الورقة ثم اكتب درجة كل طالب</span>
        </div>
        <table class="students-table tbl resp">
          <thead><tr><th>الطالب</th><th class="num" style="width:100px">الدرجة</th><th class="num" style="width:60px">من</th><th style="width:140px">النسبة</th></tr></thead>
          <tbody>${state.students.map(s => {
            const v = (state.scores[ex.id] || {})[s.id];
            const pct = v == null ? null : Math.round((Number(v) / (ex.total || ex.totalMarks || 1)) * 100);
            return `<tr><td class="c-title">${esc(s.name)}</td>
              <td class="c-meta"><input type="number" min="0" max="${ex.total}" step="0.5" value="${v == null ? '' : v}" data-score="${s.id}" style="margin:0;padding:6px 4px;text-align:center"></td>
              <td class="c-hide num">${ex.total || ex.totalMarks || 0}</td>
              <td class="c-status"><div class="row gap-sm"><div class="bar" style="flex:1"><i style="width:${pct == null ? 0 : Math.min(100, pct)}%"></i></div><span class="num tiny">${pct == null ? '—' : pct + '%'}</span></div></td></tr>`;
          }).join('')}</tbody>
        </table>
      </div>`;
    const sel = $('#score-exam');
    if (sel) sel.addEventListener('change', (e) => { state._scoreExam = e.target.value; renderStudents(); });
    $$('[data-score]').forEach(inp => inp.addEventListener('change', () => {
      const sid = inp.dataset.score;
      const val = inp.value === '' ? null : Number(inp.value);
      state.scores[ex.id] = state.scores[ex.id] || {};
      if (val == null) delete state.scores[ex.id][sid];
      else state.scores[ex.id][sid] = val;
      save(); renderStudents();
    }));
  }

  if (!state.students.length) { st.innerHTML = ''; st.style.display = 'none'; return; }
  st.style.display = '';
  st.innerHTML = `<div class="card-head"><div><h2>تقدّم الطلبة</h2>
      <p>درجة كل طالب في كل ورقة، والمتوسط عبر الورقات.</p></div></div>` +
    state.students.map(s => {
      const rows = state.papers.map(e => {
        const v = (state.scores[e.id] || {})[s.id];
        if (v == null) return '';
        const tot = e.total || e.totalMarks || 1;
        const pct = Math.round((Number(v) / tot) * 100);
        return `<tr><td class="c-title">${displayTitle(e).main}</td><td class="c-meta num">${dt(v + ' / ' + tot)}</td>
          <td class="c-hide" style="width:130px"><div class="bar"><i style="width:${pct}%"></i></div></td>
          <td class="c-status num" style="width:60px">${pct}%</td></tr>`;
      }).filter(Boolean).join('');
      const all = state.papers.map(e => (state.scores[e.id] || {})[s.id]).filter(v => v != null);
      const avg = all.length ? Math.round(all.reduce((a, b) => a + Number(b), 0) / all.length) : null;
      return `<div style="padding:12px 0;border-top:1px solid var(--line)">
        <div class="row between wrap gap">
          <strong>${esc(s.name)}</strong>
          <span class="muted">${avg != null ? 'متوسط الدرجات: ' + avg : 'لا درجات بعد'}</span>
        </div>
        ${rows ? `<table class="tbl resp" style="margin-top:8px"><tbody>${rows}</tbody></table>` : ''}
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
  const et = e.target.closest('#editor-tabs [data-etab]');
  if (et) {
    const ed = $('#editor');
    if (ed) {
      ed.dataset.etab = et.dataset.etab;
      $$('#editor-tabs button').forEach(b => b.classList.toggle('on', b.dataset.etab === et.dataset.etab));
      if (et.dataset.etab === 'p') requestAnimationFrame(() => fitPaper($('#editor-paper')));
    }
    return;
  }
  const chip = e.target.closest('[data-chip]');
  if (chip) {
    const ed = $('#editor');
    if (ed && ed.dataset.etab === 'p') {
      ed.dataset.etab = 'q';
      $$('#editor-tabs button').forEach(b => b.classList.toggle('on', b.dataset.etab === 'q'));
    }
    const card = document.getElementById('q-' + chip.dataset.chip);
    if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }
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
  else if (a === 'go-create') {
    showView('lesson');
    const ta = $('#lesson-text');
    if (ta) setTimeout(() => ta.focus(), 80);
  }
  else if (a === 'go-settings') {
    if (!state.lesson.text.trim()) { toast('الصق نص الدرس أولًا'); return; }
    showView('settings');
  }
  else if (a === 'go-lesson') showView('lesson');
  else if (a === 'import-pdf') { const pi = $('#pdf-input'); if (pi) pi.click(); }
  else if (a === 'try-sample') {
    const idx = (state._sampleIdx = ((state._sampleIdx ?? -1) + 1) % SAMPLES.length);
    state.lesson.text = SAMPLES[idx]; save(); renderLessonStats();
    const ta = $('#lesson-text'); if (ta) ta.value = SAMPLES[idx];
    showView('lesson');
  }
  else if (a === 'goto-papers') showView('papers');
  else if (a === 'goto-students') showView('students');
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
$('#pdf-input').addEventListener('change', (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  importPDF(f).then(() => { if (state.lesson.text.trim()) showView('lesson'); });
});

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
showView('dashboard');

window.addEventListener('resize', () => {
  ['#paper-host', '#editor-paper'].forEach(sel => { const el = $(sel); if (el) fitPaper(el); });
});
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => {
    ['#paper-host', '#editor-paper'].forEach(sel => { const el = $(sel); if (el) fitPaper(el); });
  });
}

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
        }
