// Runs the recitation model on this device. No audio leaves the browser.
importScripts('ort.wasm.min.js', '../engine.js');
const BASE = self.location.href.replace(/[^/]*$/, ''), SR = 16000, HOP = 6400, FULL = 133482206, PARTS = 5, ZIP = 107427036;
// Threads need cross-origin isolation, which the standalone site sets in _headers.
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 2) - 1)) : 1; ort.env.wasm.wasmPaths = BASE;
let sess, vocab, buf = new Float32Array(0), done = [], fresh = 0, busy = false, ending = false, gen = 0;

async function load() {
  // The model ships gzipped in parts; unzip while downloading.
  let got = 0, n = 0, rd = null;
  const zip = new ReadableStream({ async pull(c) {
    for (;;) {
      if (!rd) {
        if (n === PARTS) return c.close();
        const r = await fetch(BASE + 'model' + n + '.bin'); if (!r.ok) throw new Error('model' + n + ' ' + r.status);
        rd = r.body.getReader(); n++;
      }
      const { done: end, value } = await rd.read(); if (end) { rd = null; continue; }
      got += value.length; postMessage({ t: 'load', p: got / ZIP }); return c.enqueue(value);
    }
  } });
  const all = new Uint8Array(FULL), un = zip.pipeThrough(new DecompressionStream('gzip')).getReader(); let at = 0;
  for (;;) { const { done: end, value } = await un.read(); if (end) break; all.set(value, at); at += value.length; }
  if (at !== FULL) throw new Error('size ' + at);
  vocab = await (await fetch(BASE + 'vocab.json')).json();
  sess = await ort.InferenceSession.create(all, { executionProviders: ['wasm'], logSeverityLevel: 3 });
  await hear(new Float32Array(SR)); // first run is slow; get it over with
  postMessage({ t: 'ready' });
}
async function hear(a) {
  const o = await sess.run({ audio_signal: new ort.Tensor('float32', a, [1, a.length]), length: new ort.Tensor('int64', BigInt64Array.from([BigInt(a.length)]), [1]) });
  const l = o.log_probs, T = l.dims[1], per = a.length / T;
  return Tasmi.decode(l.data, T, l.dims[2], vocab, 1024).filter(x => !/نهايةدرس/.test(x.w)).map(x => ({ w: x.w, a: x.t0 * per, b: (x.t1 + 1) * per }));
}
const loud = a => { let m = 0; for (let i = 0; i + 1600 <= a.length; i += 1600) { let s = 0; for (let k = i; k < i + 1600; k += 4) s += a[k] * a[k]; m = Math.max(m, s / 400); } return Math.sqrt(m) > 0.004; };
// Where to cut: inside the latest real pause (0.3 s), since the model hears one phrase at a time best.
// Token times cannot be used for this: a long madd looks like a gap between tokens.
function quiet(a, force) {
  const F = 800, N = 6, e = [];
  for (let i = 0; i + F <= a.length; i += F) { let s = 0; for (let k = i; k < i + F; k++) s += a[k] * a[k]; e.push(s / F); }
  const loud = [...e].sort((x, y) => y - x)[Math.floor(e.length * .2)]; const soft = a.length > SR * 6 ? .03 : .01; let best = Infinity, at = 0;
  for (let i = e.length - N - 4; i >= 20; i--) {
    let m = 0; for (let k = 0; k < N; k++) m = Math.max(m, e[i + k]);
    if (m < loud * soft) return (i + N / 2) * F;
    if (i < e.length - 40 && m < best) { best = m; at = i; }
  }
  return force && at ? (at + N / 2) * F : 0;
}
async function tick() {
  if (busy || !sess || (!ending && fresh < HOP)) return;
  busy = true; const g = gen, a = buf, last = ending; fresh = 0;
  try {
    const ws = a.length > SR * .3 && loud(a) ? await hear(a) : [];
    if (g !== gen) return;
    postMessage({ t: 'words', w: done.concat(ws.map(x => x.w)), last });
    if (last) { ending = false; reset(); return; }
    if (!ws.length) { if (a.length > SR * 4) buf = buf.slice(a.length - SR); }
    else if (a.length > SR * 2) {
      const c = quiet(a, a.length > SR * 12);
      if (c) { done = done.concat(ws.filter(x => (x.a + x.b) / 2 < c).map(x => x.w)); buf = buf.slice(c); }
    }
  } catch (e) { postMessage({ t: 'error', m: String(e && e.message || e) }); }
  finally { busy = false; if (g === gen && (ending || fresh >= HOP)) tick(); else if (ending) tick(); }
}
function reset() { buf = new Float32Array(0); done = []; fresh = 0; }
onmessage = e => {
  const d = e.data;
  if (d.t === 'load') load().catch(x => postMessage({ t: 'error', m: String(x && x.message || x), fatal: true }));
  if (d.t === 'start') { gen++; ending = false; reset(); }
  if (d.t === 'pcm') { const n = new Float32Array(buf.length + d.a.length); n.set(buf); n.set(d.a, buf.length); buf = n; fresh += d.a.length; tick(); }
  if (d.t === 'end') { ending = true; tick(); }
};
