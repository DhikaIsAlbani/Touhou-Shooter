// ═══════════════════════════════════════════════════════════════════════════════
// preloader.js — Boot / download screen
// Downloads and decodes every game asset BEFORE the menu is usable, so the first
// bullet, voice line, or ultimate cut-in never stalls. Also benchmarks the device
// to choose a starting effects quality.
//   • byte-weighted progress bar, current file, MB counter, tips
//   • parallel downloads with retry; failures listed with a Retry button
//   • "Continue anyway" appears on slow connections (rest keeps loading)
//   • file:// fallback (no fetch): uses <img>/<audio>/<video> element preloading
// Regenerate preload-manifest.js with tools/build-manifest.py when assets change.
// ═══════════════════════════════════════════════════════════════════════════════
(function () {
  const boot = document.getElementById('boot-screen');
  if (!boot) return;
  const $ = id => document.getElementById(id);
  const bar = $('boot-bar'), pct = $('boot-pct'), fileEl = $('boot-file'), mbEl = $('boot-mb'),
        tipEl = $('boot-tip'), btnSkip = $('boot-skip'), btnRetry = $('boot-retry'), noteEl = $('boot-note');

  const files = (window.PRELOAD_MANIFEST && window.PRELOAD_MANIFEST.files) || [];
  const total = files.reduce((a, f) => a + f.s, 0) || 1;
  const canFetch = typeof fetch === 'function' && location.protocol !== 'file:';
  const TIPS = [
    'Tip: the glowing core is your real hitbox — the sprite itself is harmless.',
    'Tip: graze bullets in Endless Mode for bonus score.',
    'Tip: ultimates clear the whole bullet field and give you a moment of safety.',
    'Tip: you get brief invulnerability after being hit — use it to reposition.',
    'Tip: press Esc or P to pause. The game also pauses if you switch tabs.',
    'Tip: Endless Mode speeds up as your score grows. Stay calm!',
  ];

  let loaded = 0, finished = false, failed = [], bench = 16.7, startedAt = performance.now();
  const bytesDone = new Map();

  function render(current) {
    const p = Math.min(100, Math.round((loaded / total) * 100));
    bar.style.width = p + '%';
    pct.textContent = p + '%';
    mbEl.textContent = (loaded / 1048576).toFixed(1) + ' / ' + (total / 1048576).toFixed(1) + ' MB';
    if (current) fileEl.textContent = current.split('/').slice(-2).join('/');
  }
  function addBytes(url, n) { bytesDone.set(url, (bytesDone.get(url) || 0) + n); loaded += n; }
  function settle(f) { const have = bytesDone.get(f.u) || 0; if (have < f.s) { loaded += f.s - have; bytesDone.set(f.u, f.s); } }

  async function fetchFile(f) {
    const res = await fetch(f.u, { cache: 'force-cache' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    if (res.body && res.body.getReader) {
      const reader = res.body.getReader();
      for (;;) { const { done, value } = await reader.read(); if (done) break; addBytes(f.u, value.length); render(f.u); }
    } else { const b = await res.arrayBuffer(); addBytes(f.u, b.byteLength); }
  }
  function elementLoad(f) {
    return new Promise((resolve, reject) => {
      let el, t = setTimeout(() => resolve(), 9000);     // never hang on a stubborn codec
      const ok = () => { clearTimeout(t); resolve(); };
      const bad = () => { clearTimeout(t); reject(new Error('load error')); };
      if (f.t === 'img') { el = new Image(); el.onload = ok; el.onerror = bad; el.src = f.u; }
      else if (f.t === 'video') { el = document.createElement('video'); el.preload = 'auto'; el.muted = true; el.onloadeddata = ok; el.onerror = bad; el.src = f.u; }
      else { el = new Audio(); el.preload = 'auto'; el.oncanplaythrough = ok; el.onloadeddata = ok; el.onerror = bad; el.src = f.u; }
    });
  }
  async function decodeImage(f) {
    if (f.t !== 'img' || f.s > 1500000) return;
    try { const im = new Image(); im.src = f.u; if (im.decode) await im.decode(); } catch (e) { /* decoding is a bonus */ }
  }

  async function loadOne(f) {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        if (canFetch) await fetchFile(f); else await elementLoad(f);
        settle(f); render(f.u);
        await decodeImage(f);
        return true;
      } catch (e) {
        bytesDone.set(f.u, 0);                                   // restart this file's progress contribution
        await new Promise(r => setTimeout(r, 400 * (attempt + 1)));
      }
    }
    return false;
  }

  async function pool(list, n) {
    let i = 0;
    await Promise.all(Array.from({ length: n }, async () => {
      while (i < list.length) {
        const f = list[i++];
        const ok = await loadOne(f);
        if (!ok) { failed.push(f); settle(f); }
      }
    }));
  }

  function finish(force) {
    if (finished) return;
    finished = true;
    clearInterval(tipTimer);
    try { Perf.start(bench); } catch (e) { /* ignore */ }
    boot.classList.add('done');
    setTimeout(() => boot.remove(), 700);
    if (typeof FX !== 'undefined') FX.resize();
    if (failed.length && typeof Guard !== 'undefined') Guard.toast(failed.length + ' file(s) could not be preloaded — they will load on demand', 4200);
    if (force && typeof Guard !== 'undefined') Guard.toast('Still loading in the background…', 3000);
  }

  async function run(list) {
    btnRetry.hidden = true;
    noteEl.textContent = '';
    failed = [];
    const normal = list.filter(f => f.t !== 'sfx');
    const sfx = list.filter(f => f.t === 'sfx');
    const sfxBytes = sfx.reduce((a, f) => a + f.s, 0);

    const tasks = [pool(normal, 6)];
    if (sfx.length) {
      if (canFetch && typeof AudioManager !== 'undefined' && AudioManager.preloadAllSfx) {
        let last = 0;
        tasks.push(AudioManager.preloadAllSfx((done, count) => {
          const upTo = Math.round(sfxBytes * done / count); loaded += upTo - last; last = upTo; render('sfx/…');
        }).then(() => { loaded += sfxBytes - last; }));
      } else { tasks.push(pool(sfx, 6)); }       // file://: element preload instead of decode
    }
    await Promise.all(tasks);
    render('');
    if (failed.length) {
      noteEl.textContent = failed.length + ' file(s) failed to download. Check your connection.';
      btnRetry.hidden = false;
      btnSkip.hidden = false;
      fileEl.textContent = 'Some files are missing';
      return;
    }
    fileEl.textContent = 'Ready!';
    bar.style.width = '100%'; pct.textContent = '100%';
    setTimeout(() => finish(false), 250);
  }

  // Slow-connection escape hatch (everything keeps loading in the background).
  setTimeout(() => { if (!finished) { btnSkip.hidden = false; noteEl.textContent = 'Slow connection detected — you can continue while the rest downloads.'; } }, 12000);
  setTimeout(() => finish(true), 120000);                      // absolute failsafe
  btnSkip.addEventListener('click', () => finish(true));
  btnRetry.addEventListener('click', () => { const again = failed.slice(); loaded -= again.reduce((a, f) => a + f.s, 0); again.forEach(f => bytesDone.set(f.u, 0)); run(again); });

  let tipIdx = Math.floor(Math.random() * TIPS.length);
  tipEl.textContent = TIPS[tipIdx];
  const tipTimer = setInterval(() => { tipIdx = (tipIdx + 1) % TIPS.length; tipEl.textContent = TIPS[tipIdx]; }, 3500);

  Perf.benchmark().then(m => { bench = m; });
  render('');
  if (!files.length) { fileEl.textContent = 'Ready!'; setTimeout(() => finish(false), 200); }
  else run(files);
})();
