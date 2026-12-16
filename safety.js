// ═══════════════════════════════════════════════════════════════════════════════
// safety.js — Glitch protection, run-scoped timers, performance manager
// Load AFTER layout.js and BEFORE script.js (classic script, shared global scope).
//
//  • Safe     — localStorage helpers that never throw
//  • Guard    — global error capture, toast feedback, recovery dialog,
//               watchdogs (dead game loop / stuck bomb cutscene), auto-pause
//  • GameClock + gTimeout/gInterval/gClear
//             — timers driven by the *simulation* clock instead of wall time:
//               they freeze while paused / hit-stopped, and are wiped when a
//               run ends, so an old run can never leak bullets into a new one
//  • Perf     — rolling frame-time monitor + automatic quality scaling
// ═══════════════════════════════════════════════════════════════════════════════

// ─── SAFE STORAGE ─────────────────────────────────────────────────────────────
const Safe = {
  get(key, fallback = null) {
    try { const v = localStorage.getItem(key); return v === null ? fallback : v; }
    catch (e) { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, value); return true; } catch (e) { return false; }
  },
  getJSON(key, fallback = null) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
    catch (e) { return fallback; }
  },
  num(key, fallback = 0) {
    const n = Number(Safe.get(key, fallback));
    return Number.isFinite(n) ? n : fallback;
  },
};

// ─── SIMULATION CLOCK + RUN-SCOPED TIMERS ─────────────────────────────────────
const GameClock = {
  now: 0,
  nextId: 1,
  timers: new Map(),

  reset() { this.timers.clear(); this.now = 0; },

  add(fn, ms, repeat) {
    const id = this.nextId++;
    const delay = Math.max(0, Number(ms) || 0);
    this.timers.set(id, { fn, due: this.now + delay, every: repeat ? Math.max(16, delay) : 0 });
    return id;
  },

  clear(id) { this.timers.delete(id); },

  tick(dtMs) {
    this.now += dtMs;
    if (!this.timers.size) return;
    for (const [id, t] of this.timers) {
      if (t.due > this.now) continue;
      if (t.every) t.due = this.now + t.every; else this.timers.delete(id);
      try { t.fn(); } catch (e) { Guard.report(e, 'game-timer'); }
    }
  },
};
function gTimeout(fn, ms)  { return GameClock.add(fn, ms, false); }
function gInterval(fn, ms) { return GameClock.add(fn, ms, true); }
function gClear(id)        { GameClock.clear(id); }

// ─── PERFORMANCE / QUALITY MANAGER ────────────────────────────────────────────
const QUALITY_TABLE = {
  high:   { cap: 520, density: 1.0,  res: 1.0,  trails: true,  clouds: true,  glow: true  },
  medium: { cap: 260, density: 0.6,  res: 0.75, trails: true,  clouds: true,  glow: false },
  low:    { cap: 110, density: 0.3,  res: 0.5,  trails: false, clouds: false, glow: false },
};
const QUALITY_ORDER = ['high', 'medium', 'low'];

const Perf = {
  mode: Safe.get('dg_fx_quality', 'auto'),   // 'auto' | 'high' | 'medium' | 'low'
  level: 'high',
  avgMs: 16.7,
  fps: 60,
  _samples: [],
  _slowWindows: 0,
  _lastDowngrade: 0,
  onChange: null,

  params() { return QUALITY_TABLE[this.level] || QUALITY_TABLE.high; },

  setMode(mode) {
    if (!['auto', 'high', 'medium', 'low'].includes(mode)) mode = 'auto';
    this.mode = mode;
    Safe.set('dg_fx_quality', mode);
    if (mode !== 'auto') this._apply(mode, true);
    else this._apply(this._autoStart || 'high', true);
  },

  _apply(level, silent) {
    if (!QUALITY_TABLE[level]) return;
    const changed = level !== this.level;
    this.level = level;
    if (changed && typeof this.onChange === 'function') {
      try { this.onChange(level); } catch (e) { /* cosmetic */ }
    }
    if (changed && !silent) Guard.toast('Performance mode: ' + level.toUpperCase());
  },

  // Called once from the loading screen: pick a sensible starting level.
  initialLevel() {
    let level = 'high';
    try {
      const mem  = navigator.deviceMemory || 8;
      const cores = navigator.hardwareConcurrency || 8;
      const saver = navigator.connection && navigator.connection.saveData;
      if (mem <= 2 || cores <= 2 || saver) level = 'low';
      else if (mem <= 4 || cores <= 4) level = 'medium';
    } catch (e) { /* ignore */ }
    return level;
  },

  benchmark(frames = 36) {
    return new Promise(resolve => {
      const times = [];
      let last = 0;
      const step = (ts) => {
        if (last) times.push(ts - last);
        last = ts;
        if (times.length < frames) { requestAnimationFrame(step); return; }
        times.sort((a, b) => a - b);
        const med = times[Math.floor(times.length / 2)] || 16.7;
        resolve(med);
      };
      requestAnimationFrame(step);
      setTimeout(() => resolve(16.7), 2500);   // never block loading on a throttled tab
    });
  },

  start(benchMedianMs) {
    let level = this.initialLevel();
    if (benchMedianMs > 30) level = 'low';
    else if (benchMedianMs > 22 && level === 'high') level = 'medium';
    this._autoStart = level;
    this._apply(this.mode === 'auto' ? level : this.mode, true);
  },

  // Real frame time (ms) per rendered frame, fed from the game loop.
  frame(dtMs) {
    if (!(dtMs > 0) || dtMs > 1000) return;
    this._samples.push(dtMs);
    if (this._samples.length < 60) return;
    const sum = this._samples.reduce((a, b) => a + b, 0);
    this.avgMs = sum / this._samples.length;
    this.fps = Math.round(1000 / this.avgMs);
    this._samples.length = 0;
    if (this.mode !== 'auto') return;
    if (this.avgMs > 24) this._slowWindows++; else this._slowWindows = Math.max(0, this._slowWindows - 1);
    const now = performance.now();
    if (this._slowWindows >= 2 && now - this._lastDowngrade > 4000) {
      const i = QUALITY_ORDER.indexOf(this.level);
      if (i < QUALITY_ORDER.length - 1) {
        this._lastDowngrade = now;
        this._slowWindows = 0;
        this._apply(QUALITY_ORDER[i + 1], false);
      }
    }
  },
};

// ─── GUARD: ERRORS, TOASTS, RECOVERY ──────────────────────────────────────────
const Guard = {
  log: [],
  recent: [],
  dialogEl: null,
  toastEl: null,
  _toastTimer: 0,
  heartbeat: 0,         // last real timestamp the game loop ran
  _stallStrikes: 0,
  _bombSince: 0,

  context() {
    const c = { time: new Date().toISOString(), url: location.href, ua: navigator.userAgent };
    try {
      c.quality = Perf.level + ' (' + Perf.mode + ')';
      c.fps = Perf.fps;
      if (typeof state !== 'undefined') {
        c.mode = state.mode; c.wave = state.currentWave; c.character = state.player.characterId;
        c.hp = state.player.hp; c.enemies = state.enemies.length;
        c.enemyBullets = state.enemyBullets.length; c.running = state.running; c.paused = state.paused;
      }
    } catch (e) { /* ignore */ }
    return c;
  },

  isBenign(err) {
    const msg = String((err && (err.message || err.name)) || err || '');
    return /ResizeObserver|AbortError|NotAllowedError|play\(\) request|interrupted by|NotSupportedError|The operation was aborted/i.test(msg);
  },

  report(err, label) {
    if (this.isBenign(err)) return;
    const entry = {
      label: label || 'error',
      message: String((err && err.message) || err),
      stack: String((err && err.stack) || '').split('\n').slice(0, 6).join('\n'),
      ctx: this.context(),
    };
    this.log.push(entry);
    if (this.log.length > 25) this.log.shift();
    try { console.error('[guard]', entry.label, err); } catch (e) { /* ignore */ }

    const now = performance.now();
    this.recent.push(now);
    this.recent = this.recent.filter(t => now - t < 8000);

    if (this.recent.length >= 4) {
      this.recent.length = 0;
      this.showDialog('The game hit several errors in a row.');
    } else if (typeof state !== 'undefined' && state.running) {
      this.toast('⚠ Small glitch caught — game keeps going');
      this.sanitize();
    }
  },

  // Repairs the most common corrupted-state symptoms (NaN positions etc).
  sanitize() {
    try {
      if (typeof state === 'undefined') return;
      const p = state.player;
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) { p.x = p.targetX = 60; p.y = p.targetY = 180; }
      if (!Number.isFinite(p.targetX)) p.targetX = p.x;
      if (!Number.isFinite(p.targetY)) p.targetY = p.y;
      if (!Number.isFinite(p.hp) || p.hp < 0) p.hp = Math.max(1, p.hp || 1);
      const bad = b => !b || !Number.isFinite(b.x) || !Number.isFinite(b.y);
      for (const list of [state.enemyBullets, state.playerBullets]) {
        for (let i = list.length - 1; i >= 0; i--) {
          if (bad(list[i])) { try { list[i].el && list[i].el.remove(); } catch (e) { /* ignore */ } list.splice(i, 1); }
        }
      }
    } catch (e) { /* never throw from the safety net */ }
  },

  toast(text, ms = 2600) {
    try {
      if (!this.toastEl) {
        const el = document.createElement('div');
        el.id = 'guard-toast';
        el.setAttribute('role', 'status');
        document.body.appendChild(el);
        this.toastEl = el;
      }
      this.toastEl.textContent = text;
      this.toastEl.classList.add('show');
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => this.toastEl && this.toastEl.classList.remove('show'), ms);
    } catch (e) { /* ignore */ }
  },

  copyReport() {
    const text = JSON.stringify({ errors: this.log, now: this.context() }, null, 2);
    const done = () => this.toast('Debug report copied');
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, () => this.toast('Copy failed — see browser console'));
        return;
      }
    } catch (e) { /* fall through */ }
    this.toast('Clipboard unavailable — see browser console');
    console.log(text);
  },

  showDialog(reason) {
    if (this.dialogEl) return;
    const wasRunning = typeof state !== 'undefined' && state.running && !state.paused && !state.bombSequenceActive;
    try { if (wasRunning && typeof pauseGame === 'function') pauseGame(); } catch (e) { /* ignore */ }

    const wrap = document.createElement('div');
    wrap.id = 'guard-dialog';
    wrap.innerHTML =
      '<div class="guard-card" role="alertdialog" aria-live="assertive">' +
      '<h3>Something went wrong</h3>' +
      '<p></p>' +
      '<div class="guard-actions">' +
      '<button data-act="keep" class="menu-btn menu-btn--small">KEEP PLAYING</button>' +
      '<button data-act="wave" class="menu-btn menu-btn--small">RESTART WAVE</button>' +
      '<button data-act="lobby" class="menu-btn menu-btn--small menu-btn--danger">EXIT TO LOBBY</button>' +
      '<button data-act="copy" class="menu-btn menu-btn--small menu-btn--ghost">COPY REPORT</button>' +
      '</div></div>';
    wrap.querySelector('p').textContent =
      reason + ' Your progress is safe. Choose how to continue.';
    document.body.appendChild(wrap);
    this.dialogEl = wrap;

    wrap.addEventListener('click', (ev) => {
      const act = ev.target && ev.target.getAttribute && ev.target.getAttribute('data-act');
      if (!act) return;
      if (act === 'copy') { this.copyReport(); return; }
      this.closeDialog();
      try {
        if (act === 'keep') {
          this.sanitize();
          if (typeof state !== 'undefined' && state.running && state.paused && !state.bombSequenceActive) {
            if (typeof pauseOpen !== 'undefined' && pauseOpen) return;   // pause menu already owns it
            resumeGame();
          }
        } else if (act === 'wave') {
          if (typeof restartCurrentWave === 'function') restartCurrentWave();
        } else if (act === 'lobby') {
          if (typeof exitToLobbyFromPause === 'function') exitToLobbyFromPause();
        }
      } catch (e) { console.error('[guard] recovery action failed', e); }
    });
  },

  closeDialog() {
    if (this.dialogEl) { this.dialogEl.remove(); this.dialogEl = null; }
  },

  // ── Watchdogs ──────────────────────────────────────────────────────────────
  startWatchdogs() {
    setInterval(() => {
      if (typeof state === 'undefined') return;
      const now = performance.now();

      // 1) The game loop silently died (an uncaught error used to do this).
      if (state.running && !state.paused && !state.bombSequenceActive &&
          !document.hidden && this.heartbeat && now - this.heartbeat > 2500) {
        this._stallStrikes++;
        try { if (typeof startLoop === 'function') startLoop(); } catch (e) { /* ignore */ }
        this.heartbeat = now;
        this.toast('⚠ Game loop restarted');
        if (this._stallStrikes >= 3) { this._stallStrikes = 0; this.showDialog('The game loop kept stalling.'); }
      }

      // 2) A cinematic ultimate got stuck (e.g. a video that never fires 'ended').
      if (state.bombSequenceActive) {
        if (!this._bombSince) this._bombSince = now;
        if (now - this._bombSince > 30000) {
          this._bombSince = 0;
          try { if (typeof forceEndBombSequence === 'function') forceEndBombSequence('watchdog'); } catch (e) { /* ignore */ }
        }
      } else {
        this._bombSince = 0;
      }
    }, 1000);
  },

  // ── Auto-pause so the player never dies while the tab is in the background ──
  autoPause() {
    try {
      if (typeof uiMode === 'undefined' || typeof state === 'undefined') return;
      if (uiMode !== 'game' || !state.running || state.paused) return;
      if (state.bombSequenceActive || pauseOpen || this.dialogEl) return;
      openPause();
    } catch (e) { /* ignore */ }
  },
};

window.addEventListener('error', (e) => {
  if (!e || (!e.error && !e.message)) return;          // resource errors carry no message
  Guard.report(e.error || new Error(e.message), 'window.onerror');
});
window.addEventListener('unhandledrejection', (e) => {
  Guard.report(e.reason || new Error('Unhandled promise rejection'), 'promise');
});

document.addEventListener('visibilitychange', () => { if (document.hidden) Guard.autoPause(); });
window.addEventListener('pagehide', () => Guard.autoPause());

// Esc / P toggles pause during live gameplay.
window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' && e.key !== 'p' && e.key !== 'P') return;
  try {
    if (typeof uiMode === 'undefined' || uiMode !== 'game' || !state.running) return;
    if (state.bombSequenceActive || Guard.dialogEl) return;
    const pauseScreen = document.getElementById('screen-pause');
    const onPauseScreen = pauseScreen && pauseScreen.classList.contains('active');
    if (pauseOpen && onPauseScreen) { e.preventDefault(); closePauseAndResume(); }
    else if (!pauseOpen) { e.preventDefault(); openPause(); }
  } catch (err) { /* ignore */ }
});

Guard.startWatchdogs();
