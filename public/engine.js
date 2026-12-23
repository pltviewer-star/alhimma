// Text matching for tasmi'. Works on consonant skeletons, so the Warsh script and
// the recogniser's modern spelling can be compared. Harakat and tajwid are not judged.
(function (root) {
  const MARKS = /[\u064b-\u065f\u0670\u06d6-\u06ed\u0640\u200f]/g;
  const HAS = /[\u0621-\u064a\u06d2]/;
  function sk(w) {
    return w.replace(/ىٰ(?=[^\u064b-\u065f]*[ء-ي])/g, '').replace(/وٰ/g, '')
      .replace(MARKS, '').replace(/[ءأإآاٱ]/g, '')
      .replace(/ؤ/g, 'و').replace(/[ئىے]/g, 'ي').replace(/ة/g, 'ه');
  }
  const words = t => t.replace(/[\u200f۞۩٠-٩]/g, '').split(/[\s\u00a0]+/).filter(w => HAS.test(w));
  const memo = new Map();
  function sim(a, b) {
    if (a === b) return 1;
    const key = a + '|' + b;
    if (memo.has(key)) return memo.get(key);
    const n = a.length, m = b.length;
    let p = Array.from({ length: m + 1 }, (_, j) => j);
    for (let i = 1; i <= n; i++) {
      const c = [i];
      for (let j = 1; j <= m; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      p = c;
    }
    const s = n || m ? 1 - p[m] / Math.max(n, m) : 1;
    if (memo.size > 60000) memo.clear();
    memo.set(key, s);
    return s;
  }
  // Letters recited by name (ألٓمٓ, طه, يسٓ ...) are heard as spelled-out names.
  const LETTERS = new Set(['لم', 'لمص', 'لر', 'لمر', 'كهيعص', 'طه', 'طسم', 'طس', 'يس', 'ص', 'حم', 'عسق', 'ق', 'ن']);
  const NAMES = /^(لف|لم|لام|ميم|صد|صاد|ر|را|كف|ه|ها|ي|يا|عين|طه|ط|سين|حم|ح|قف|نون|يسين|طسين|لفلمميم)$/;
  // expected: display words. heard: recogniser words.
  // Returns per expected word: 'ok' | 'miss' | 'wrong' | null (not reached), and pos.
  function align(expected, heard, opening) {
    const E = expected.map(sk);
    let H = heard.map(sk).filter(Boolean);
    H = strip(H, ['عوذ', 'بلله', 'من', 'لشيطن', 'لرجيم']);
    if (!opening) H = strip(H, ['بسم', 'لله', 'لرحمن', 'لرحيم'], E);
    const n = E.length, m = H.length, st = new Array(n).fill(null), said = new Array(n).fill('');
    if (!m) return { st, said, pos: 0 };
    const W = m + 1, D = new Float32Array((n + 1) * W).fill(1e9), B = new Uint8Array((n + 1) * W);
    D[0] = 0;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
      const at = i * W + j; let best = D[at], b = 0, c;
      if (i && (c = D[at - W] + 1) < best) { best = c; b = 1; }
      if (j && (c = D[at - 1] + 0.6) < best) { best = c; b = 2; }
      if (i && j) {
        const s = near(E[i - 1], H[j - 1]), ok = s >= need(E[i - 1]);
        if ((c = D[at - W - 1] + (ok ? 1 - s : 1.3)) <= best) { best = c; b = ok ? 3 : 4; }
        if (j > 1 && (s2 = sim(E[i - 1], H[j - 2] + H[j - 1])) >= .75 && (c = D[at - W - 2] + 1.05 - s2) < best) { best = c; b = 5; }
        if (i > 1 && (s2 = sim(E[i - 2] + E[i - 1], H[j - 1])) >= .75 && (c = D[at - 2 * W - 1] + 1.05 - s2) < best) { best = c; b = 6; }
      }
      D[at] = best; B[at] = b;
    }
    let i = 0, j = m;
    for (let k = 1; k <= n; k++) if (D[k * W + m] < D[i * W + m] - 1e-4) i = k;
    const pos = i;
    while (i || j) {
      const b = B[i * W + j];
      if (b === 1) st[--i] = 'miss';
      else if (b === 2) j--;
      else if (b === 3) { st[--i] = 'ok'; j--; }
      else if (b === 4) { st[--i] = 'wrong'; said[i] = heardRaw(H, --j); }
      else if (b === 5) { st[--i] = 'ok'; j -= 2; }
      else if (b === 6) { st[--i] = 'ok'; st[--i] = 'ok'; j--; }
      else break;
    }
    if (LETTERS.has(E[0]) && opening && pos) { st[0] = 'ok'; }
    return { st, said, pos };
  }
  let s2 = 0;
  const heardRaw = (H, j) => H[j];
  const need = w => w.length <= 2 ? 1 : w.length < 5 ? .66 : .7;
  // The recogniser sometimes stutters (غيرير for غير), so also compare with repeats collapsed.
  // A changed verb prefix (يعلمون / تعلمون) is a real mistake even though one letter differs.
  function near(e, h) {
    if (/^[يتن]/.test(e) && /^[يتن]/.test(h) && e[0] !== h[0] && e.slice(1) === h.slice(1)) return 0;
    return Math.max(sim(e, h), sim(e, h.replace(/(..)\1/g, '$1').replace(/(.)\1/g, '$1')));
  }
  function strip(H, f, E) {
    if (E && sim((E[0] || '') + (E[1] || ''), f[0] + f[1]) > .7) return H;
    if (H.length < f.length) return H.length && H.every((h, i) => sim(h, f[i]) >= .6) ? [] : H;
    return f.reduce((s, w, i) => s + sim(w, H[i]), 0) / f.length > .7 ? H.slice(f.length) : H;
  }
  // Greedy CTC: [{w, t0, t1}] with times in model frames.
  function decode(lp, T, V, vocab, blank) {
    const out = []; let prev = -1;
    for (let t = 0; t < T; t++) {
      let k = 0, v = -Infinity;
      for (let c = 0, o = t * V; c < V; c++) if (lp[o + c] > v) { v = lp[o + c]; k = c; }
      if (k !== blank && k !== prev) {
        const p = vocab[k] || '';
        if (p.startsWith('▁') || !out.length) out.push({ w: p.replace('▁', ''), t0: t, t1: t });
        else { out[out.length - 1].w += p; out[out.length - 1].t1 = t; }
      }
      prev = k;
    }
    return out.filter(x => x.w && x.w !== '<unk>');
  }
  root.Tasmi = { sk, words, sim, align, decode };
})(typeof self !== 'undefined' ? self : globalThis);
