{
const $ = (s, r = document) => r.querySelector(s), main = $('#main'), au = $('#au');
const esc = t => String(t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const NAMES = ["الفاتحة", "البقرة", "آل عمران", "النساء", "المائدة", "الأنعام", "الأعراف", "الأنفال", "التوبة", "يونس", "هود", "يوسف", "الرعد", "إبراهيم", "الحجر", "النحل", "الإسراء", "الكهف", "مريم", "طه", "الأنبياء", "الحج", "المؤمنون", "النور", "الفرقان", "الشعراء", "النمل", "القصص", "العنكبوت", "الروم", "لقمان", "السجدة", "الأحزاب", "سبأ", "فاطر", "يس", "الصافات", "ص", "الزمر", "غافر", "فصلت", "الشورى", "الزخرف", "الدخان", "الجاثية", "الأحقاف", "محمد", "الفتح", "الحجرات", "ق", "الذاريات", "الطور", "النجم", "القمر", "الرحمن", "الواقعة", "الحديد", "المجادلة", "الحشر", "الممتحنة", "الصف", "الجمعة", "المنافقون", "التغابن", "الطلاق", "التحريم", "الملك", "القلم", "الحاقة", "المعارج", "نوح", "الجن", "المزمل", "المدثر", "القيامة", "الإنسان", "المرسلات", "النبأ", "النازعات", "عبس", "التكوير", "الانفطار", "المطففين", "الانشقاق", "البروج", "الطارق", "الأعلى", "الغاشية", "الفجر", "البلد", "الشمس", "الليل", "الضحى", "الشرح", "التين", "العلق", "القدر", "البينة", "الزلزلة", "العاديات", "القارعة", "التكاثر", "العصر", "الهمزة", "الفيل", "قريش", "الماعون", "الكوثر", "الكافرون", "النصر", "المسد", "الإخلاص", "الفلق", "الناس"];
const STEP = [1, 3, 7, 14, 30, 60, 120];
const TABS = [['home', 'الرئيسية'], ['read', 'القراءة'], ['today', 'الحفظ'], ['review', 'المراجعة'], ['friends', 'الصحاب']];
const PARENT = { mushaf: 'today', tasmi: 'today', similar: 'review', settings: 'home' };
const tabs = () => TABS.filter(([k]) => S.use === 'read' ? k !== 'today' && k !== 'review' : S.use === 'hifz' ? k !== 'read' : true);
const hosted = !!window.claude;
const day = () => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
const date = n => new Date(n * 864e5).toLocaleDateString('ar-MA', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' });
const ar = n => String(n), end = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);

/* ---------- saved state ---------- */
const KEY = 'himma1';
let S = { name: '', target: 2, pace: 1, set: false, a: {}, log: {}, friends: [], at: 0, use: '', pages: {}, page: 1, khatma: 0, pgoal: 10, dark: false, taj: true, size: 1 };
try { S = { ...S, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
let remote = null, timer, savedOnline = false;
function save() {
  S.at = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {}
  clearTimeout(timer); timer = setTimeout(push, 1500);
}
let pushing = false;
async function push() {
  if (!remote || !S.at) return;
  if (pushing) { timer = setTimeout(push, 1000); return; }
  pushing = true;
  try { await remote.set({ at: S.at, j: JSON.stringify(S) }); savedOnline = true; } catch { savedOnline = false; }
  pushing = false;
}
async function connect() {
  if (!hosted) return;
  try {
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
    const id = db && user && await user.id(); if (!id) return;
    const ref = db.doc('data/users/' + id + '/state'), snap = await ref.get();
    if (!snap.exists && snap.metadata?.fromCache) return;
    if (snap.exists && snap.data().at > S.at) {
      S = { ...S, ...JSON.parse(snap.data().j) };
      try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {}
      if (tab !== 'tasmi') show(tab);
    }
    remote = ref; if (S.at > (snap.exists ? snap.data().at : 0)) push(); else savedOnline = snap.exists;
  } catch {}
}

/* ---------- mushaf ---------- */
let Q = [], first = [], pairs = null, BAS = '';
const tok = t => t.split(/[\s\u00a0]+/).filter(Boolean), isWord = w => Tasmi.words(w).length > 0;
const at = (s, a) => first[s] + a - 1, count = s => first[s + 1] - first[s];
const key = i => Q[i].s + ':' + Q[i].a, st = i => S.a[key(i)];
const ref = (i, j = i) => 'سورة ' + NAMES[Q[i].s - 1] + (i === j ? ' ' + ar(Q[i].a) : ' ' + ar(Q[i].a) + ' - ' + ar(Q[j].a));
function range(i, j) { const r = []; for (; i <= j; i++) r.push(i); return r; }
// Portions: a surah split at the mushaf's thumn marks; pace .5 halves each by word count.
function units(s) {
  const cut = [first[s]];
  for (let i = first[s] + 1; i < first[s + 1]; i++) if (Q[i].star) cut.push(i);
  const u = cut.map((c, k) => [c, (cut[k + 1] ?? first[s + 1]) - 1]);
  if (S.pace !== .5) return u;
  return u.flatMap(([i, j]) => {
    const n = range(i, j).map(k => Q[k].w.length), all = n.reduce((a, b) => a + b, 0); let sum = 0, best = i, gap = 1e9;
    for (let k = i; k < j; k++) { sum += n[k - i]; if (Math.abs(sum - all / 2) < gap) { gap = Math.abs(sum - all / 2); best = k; } }
    return i === j ? [[i, j]] : [[i, best], [best + 1, j]];
  });
}
const left = s => units(s).map(([i, j]) => range(i, j).filter(k => !st(k))).filter(x => x.length);
function wird() {
  let u = left(S.target);
  if (!u.length) { for (let k = 1; k <= 114 && !u.length; k++) { const s = (S.target + k - 1) % 114 + 1; u = left(s); if (u.length) S.target = s; } }
  if (!u.length) return null;
  const w = u[0]; let n = 1; while (n < w.length && w[n] === w[n - 1] + 1) n++;
  return [w[0], w[n - 1]];
}
const today = () => S.log[day()] || { u: 0, n: 0, r: 0, p: 0 };
const goal = () => S.pace === 2 ? 2 : 1;
function learned(s) { let n = 0; for (let i = first[s]; i < first[s + 1]; i++) if (st(i)) n++; return n; }
function streak() { let d = day(), n = 0; if (!S.log[d]) d--; while (S.log[d]) { n++; d--; } return n; }
function due() {
  const d = day(), out = []; let cur = null, n = 0;
  Q.forEach((q, i) => {
    const x = st(i); if (!x || x[1] > d) { cur = null; return; }
    if (cur && Q[cur[0]].s === q.s && n + q.w.length < 160) { cur[1] = i; n += q.w.length; }
    else { cur = [i, i]; n = q.w.length; out.push(cur); }
  });
  return out;
}
function know(i, lvl, spread) { if (!st(i)) S.a[key(i)] = [lvl, day() + spread, 0]; }
// errs: number of flagged words in the ayah
function grade(i, errs) {
  const x = st(i), d = day(), L = S.log[d] = { ...today() };
  if (!x) {
    if (errs > Math.max(1, Q[i].w.length * .1)) return false;
    S.a[key(i)] = [0, d + 1, errs ? 1 : 0]; L.n++; return true;
  }
  L.r++;
  if (errs) S.a[key(i)] = [0, d + 1, x[2] + 1];
  else if (x[1] <= d) { const l = Math.min(x[0] + 1, STEP.length - 1); S.a[key(i)] = [l, d + STEP[l], x[2]]; }
  return true;
}

/* ---------- drawing ---------- */
const ayah = (i, cls) => {
  let k = -1;
  return `<span class="a" data-i="${i}">` + Q[i].t.map(t => isWord(t) ? (k++, `<span class="w ${cls ? cls(i, k) : ''}" data-w="${k}">${esc(t)}</span>`) : esc(t)).join(' ') + `<span class="end">\u00a0${end(Q[i].a)}</span></span>`;
};
function louh(i, j, cls, title) {
  const b = Q[i].a === 1 && Q[i].s !== 9 && Q[i].s !== 1 || i === 0;
  return `<section class="louh"><h2>${title || ref(i, j)}</h2>${b ? `<p class="q bas">${BAS}</p>` : ''}<p class="q" lang="ar">${range(i, j).map(x => ayah(x, cls)).join(' ')}</p></section>`;
}
const heat = s => `<div class="heat">${range(first[s], first[s + 1] - 1).map(i => { const x = st(i); return `<b data-go="${i}" title="${ar(Q[i].a)}" class="${!x ? '' : x[2] > 1 && x[0] < 2 ? 'bad' : x[0] < 1 ? 'l1' : x[0] < 3 ? 'l2' : 'l3'}"></b>`; }).join('')}</div>
<p class="key small soft"><span style="--c:var(--field)">باقي</span><span style="--c:var(--l1)">جديد</span><span style="--c:var(--l2)">كيتثبت</span><span style="--c:var(--l3)">راسخ</span><span style="--c:var(--bad)">كتغلط فيه</span></p>`;

/* ---------- look and tajwid ---------- */
const USES = [['read', 'غير القراءة'], ['hifz', 'غير الحفظ'], ['both', 'القراءة والحفظ']];
const pc = v => (v > 0 && v < .1 ? (v * 100).toFixed(1) : Math.floor(v * 100)) + '%';
function look() {
  document.documentElement.dataset.mode = S.dark ? 'dark' : 'light'; document.documentElement.style.setProperty('--qs', S.size);
  $('#theme').textContent = S.dark ? 'وضع نهاري' : 'وضع داكن'; $('meta[name=theme-color]').content = S.dark ? '#0f1a1e' : '#0b5563';
}
const key4 = () => S.taj && window.Highlight && CSS.highlights ? '<p class="key small"><span style="--c:var(--t-madd)">مد</span><span style="--c:var(--t-ghunna)">غنة</span><span style="--c:var(--t-ikhfa)">إخفاء وإقلاب</span><span style="--c:var(--t-qalqala)">قلقلة</span><span style="--c:var(--t-idgham)">إدغام بلا غنة</span></p>' : '';
// Reads the rules off the Warsh mushaf's own marks: a bare noon or an open tanwin is not pronounced
// clearly, and the next letter says how. Highlights colour letters without breaking the joined script.
function rules(cl) {
  const out = [];
  cl.forEach((c, i) => {
    const n = cl[i + 1], stopped = /\u06d6/.test(c.m), add = k => out.push([k, c]);
    const bare = !/[\u064b-\u0652\u0656\u0657\u065e\u0670\u06ea]/.test(c.m), open = /[\u0656\u0657\u065e]/.test(c.m);
    if (/\u0653/.test(c.m)) return add('madd');
    if ('نم'.includes(c.b) && /\u0651/.test(c.m) && !/\u06e2/.test(c.m)) return add('ghunna');
    if ('قطبجد'.includes(c.b) && (/\u0652/.test(c.m) || !n)) return add('qalqala');
    if (!n || stopped) return;
    if (/\u06e2/.test(c.m)) return add('ikhfa');
    if (c.b === 'ن' && bare || open) {
      if ('ينمو'.includes(n.b)) add('ghunna'); else if ('لر'.includes(n.b)) add('idgham'); else if ('تثجدذزسشصضطظفقك'.includes(n.b)) add('ikhfa');
    } else if (c.b === 'ن' && /\u0652/.test(c.m) && n.w !== c.w && 'يو'.includes(n.b) && /\u0651/.test(n.m)) add('ghunna');
    else if (c.b === 'م' && bare) { if (n.b === 'ب') add('ikhfa'); else if (n.b === 'م') add('ghunna'); }
  });
  return out;
}
function tajwid() {
  if (!window.Highlight || !CSS.highlights) return; CSS.highlights.clear();
  if (!S.taj || tab === 'tasmi' || tab === 'similar') return;
  const set = {};
  main.querySelectorAll('.a').forEach(a => {
    const cl = [];
    a.querySelectorAll('.w').forEach((w, k) => { const t = w.firstChild; for (const m of t.data.matchAll(/([\u0621-\u063a\u0641-\u064a\u06d2])([\u064b-\u065f\u0670\u06d6-\u06ed\u0640]*)/g)) cl.push({ b: m[1], m: m[2], t, s: m.index, e: m.index + m[0].length, w: k, hid: w.classList.contains('hid') }); });
    for (const [k, c] of rules(cl)) if (!c.hid) { const r = new Range(); r.setStart(c.t, c.s); r.setEnd(c.t, c.e); (set[k] ||= []).push(r); }
  });
  for (const k in set) CSS.highlights.set(k, new Highlight(...set[k]));
}

/* ---------- audio ---------- */
let queue = [], loops = 3, speed = 1, hide = 0;
const local = i => Q[i].s <= 3 || Q[i].s >= 78;
// Recordings are numbered by the Hafs count; Q[i].h maps each Warsh ayah to its files.
// They ship joined in packs of about 2 MB; pack/index.json gives [pack, start, length].
let index = null; const packs = {}, urls = {};
const get = (u, how) => fetch(u).then(r => { if (!r.ok) throw r.status; return r[how](); });
const pack = n => packs[n] ||= get('pack/' + n + '.mp3', 'arrayBuffer').catch(e => { delete packs[n]; throw e; });
async function src(s, h) {
  const f = String(s).padStart(3, '0') + String(h).padStart(3, '0');
  if (s > 3 && s < 78) return 'https://everyayah.com/data/warsh/warsh_yassin_al_jazaery_64kbps/' + f + '.mp3';
  if (urls[f]) return urls[f];
  index ||= get('pack/index.json', 'json').catch(e => { index = null; throw e; });
  const [n, a, l] = (await index)[f];
  return urls[f] = URL.createObjectURL(new Blob([(await pack(n)).slice(a, a + l)], { type: 'audio/mpeg' }));
}
const HUSH = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQIAAACAgA==';
function play(i, j, each, whole = 1) {
  stop(); queue = [];
  for (let r = 0; r < whole; r++) for (const x of range(i, j)) for (let k = 0; k < each; k++) for (const h of Q[x].h) {
    const l = queue[queue.length - 1]; if (each === 1 && l && l.h === h && l.i !== x) continue;
    queue.push({ i: x, h });
  }
  // Safari only lets a tap start sound, so start the element before the pack arrives.
  busyAudio = true; au.src = HUSH; au.play().catch(() => {}); next(); buttons();
}
let run = 0, busyAudio = false;
async function next() {
  const me = ++run, n = queue.shift(); document.querySelectorAll('.a.on').forEach(e => e.classList.remove('on'));
  if (!n) { busyAudio = false; buttons(); return; }
  const e = $(`.a[data-i="${n.i}"]`); if (e) { e.classList.add('on'); const b = e.parentNode; b.scrollTop += e.getBoundingClientRect().top - b.getBoundingClientRect().top - 40; }
  try {
    const u = await src(Q[n.i].s, n.h); if (me !== run) return;
    if (/^https/.test(u)) au.crossOrigin = 'anonymous'; au.src = u; au.playbackRate = speed; await au.play();
  } catch { if (me === run) { stop(); say('ما قدرتش نشغل الصوت. شوف الكونيكسيون وعاود جرب.'); } }
}
function stop() { run++; busyAudio = false; queue = []; au.pause(); document.querySelectorAll('.a.on').forEach(e => e.classList.remove('on')); buttons(); }
au.onended = () => { if (au.src !== HUSH) next(); };
const buttons = () => document.querySelectorAll('[data-play]').forEach(b => b.textContent = busyAudio ? 'وقف الصوت' : b.dataset.play);
au.onplay = buttons;
const say = t => { const e = $('#say'); if (e) e.textContent = t; };

/* ---------- views ---------- */
let tab = 'today', cur = null, book = [2, 0], simAll = false;
const V = {
  today() {
    const w = wird(), t = today(), n = learned(S.target), all = count(S.target), rest = left(S.target).length, fin = t.u >= goal(), d = due();
    cur = w;
    const days = Math.ceil(rest / goal());
    const list = d.slice(0, 5).map(r => `<li><span>${ref(...r)}</span><button data-tasmi="${r}">سمّع</button></li>`).join('');
    return (S.set ? '' : setup()) + (w ? `<div class="two"><div>${louh(w[0], w[1], (i, k) => (i * 7 + k * 5) % 10 < hide * 10 ? 'hid' : '')}</div>
    <div class="stack"><h2>${fin ? 'كملتي ورد اليوم، الله يثبت' : 'ورد اليوم'}</h2>
    ${fin ? '<p class="soft">إلا بقات ليك الهمة، هاهو الورد الجاي قدامك. ولا راجع اللي فات.</p>' : ''}
    <ol class="steps">
      <li><h3>اسمع</h3><div class="row"><button data-play="شغل القراءة" id="listen">شغل القراءة</button><label>كل آية <select id="loops">${[1, 3, 5, 10].map(x => `<option ${x === loops ? 'selected' : ''} value="${x}">${ar(x)} ${x === 1 ? 'مرة' : 'مرات'}</option>`).join('')}</select></label><label>السرعة <select id="speed">${[[.8, 'بالمهل'], [1, 'عادية'], [1.2, 'مزروبة']].map(([v, l]) => `<option ${v === speed ? 'selected' : ''} value="${v}">${l}</option>`).join('')}</select></label></div>
      ${local(w[0]) || !hosted ? '<p class="small soft">ورك على أي آية باش تسمعها بوحدها.</p>' : '<p class="small soft">الصوت كاين هنا غير فالفاتحة والبقرة وآل عمران وجزء عم.</p>'}</li>
      <li><h3>خبي الكلمات شوية بشوية</h3><div class="row">${[[0, 'كامل'], [.3, 'خبي شوية'], [.6, 'خبي بزاف'], [1, 'خبي كلشي']].map(([v, l]) => `<button data-hide="${v}" aria-pressed="${v === hide}">${l}</button>`).join('')}</div></li>
      <li><h3>سمّع من حفظك</h3><div><button class="go" data-tasmi="${w}" data-new="1">بدا التسميع</button></div></li>
    </ol><p id="say" role="status"></p>${key4()}</div></div>` : `<h2>ختمتي القرآن كامل، تبارك الله</h2>`)
    + `<div class="two"><section class="stack"><h2>سورة ${NAMES[S.target - 1]}: ${ar(n)} من ${ar(all)} آية</h2>${heat(S.target)}
      <p>${rest ? `بهاد الإيقاع غتكمل السورة نهار ${date(day() + Math.max(0, days - (fin ? 0 : 1)))}.` : ''}</p>
      <div class="row">${[[.5, 'نص ثمن'], [1, 'ثمن'], [2, 'جوج أثمان']].map(([v, l]) => `<button data-pace="${v}" aria-pressed="${v === S.pace}">${l} فالنهار</button>`).join('')}</div></section>
      <section class="stack"><h2>مراجعة اليوم</h2>${list ? `<ul class="list">${list}</ul>${d.length > 5 ? `<button class="quiet" data-tab="review">باقين ${ar(d.length - 5)} مقاطع</button>` : ''}` : `<p class="soft">${Object.keys(S.a).length ? 'ما كاين حتى مراجعة اليوم.' : 'ملي تحفظ أول ورد، المراجعة ديالو غتبان هنا غدا.'}</p>`}
      <div class="row"><button class="quiet" data-tab="mushaf">اختار سورة ولا آيات</button>${S.set ? '<button class="quiet" id="again">بدل المستوى ديالي</button>' : ''}</div></section></div>`;
  },
  home() {
    const hz = S.use !== 'read', rd = S.use !== 'hifz', t = today(), d = due(), tot = Q.reduce((n, q) => n + q.w.length, 0);
    const kn = Q.reduce((n, q, i) => n + (st(i) ? q.w.length : 0), 0), firm = Q.filter((q, i) => st(i)?.[0] >= 3).length, pr = Object.keys(S.pages).length;
    const juz = range(1, 30).map(z => { let a = 0, b = 0; Q.forEach((q, i) => { if (q.z === z) { a += q.w.length; if (st(i)) b += q.w.length; } }); return b / a; });
    const wk = range(0, 13).map(k => day() - 13 + k).map(x => { const l = S.log[x] || {}; return { x, h: l.n || 0, r: l.r || 0, p: l.p || 0 }; }), top = Math.max(5, ...wk.map(x => (hz ? x.h + x.r : 0) + (rd ? x.p : 0)));
    const ring = (v, big, sub, c) => `<div class="ring" style="--v:${v * 100};--c:${c}" role="img" aria-label="${big} ${sub}"><div><b>${big}</b><span>${sub}</span></div></div>`;
    return `${S.use ? '' : `<section class="setup"><h2>شنو بغيتي دير؟</h2><div class="row">${USES.map(([k, l]) => `<button class="go" data-use="${k}">${l}</button>`).join('')}</div><p class="small soft">تقدر تبدلها من الإعدادات وقت ما بغيتي.</p></section>`}
    <section class="rings">${hz ? ring(kn / tot, pc(kn / tot), 'من القرآن محفوظ', 'var(--teal)') + ring(learned(S.target) / count(S.target), pc(learned(S.target) / count(S.target)), 'من سورة ' + NAMES[S.target - 1], 'var(--saf)') : ''}${rd ? ring(pr / 604, pc(pr / 604), 'من الختمة' + (S.khatma ? ' ' + ar(S.khatma + 1) : ''), 'var(--pom)') : ''}</section>
    <div class="two"><section class="stack"><h2>اليوم</h2><ul class="list">
      ${rd ? `<li><div><h3>القراءة</h3><span class="soft">${t.p ? ar(t.p) : 0} من ${ar(S.pgoal)} صفحات</span></div><button class="${hz ? '' : 'go'}" data-tab="read">كمل من صفحة ${ar(S.page)}</button></li>` : ''}
      ${hz ? `<li><div><h3>الورد الجديد</h3><span class="soft">${(t.u || 0) >= goal() ? 'كملتيه، الله يثبت' : ar(t.u || 0) + ' من ' + ar(goal())}</span></div><button class="go" data-tab="today">${(t.u || 0) >= goal() ? 'زيد' : 'بدا الحفظ'}</button></li>
      <li><div><h3>المراجعة</h3><span class="soft">${d.length ? ar(d.length) + ' مقاطع كيتسناوك' : 'ما كاين والو اليوم'}</span></div><button data-tab="review">راجع</button></li>` : ''}</ul></section>
    <section class="stack"><h2>${streak() ? (streak() === 1 ? 'نهار واحد فالسلسلة' : ar(streak()) + ' أيام متتابعة') : 'بدا السلسلة ديالك اليوم'}</h2>
      <div class="week">${wk.map(x => { const v = (hz ? x.h + x.r : 0) + (rd ? x.p : 0); return `<div title="${date(x.x)}: ${v}"><i style="height:${v / top * 100}%"></i><span>${new Date(x.x * 864e5).getUTCDate()}</span></div>`; }).join('')}</div><p class="small soft">${hz && rd ? 'الآيات اللي حفظتي وراجعتي، والصفحات اللي قريتي' : hz ? 'الآيات اللي حفظتي وراجعتي' : 'الصفحات اللي قريتي'} ف 14 يوم الأخيرة.</p></section></div>
    ${hz ? `<section class="stack"><h2>الحفظ حسب الأجزاء</h2><div class="juz">${juz.map((v, k) => `<div style="--v:${v * 100}%"><b>${ar(k + 1)}</b><span>${pc(v)}</span></div>`).join('')}</div><p class="soft">${ar(Object.keys(S.a).length)} آية محفوظة، منهم ${ar(firm)} راسخة.</p></section>` : ''}`;
  },
  read() {
    const p = S.page, v = Q.map((q, i) => i).filter(i => Q[i].p === p), pr = Object.keys(S.pages).length, by = [...new Set(v.map(i => Q[i].s))]; cur = [v[0], v[v.length - 1]];
    const html = by.map(s => { const m = v.filter(i => Q[i].s === s); return (Q[m[0]].a === 1 ? `<h2 class="band">سورة ${NAMES[s - 1]}</h2>${s !== 9 ? `<p class="q bas">${BAS}</p>` : ''}` : '') + `<p class="q" lang="ar">${m.map(i => ayah(i)).join(' ')}</p>`; }).join('');
    return `<div class="row between"><label>السورة <select id="rs">${NAMES.map((n, k) => `<option value="${k + 1}" ${k + 1 === by[0] ? 'selected' : ''}>${ar(k + 1)}. ${n}</option>`).join('')}</select></label><label>الصفحة <input type="number" id="rpg" min="1" max="604" value="${p}"></label></div>
    <div class="reader"><section class="louh full"><h2>${NAMES[by[0] - 1]}، الجزء ${ar(Q[v[0]].z)}</h2>${html}<p class="folio">${ar(p)}</p></section></div>
    <div class="row turn"><button id="rprev" ${p > 1 ? '' : 'disabled'}>اللي قبل</button><button class="go" id="rnext">${S.pages[p] ? '' : 'قريتها، '}${p < 604 ? 'الصفحة الجاية' : 'سالينا'}</button><button data-play="اسمع الصفحة" id="rplay">اسمع الصفحة</button></div>
    ${pr >= 604 ? '<section class="setup"><h2>ختمتي القرآن، تقبل الله</h2><div><button class="go" id="newk">بدا ختمة جديدة</button></div></section>' : ''}
    <section class="stack"><h2>الختمة: ${pc(pr / 604)}</h2><div class="bar"><i style="width:${pr / 6.04}%"></i></div>
      <p>${ar(pr)} صفحة من 604. ${pr < 604 ? `بهاد الإيقاع غتختم نهار ${date(day() + Math.ceil((604 - pr) / S.pgoal))}.` : ''}</p>
      <div class="row">${[[5, '5 صفحات'], [10, 'حزب'], [20, 'جزء']].map(([n, l]) => `<button data-pgoal="${n}" aria-pressed="${S.pgoal === n}">${l} فالنهار</button>`).join('')}</div><p id="say" role="status"></p>${key4()}</section>`;
  },
  settings() {
    return `<div class="two"><section class="stack"><h2>الإعدادات</h2>
      <h3>شنو كتدير؟</h3><div class="row">${USES.map(([k, l]) => `<button data-use="${k}" aria-pressed="${S.use === k}">${l}</button>`).join('')}</div>
      <h3>الشكل</h3><div class="row"><button data-dark="0" aria-pressed="${!S.dark}">نهاري</button><button data-dark="1" aria-pressed="${S.dark}">داكن</button></div>
      <h3>حجم الخط</h3><div class="row">${[[.85, 'صغير'], [1, 'متوسط'], [1.2, 'كبير'], [1.45, 'كبير بزاف']].map(([v, l]) => `<button data-size="${v}" aria-pressed="${S.size === v}">${l}</button>`).join('')}</div>
      <h3>ألوان التجويد</h3><div class="row"><button data-taj="1" aria-pressed="${S.taj}">شاعلة</button><button data-taj="0" aria-pressed="${!S.taj}">طافية</button></div>${key4()}
      <p class="small soft">الألوان خارجة من علامات الضبط ديال مصحف ورش. ما فيهاش أحكام اللام والراء ومد البدل، وما كتعوضش الشيخ.</p></section>
    <section class="stack"><h2>النسخة الاحتياطية</h2><p>${hosted ? 'التقدم ديالك كيتسجل فالحساب ديالك وفهاد الجهاز.' : 'التقدم ديالك مسجل غير فهاد الجهاز. إلا بغيتي تبدل التليفون، نسخ هاد الكود ولصقو تما.'}</p><div><button id="bk">نسخ الكود ديالي</button></div>
      <label>رجع من كود <textarea id="rst" rows="3"></textarea></label><div><button id="rstok">رجع التقدم</button></div><p class="small soft">الرجوع كيمسح التقدم اللي دابا فهاد الجهاز.</p><p id="say" role="status"></p>
      ${hosted ? '' : '<h2>زيدها للتليفون</h2><p>فـ Chrome: القائمة، «إضافة إلى الشاشة الرئيسية». فـ Safari: زر المشاركة، ومن بعد نفس الاختيار. من بعد أول مرة كتخدم حتى بلا كونيكسيون.</p>'}</section></div>`;
  },
  mushaf() {
    const [s, p] = book, pages = [...new Set(range(first[s], first[s + 1] - 1).map(i => Q[i].p))], pg = Math.min(p, pages.length - 1);
    const v = range(first[s], first[s + 1] - 1).filter(i => Q[i].p === pages[pg]), i = v[0], j = v[v.length - 1]; cur = [i, j];
    return `<div class="row"><label>السورة <select id="sura">${NAMES.map((n, k) => `<option value="${k + 1}" ${k + 1 === s ? 'selected' : ''}>${ar(k + 1)}. ${n}</option>`).join('')}</select></label>
      <button id="prev" ${pg ? '' : 'disabled'}>الصفحة اللي قبل</button><button id="next" ${pg < pages.length - 1 ? '' : 'disabled'}>الصفحة الجاية</button></div>
    <div class="two"><div>${louh(i, j, null, 'سورة ' + NAMES[s - 1] + '، صفحة ' + ar(pages[pg]))}</div>
    <div class="stack"><h2>${ar(learned(s))} من ${ar(count(s))} آية محفوظة</h2>${heat(s)}
      <h3>اختار من فين لفين</h3><div class="row"><label>من <input type="number" id="from" min="1" max="${count(s)}" value="${Q[i].a}"></label><label>حتى <input type="number" id="to" min="1" max="${count(s)}" value="${Q[j].a}"></label></div>
      <div class="row"><button class="go" id="rt">سمّع</button><button data-play="شغل القراءة" id="rp">شغل القراءة</button><button id="rk">علمهم محفوظين</button><button id="ru" class="quiet">حيد العلامة</button></div>
      ${S.target === s ? '<p class="soft">هاد السورة هي اللي كتحفظ دابا.</p>' : '<div><button id="tg" class="quiet">بدا نحفظ هاد السورة</button></div>'}
      ${local(i) || !hosted ? '' : '<p class="small soft">الصوت كاين هنا غير فالفاتحة والبقرة وآل عمران وجزء عم. التسميع خدام فكاع السور.</p>'}<p id="say" role="status"></p></div></div>`;
  },
  review() {
    const d = due(), weak = Q.map((q, i) => [i, st(i)]).filter(x => x[1] && x[1][2]).sort((a, b) => b[1][2] - a[1][2]).slice(0, 15), any = Object.keys(S.a).length;
    return `<div class="two"><section class="stack"><h2>${d.length ? 'خاصك تراجع ' + ar(d.length) + ' مقاطع اليوم' : 'ما كاين حتى مراجعة اليوم'}</h2>
      <ul class="list">${d.map(r => `<li><span>${ref(...r)}</span><button data-tasmi="${r}">سمّع</button></li>`).join('')}</ul></section>
      <div class="stack"><section class="stack"><h2>اختبر راسك</h2><p>كنختارو ليك بلاصة عشوائية من محفوظك، كتشوف آية وكتكمل من بعدها.</p><div><button class="go" id="quiz" ${any > 3 ? '' : 'disabled'}>عطيني سؤال</button> <button data-tab="similar">الآيات المتشابهات</button></div>${any > 3 ? '' : '<p class="soft">علم شنو حافظ فقسم الحفظ باش يبدا الاختبار.</p>'}</section>
      <section class="stack"><h2>الآيات اللي كتغلط فيهم</h2>${weak.length ? `<ul class="list">${weak.map(([i, x]) => `<li><span>${ref(i)}<br><span class="small soft">غلطتي فيها ${ar(x[2])} ${x[2] === 1 ? 'مرة' : 'مرات'}</span></span><button data-tasmi="${i},${i}">سمّع</button></li>`).join('')}</ul>` : '<p class="soft">باقي ما تسجل حتى غلط.</p>'}</section></div></div>`;
  },
  similar() {
    if (!pairs) { fetch('similar.json').then(r => r.json()).then(p => { pairs = p; if (tab === 'similar') show(tab); }).catch(() => { main.innerHTML = '<p>ما تحملوش المتشابهات. عاود حل الصفحة.</p>'; }); return '<p>كنجيبو المتشابهات…</p>'; }
    const mine = pairs.filter(([a, b]) => simAll || st(a) || st(b) || Q[a].s === S.target || Q[b].s === S.target).slice(0, 80);
    const line = (a, b) => { const r = Tasmi.align(Q[a].w, Q[b].w, false).st; let k = -1; return `<h3>${ref(a)}</h3><p lang="ar">${Q[a].t.map(t => isWord(t) && r[++k] !== 'ok' ? `<mark>${esc(t)}</mark>` : esc(t)).join(' ')}</p>`; };
    return `<div class="stack"><h2>آيات كيتشابهو، والفرق ملون</h2><p>قراهم بجوج وركز على الكلمات اللي بالأصفر، هنا فين كيوقع الخلط.</p>
      <div class="row"><button data-sim="0" aria-pressed="${!simAll}">اللي كيهموني</button><button data-sim="1" aria-pressed="${simAll}">من القرآن كامل</button></div></div>
      <div>${mine.map(([a, b]) => `<div class="pair">${line(a, b)}${line(b, a)}</div>`).join('')}</div>`;
  },
  friends() {
    const me = card(), all = [{ ...me, me: 1 }, ...S.friends].sort((a, b) => b.w - a.w || b.k - a.k), top = Math.max(1, ...all.map(x => x.k));
    return `<div class="two"><section class="stack"><h2>شكون عندو الهمة هاد السيمانة؟</h2><ul class="list">${all.map(f => `<li style="display:grid;gap:6px"><div class="row" style="justify-content:space-between"><h3>${esc(f.n || 'أنا')}</h3><span>${ar(f.w)} آية هاد السيمانة</span></div><div class="bar"><i style="width:${f.k / top * 100}%"></i></div><div class="row small soft" style="justify-content:space-between"><span>${ar(f.k)} آية محفوظة، ${ar(f.s)} أيام متتابعة</span>${f.me ? '' : `<button class="quiet" data-del="${esc(f.n)}">حيد</button>`}</div>${f.me ? '' : `<span class="small soft">آخر تحديث: ${date(f.d)}</span>`}</li>`).join('')}</ul></section>
      <section class="stack"><h2>صيفط التقدم ديالك</h2><label>سميتك <input id="name" maxlength="24" value="${esc(S.name)}"></label><div><button class="go" id="copy">نسخ الرسالة</button></div><p>لصقها فالكروب ديالكم. اللي عندو لابليكاسيون يزيدها عندو.</p>
      <h2>زيد صاحبك</h2><label>لصق الرسالة ديالو هنا <textarea id="paste" rows="4"></textarea></label><div><button id="add">زيدو للائحة</button></div><p id="say" role="status"></p></section></div>`;
  },
  tasmi: () => tasmiView()
};
function card() { const d = day(); let w = 0; for (let k = 0; k < 7; k++) w += S.log[d - k]?.n || 0; return { n: S.name, k: Object.keys(S.a).length, s: streak(), w, d }; }
let pick = new Set([1]);
function setup() {
  return `<section class="setup"><h2>حدد المستوى ديالك</h2><p>علم السور اللي حافظهم. غيدخلو للمراجعة شوية بشوية، والتسميع هو اللي غيبين شنو راسخ وشنو لا.</p>
  <div class="chips">${[1, ...range(78, 114).reverse()].map(s => `<button data-pick="${s}" aria-pressed="${pick.has(s)}">${NAMES[s - 1]}</button>`).join('')}</div>
  <div class="row"><button class="quiet" id="amma">جزء عم كامل</button><label>وفالبقرة وصلت للآية <input type="number" id="upto" min="0" max="285" value="0"></label></div>
  <div><button class="go" id="setok">سجل المستوى</button></div><p class="small soft">سور أخرين؟ علمهم من «اختار سورة ولا آيات».</p></section>`;
}
function show(t) {
  if (tab === 'tasmi' && t !== 'tasmi') micOff();
  stop(); tab = t; look();
  $('#nav').innerHTML = tabs().map(([k, l]) => `<button data-tab="${k}" ${k === (PARENT[t] || t) ? 'aria-current="page"' : ''}>${l}</button>`).join('');
  main.innerHTML = V[t](); if (t === 'tasmi') { side(); paint(); }
  tajwid();
}

/* ---------- tasmi' ---------- */
let R = null, worker = null, model = 'none', pct = 0, mic = null, lastErr = 0, status = '';
function open(i, j, opt = {}) {
  const W = []; for (const x of range(i, j)) Q[x].w.forEach((w, k) => W.push({ i: x, k, w }));
  R = { i, j, W, st: new Array(W.length).fill(null), pos: 0, base: 0, done: false, fix: {}, back: tab === 'tasmi' ? 'today' : tab, ...opt }; status = '';
  show('tasmi'); scrollTo(0, 0);
  try { if (model === 'none' && localStorage.getItem('himmaAsr')) loadModel(); } catch {}
}
function tasmiView() {
  const p = R.prompt != null;
  return `<div class="two"><div>${p ? `<p class="soft">كمل من بعد هاد الآية:</p><p class="q" lang="ar" style="max-height:none">${ayah(R.prompt)}</p>` : ''}${louh(R.i, R.j, () => 'hid', p && !R.done ? 'كمل' : '')}</div>
  <div class="stack"><div id="side" class="stack"></div><p id="stat" role="status"></p><div class="level"><i id="lvl"></i></div></div></div>`;
}
function side() {
  const e = $('#side'); if (!e) return;
  if (R.done) { e.innerHTML = R.html; return; }
  const live = !!mic, txt = live ? 'سالي التسميع' : model === 'loading' ? `كنوجدو السمع ${ar(Math.round(pct * 100))}٪` : R.pos ? 'كمل بالصوت' : 'سمّع بالصوت';
  e.innerHTML = `<h2>سمّع من حفظك</h2><div><button id="mic" class="go ${live ? 'live' : ''}" ${model === 'loading' || R.wait ? 'disabled' : ''}>${R.wait ? 'كنصحح آخر الكلمات…' : txt}</button></div>
  ${model === 'none' ? '<p class="small soft">أول مرة كيتحملو تقريبا 100 ميغا، الأحسن بالويفي. الصوت ديالك كيبقى فالجهاز ديالك.</p>' : ''}
  <h3>ولا بلا ميكرو</h3><div class="row"><button id="rev">صحيح، بين الكلمة</button><button id="forgot">نسيتها</button><button id="reva">بين الآية</button></div>
  <p class="small soft">الكلمة الناقصة تحتها خط مقطع، والمبدلة تحتها خط كامل. التصحيح على الكلمات، ماشي على التشكيل والتجويد.</p>
  <div class="row"><button class="quiet" id="fin" ${R.pos && !live && !R.wait ? '' : 'disabled'}>شوف النتيجة</button><button class="quiet" id="leave">خرج</button></div>`;
}
function paint() {
  if (tab !== 'tasmi') return;
  const els = main.querySelectorAll('.louh .w');
  R.W.forEach((x, n) => {
    const s = R.fix[n] ?? R.st[n], e = els[n], seen = n < R.pos || R.done;
    // An error at the live edge may still be corrected by the next words, so hold it back.
    const hold = mic && n >= R.pos - 1 && s !== 'ok';
    e.className = 'w ' + (!seen || hold ? 'hid' : s === 'miss' || s === 'wrong' ? s : '');
  });
  const l = els[Math.max(0, R.pos - 1)], b = l?.closest('.q'); if (b && !R.done && R.pos) b.scrollTop += l.getBoundingClientRect().top - b.getBoundingClientRect().top - b.clientHeight / 2;
  if ($('#stat')) $('#stat').textContent = status;
}
const flags = () => R.W.map((_, n) => R.fix[n] ?? R.st[n]);
function heardWords(list, last) {
  if (!R || R.done) return;
  const r = Tasmi.align(R.W.slice(R.base).map(x => x.w), list, !R.base && Q[R.i].a === 1);
  for (let k = 0; k < r.st.length; k++) R.st[R.base + k] = r.st[k];
  R.pos = R.base + r.pos;
  const errs = R.st.slice(0, Math.max(0, R.pos - 1)).filter(s => s && s !== 'ok').length;
  if (errs > lastErr) navigator.vibrate?.(120); lastErr = errs;
  status = list.length ? '' : 'مازال ما سمعت والو. قرب للميكرو.';
  if (last) { R.wait = false; status = ''; if (R.pos >= R.W.length * .98) return finish(); side(); }
  paint();
}
// Ask for the microphone before the 100 MB download: it is wasted where the mic is blocked.
async function boot() {
  if (boot.busy) return; boot.busy = true;
  try { (await navigator.mediaDevices.getUserMedia({ audio: true })).getTracks().forEach(t => t.stop()); }
  catch (e) { status = micError(e); paint(); return; }
  finally { boot.busy = false; }
  loadModel();
}
function loadModel() {
  model = 'loading'; pct = 0; side();
  const fail = () => { model = 'none'; worker?.terminate(); worker = null; micOff(); if (R) R.wait = false; status = 'ما قدرش السمع يخدم فهاد المتصفح. خدم بالأزرار اللي لتحت.'; side(); paint(); };
  try { worker = new Worker('asr/worker.js'); } catch { return fail(); }
  worker.onerror = fail;
  worker.onmessage = ({ data: d }) => {
    if (d.t === 'load') { const p = Math.round(d.p * 100); if (p !== Math.round(pct * 100)) { pct = d.p; const b = $('#mic'); if (b) b.textContent = p < 100 ? `كنوجدو السمع ${ar(p)}٪` : 'كنشعلو السمع…'; } }
    if (d.t === 'ready') { model = 'ready'; try { localStorage.setItem('himmaAsr', '1'); } catch {} status = 'السمع واجد. ورك وبدا القراءة.'; side(); paint(); }
    if (d.t === 'words') heardWords(d.w, d.last);
    if (d.t === 'error') { console.error(d.m); fail(); }
  };
  worker.postMessage({ t: 'load' });
}
const micError = e => e.name === 'NotFoundError' ? 'ما لقيتش ميكرو فهاد الجهاز.' : 'الميكرو مسدود هنا. إلا كنتي فتطبيق Claude، حل الرابط فـ Chrome ولا Safari وعطي الإذن. ولا خدم بالأزرار.';
async function micOn() {
  if (mic || micOn.busy) return; micOn.busy = true;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true } });
    if (tab !== 'tasmi') { stream.getTracks().forEach(t => t.stop()); return; }
    const ctx = new (window.AudioContext || webkitAudioContext)(); await ctx.resume();
    const node = ctx.createScriptProcessor(2048, 1, 1), step = ctx.sampleRate / 16000; let off = 0;
    R.base = R.pos; lastErr = 0; worker.postMessage({ t: 'start' });
    node.onaudioprocess = e => {
      const x = e.inputBuffer.getChannelData(0), out = []; let peak = 0;
      for (; off + step <= x.length; off += step) { let s = 0, n = 0; for (let k = Math.floor(off); k < off + step && k < x.length; k++) { s += x[k]; n++; } out.push(s / n); }
      off = Math.max(0, off - x.length);
      for (const v of x) if (v > peak) peak = v;
      const l = $('#lvl'); if (l) l.style.width = Math.min(100, peak * 160) + '%';
      const a = Float32Array.from(out); worker?.postMessage({ t: 'pcm', a }, [a.buffer]);
    };
    ctx.createMediaStreamSource(stream).connect(node); node.connect(ctx.destination);
    mic = { stream, ctx, node }; status = 'كنسمع ليك، بدا القراءة.';
  } catch (e) {
    status = micError(e);
  } finally { micOn.busy = false; side(); paint(); }
}
function micOff(end) {
  if (!mic) return;
  mic.node.onaudioprocess = null; mic.stream.getTracks().forEach(t => t.stop()); mic.ctx.close(); mic = null;
  const l = $('#lvl'); if (l) l.style.width = 0;
  if (end) { R.wait = true; worker.postMessage({ t: 'end' }); } else worker?.postMessage({ t: 'start' });
}
function reveal(ok, whole) {
  if (R.done || mic || R.wait || R.pos >= R.W.length) return;
  const a = R.W[R.pos].i;
  do { R.st[R.pos++] = ok ? 'ok' : 'miss'; } while (whole && R.pos < R.W.length && R.W[R.pos].i === a);
  if (R.pos >= R.W.length) finish(); else { side(); paint(); }
}
// Shows the result first: the person can correct a wrong flag before it is recorded.
function finish() {
  micOff(); R.done = true; R.st = R.st.map((s, n) => n < R.pos ? s || 'miss' : null); status = ''; result(); paint();
}
function perAyah() {
  const f = flags(), m = new Map();
  R.W.forEach((x, n) => { const o = m.get(x.i) || { e: 0, full: true }; if (n >= R.pos) o.full = false; else if (f[n] !== 'ok') o.e++; m.set(x.i, o); });
  return [...m].filter(x => x[1].full);
}
function result() {
  const f = flags().slice(0, R.pos), bad = f.filter(s => s !== 'ok').length, A = perAyah(), wrong = A.filter(x => x[1].e);
  R.html = `<h2>${bad ? 'راجع الكلمات اللي بالأحمر' : 'تبارك الله، بلا حتى غلطة'}</h2><p><span class="stat">${ar(f.length - bad)}</span> كلمة صحيحة من ${ar(f.length)}</p>
  ${R.pos < R.W.length ? '<p>ما كملتيش المقطع. غيتسجلو غير الآيات اللي قريتي كاملين.</p>' : ''}
  ${wrong.length ? `<p>الغلط فالآيات: ${wrong.map(x => ar(Q[x[0]].a)).join('، ')}. غيرجعو ليك غدا.</p>` : ''}
  ${bad ? '<p class="small soft">إلا قريتي شي كلمة صحيحة والتطبيق حسبها غلط، ورك عليها فالصفحة باش تصحح.</p>' : ''}
  <div class="row"><button class="go" id="rec" ${A.length ? '' : 'disabled'}>سجل النتيجة</button><button id="redo">عاود التسميع</button><button class="quiet" id="leave">خرج بلا تسجيل</button></div>`;
  side();
}
function record() {
  let no = 0; const w = R.new ? units(Q[R.i].s).find(u => R.i >= u[0] && R.i <= u[1]) : null;
  for (const [i, o] of perAyah()) if (!grade(i, o.e)) no++;
  const L = S.log[day()] = { ...today() };
  if (w && range(...w).every(st)) L.u++;
  S.set = true; save();
  const back = R.back; show(back); if (no) say(ar(no) + ' آيات فيهم غلط بزاف، بقاو فالورد. عاود سمعهم وسمّع.');
}

/* ---------- events ---------- */
const bounds = () => { const s = book[0], c = count(s), f = Math.min(c, Math.max(1, +$('#from').value || 1)), t = Math.min(c, Math.max(f, +$('#to').value || f)); return [at(s, f), at(s, t)]; };
const click = {
  listen() { if (busyAudio) stop(); else play(cur[0], cur[1], loops); },
  rp() { if (busyAudio) stop(); else play(...bounds(), 1); },
  rt() { open(...bounds()); },
  rk() { range(...bounds()).forEach((i, n) => know(i, 2, Math.floor(n / 15) % 14)); save(); show(tab); },
  ru() { range(...bounds()).forEach(i => delete S.a[key(i)]); save(); show(tab); },
  tg() { S.target = book[0]; save(); show('today'); },
  prev() { const n = pageCount(); book[1] = Math.min(book[1], n - 1) - 1; show(tab); }, next() { book[1]++; show(tab); },
  again() { S.set = false; show(tab); scrollTo(0, 0); },
  amma() { const a = range(78, 114), all = a.every(s => pick.has(s)); a.forEach(s => all ? pick.delete(s) : pick.add(s)); document.querySelectorAll('[data-pick]').forEach(b => b.setAttribute('aria-pressed', pick.has(+b.dataset.pick))); },
  setok() {
    let n = 0; [...pick].sort((a, b) => b - a).forEach(s => { range(first[s], first[s + 1] - 1).forEach(i => know(i, 2, Math.floor(n++ / 40) % 14)); });
    const u = Math.min(285, Math.max(0, +$('#upto').value || 0)); for (let a = 1; a <= u; a++) know(at(2, a), 2, Math.floor(a / 20) % 14);
    S.set = true; save(); show(tab); scrollTo(0, 0);
  },
  quiz() {
    const k = Q.map((q, i) => i).filter(i => i && st(i) && st(i - 1) && Q[i].s === Q[i - 1].s); if (!k.length) return;
    const i = k[Math.floor(Math.random() * k.length)]; let j = i; while (j < i + 2 && k.includes(j + 1) && Q[j + 1].s === Q[i].s) j++;
    open(i, j, { prompt: i - 1 });
  },
  mic() { if (mic) { micOff(true); side(); } else if (model === 'ready') micOn(); else boot(); },
  rev() { reveal(true); }, forgot() { reveal(false); }, reva() { reveal(true, true); },
  fin() { finish(); }, leave() { show(R.back); }, rec() { record(); },
  redo() { open(R.i, R.j, { prompt: R.prompt, new: R.new, back: R.back }); },
  async copy() {
    S.name = $('#name').value.trim(); save(); if (!S.name) { say('كتب سميتك هي الأولى.'); return; }
    const c = card(), code = btoa(unescape(encodeURIComponent(JSON.stringify(c))));
    const m = `${S.name}: ${c.k} آية محفوظة، ${c.w} هاد السيمانة، ${c.s} أيام متتابعة.\nHIMMA:${code}`;
    try { await navigator.clipboard.writeText(m); say('الرسالة تنسخات.'); } catch { $('#paste').value = m; $('#paste').select(); say('نسخ الرسالة من الخانة.'); }
  },
  add() {
    try {
      const f = JSON.parse(decodeURIComponent(escape(atob($('#paste').value.match(/HIMMA:([\w+/=]+)/)[1]))));
      const n = String(f.n).slice(0, 24), g = { n, k: +f.k || 0, s: +f.s || 0, w: +f.w || 0, d: +f.d || day() };
      if (!n || n === S.name) { say('هادي الرسالة ديالك نتا. لصق ديال صاحبك.'); return; }
      S.friends = S.friends.filter(x => x.n !== n).concat(g); save(); show(tab);
    } catch { say('ما لقيتش الكود فهاد النص. لصق الرسالة كاملة.'); }
  }
};
const goPage = p => { S.page = Math.min(604, Math.max(1, p || 1)); save(); show('read'); scrollTo(0, 0); };
Object.assign(click, {
  theme() { S.dark = !S.dark; save(); look(); tajwid(); }, gear() { show('settings'); scrollTo(0, 0); },
  rprev() { goPage(S.page - 1); },
  rnext() { if (!S.pages[S.page]) { S.pages[S.page] = 1; const L = S.log[day()] = { ...today() }; L.p = (L.p || 0) + 1; } goPage(S.page + 1); },
  rplay() { if (busyAudio) stop(); else play(cur[0], cur[1], 1); },
  newk() { S.khatma++; S.pages = {}; goPage(1); },
  async bk() { const m = 'HIMMABK:' + btoa(unescape(encodeURIComponent(JSON.stringify(S)))); try { await navigator.clipboard.writeText(m); say('الكود تنسخ. حطو فبلاصة مضمونة.'); } catch { $('#rst').value = m; $('#rst').select(); say('نسخ الكود من الخانة.'); } },
  rstok() {
    try { const o = JSON.parse(decodeURIComponent(escape(atob($('#rst').value.match(/HIMMABK:([\w+/=]+)/)[1])))); if (!o.a || !o.log) throw 0; S = { ...S, ...o }; save(); show('home'); }
    catch { say('هاد الكود ناقص. لصقو كامل.'); }
  }
});
const pageCount = () => new Set(range(first[book[0]], first[book[0] + 1] - 1).map(i => Q[i].p)).size;
document.addEventListener('click', e => {
  const b = e.target.closest('button,[data-go],.w,.a'); if (!b) return; const d = b.dataset;
  if (b.id && click[b.id]) return void click[b.id]();
  if (d.tab) { show(d.tab); scrollTo(0, 0); }
  else if (d.tasmi) { const [i, j] = d.tasmi.split(',').map(Number); open(i, j, { new: !!d.new }); }
  else if (d.hide) { hide = +d.hide; const y = scrollY; show(tab); scrollTo(0, y); }
  else if (d.pace) { S.pace = +d.pace; save(); const y = scrollY; show(tab); scrollTo(0, y); }
  else if (d.use) { S.use = d.use; save(); show(tab === 'settings' ? tab : 'home'); }
  else if (d.dark) { S.dark = d.dark === '1'; save(); show(tab); }
  else if (d.size) { S.size = +d.size; save(); show(tab); }
  else if (d.taj) { S.taj = d.taj === '1'; save(); show(tab); }
  else if (d.pgoal) { S.pgoal = +d.pgoal; save(); const y = scrollY; show(tab); scrollTo(0, y); }
  else if (d.sim) { simAll = d.sim === '1'; show(tab); }
  else if (d.del) { S.friends = S.friends.filter(f => f.n !== d.del); save(); show(tab); }
  else if (d.pick) { const s = +d.pick; pick.has(s) ? pick.delete(s) : pick.add(s); b.setAttribute('aria-pressed', pick.has(s)); }
  else if (d.go) { const i = +d.go, s = Q[i].s; book = [s, [...new Set(range(first[s], first[s + 1] - 1).map(k => Q[k].p))].indexOf(Q[i].p)]; show('mushaf'); scrollTo(0, 0); }
  else if (b.matches('.w,.a')) {
    if (tab === 'tasmi') {
      if (!R.done || !b.closest('.louh') || !b.matches('.w')) return;
      const n = [...main.querySelectorAll('.louh .w')].indexOf(b); if (n >= R.pos) return;
      R.fix[n] = (R.fix[n] ?? R.st[n]) === 'ok' ? 'wrong' : 'ok'; result(); paint();
    } else { const w = b.closest('.a'), i = +w.dataset.i; if (b.classList.contains('hid')) { b.classList.remove('hid'); tajwid(); } else play(i, i, 1); }
  }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'loops') { loops = +t.value; if (busyAudio) play(cur[0], cur[1], loops); }
  if (t.id === 'speed') { speed = +t.value; au.playbackRate = speed; }
  if (t.id === 'sura') { book = [+t.value, 0]; show(tab); }
  if (t.id === 'rs') goPage(Q[first[+t.value]].p);
  if (t.id === 'rpg') goPage(Math.round(+t.value));
  if (t.id === 'name') { S.name = t.value.trim(); save(); }
});

fetch('warsh.json').then(r => { if (!r.ok) throw r.status; return r.json(); }).then(rows => {
  rows.forEach((r, i) => { const t = tok(r[5]); Q.push({ s: r[0], a: r[1], p: r[2], star: r[3], h: r[4], z: r[6], t, w: t.filter(isWord) }); if (r[1] === 1) first[r[0]] = i; });
  first[115] = Q.length;
  BAS = Q[at(27, 30)].t.slice(-4).join(' ');
  S.pages ||= {}; show('home'); connect();
  if (!hosted && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}).catch(e => { console.error(e); main.innerHTML = '<p>ما تحلش المصحف. شوف الكونيكسيون وعاود حل الصفحة.</p>'; });
}
