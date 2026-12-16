// ═══════════════════════════════════════════════════════════════════════════════
// fx.js — Visual feedback engine ("game feel")
// Load AFTER script.js and menu.js. script.js's VFXManager.play() forwards every
// gameplay event here via FX.handle(name, data).
//
//  • Canvas particle layer (sparks, rings, shards, slash streaks) — additive glow
//  • Screen shake (trauma model, honours the Screen Shake setting + reduced-motion)
//  • Hit-stop (brief sim freeze on impactful hits) and slow-motion
//  • Banners (wave / clear / warning / spell-card / countdown), damage vignette,
//    low-HP pulse, ultimate letterbox bars + speed lines
//  • Everything scales with Perf.params() so weak devices degrade gracefully
// ═══════════════════════════════════════════════════════════════════════════════

const FX_CHAR_COLORS = {
  Reimu:  { main: [255, 74, 90],   alt: [255, 235, 235], name: 'Fantasy Seal' },
  Marisa: { main: [255, 210, 74],  alt: [255, 255, 210], name: 'Master Spark' },
  Yukari: { main: [179, 107, 255], alt: [240, 220, 255], name: 'Eye Manifestation' },
  Youmu:  { main: [127, 240, 224], alt: [230, 255, 250], name: 'Swordmaster' },
  Reisen: { main: [255, 122, 200], alt: [255, 225, 245], name: 'Execution' },
};

const FX = {
  W: 600, H: 400,
  canvas: null, ctx: null, ready: false,
  parts: [],
  flashes: [],
  trauma: 0,
  shakeEnabled: true,
  reduced: false,
  beam: null,
  speedLines: null,
  _last: 0,
  _raf: 0,
  _lastSparkAt: 0,
  _lastBossSparkAt: 0,
  _lastBanner: { key: '', t: 0 },
  frameEl: null,
  vignetteEl: null,
  barsEl: null,
  bannerEl: null,

  // ── setup ───────────────────────────────────────────────────────────────────
  init() {
    this.frameEl = document.querySelector('.Gameframe');
    if (!this.frameEl) return;
    try { this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { this.reduced = false; }

    const mk = (tag, id) => {
      const el = document.createElement(tag);
      el.id = id;
      this.frameEl.appendChild(el);
      return el;
    };
    this.canvas = mk('canvas', 'fx-canvas');
    this.vignetteEl = mk('div', 'fx-vignette');
    this.barsEl = mk('div', 'fx-bars');
    this.barsEl.innerHTML = '<i></i><i></i>';
    this.bannerEl = mk('div', 'fx-banner');
    this.ctx = this.canvas.getContext('2d');

    this.refreshSettings();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    if (typeof Perf !== 'undefined') Perf.onChange = () => this.resize();
    this.ready = !!this.ctx;
  },

  refreshSettings() {
    const s = Safe.getJSON('dg_settings', null);
    this.shakeEnabled = !(s && s.screenShake === false);
  },

  resize() {
    if (!this.canvas) return;
    const q = Perf.params();
    const scale = (typeof LAYOUT !== 'undefined' && LAYOUT.scale) ? LAYOUT.scale : 1;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const res = Math.max(0.5, Math.min(2, scale * dpr)) * q.res;
    this.canvas.width  = Math.round(this.W * res);
    this.canvas.height = Math.round(this.H * res);
    this.res = res;
  },

  // ── helpers ─────────────────────────────────────────────────────────────────
  hex(c) {
    if (Array.isArray(c)) return c;
    if (typeof c !== 'string') return [255, 255, 255];
    let h = c.replace('#', '');
    if (h.length === 3) h = h.split('').map(x => x + x).join('');
    const n = parseInt(h, 16);
    return Number.isFinite(n) ? [(n >> 16) & 255, (n >> 8) & 255, n & 255] : [255, 255, 255];
  },

  charPalette() {
    const id = (typeof state !== 'undefined') ? state.player.characterId : 'Reimu';
    return FX_CHAR_COLORS[id] || FX_CHAR_COLORS.Reimu;
  },

  enemyInfo(d) {
    const v = (typeof ENEMY_VARIANTS !== 'undefined' && d && d.enemyId) ? ENEMY_VARIANTS[d.enemyId] : null;
    const size = (v && v.size) || 48;
    return { cx: (d.x || 0) + size / 2, cy: (d.y || 0) + size / 2, size, color: this.hex((v && v.color) || '#ffffff') };
  },

  count(n) {
    const q = Perf.params();
    return Math.max(1, Math.round(n * q.density));
  },

  // ── primitives ──────────────────────────────────────────────────────────────
  add(p) {
    const cap = Perf.params().cap;
    if (this.parts.length >= cap) this.parts.shift();
    this.parts.push(p);
    this.wake();
  },

  burst(x, y, o = {}) {
    const n = this.count(o.count || 10);
    const col = this.hex(o.color || [255, 255, 255]);
    const alt = o.alt ? this.hex(o.alt) : null;
    const speed = o.speed || 3;
    const life = o.life || 28;
    for (let i = 0; i < n; i++) {
      const a = (o.angle !== undefined ? o.angle : 0) + (Math.random() - 0.5) * (o.spread !== undefined ? o.spread : Math.PI * 2)
        + (o.spread === undefined ? 0 : 0);
      const s = speed * (0.35 + Math.random() * 0.9);
      const c = (alt && Math.random() < 0.35) ? alt : col;
      this.add({
        k: o.kind || 0, x, y,
        vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: life * (0.6 + Math.random() * 0.6), max: life,
        size: (o.size || 2.2) * (0.6 + Math.random() * 0.8),
        r: c[0], g: c[1], b: c[2],
        drag: o.drag !== undefined ? o.drag : 0.92, grav: o.grav || 0,
        rot: Math.random() * 6.28, spin: (Math.random() - 0.5) * 0.4,
      });
    }
  },

  ring(x, y, o = {}) {
    const c = this.hex(o.color || [255, 255, 255]);
    this.add({
      k: 2, x, y, vx: 0, vy: 0,
      life: o.life || 22, max: o.life || 22,
      size: o.r0 || 4, grow: ((o.r1 || 40) - (o.r0 || 4)) / (o.life || 22),
      width: o.width || 2,
      r: c[0], g: c[1], b: c[2], drag: 1, grav: 0, rot: 0, spin: 0,
    });
  },

  streak(x1, y1, x2, y2, o = {}) {
    const c = this.hex(o.color || [255, 255, 255]);
    this.add({
      k: 5, x: x1, y: y1, x2, y2, vx: 0, vy: 0,
      life: o.life || 12, max: o.life || 12,
      size: o.width || 3, r: c[0], g: c[1], b: c[2], drag: 1, grav: 0, rot: 0, spin: 0,
    });
  },

  flash(color, alpha = 0.5, ms = 220) {
    const f = this.reduced ? 0.5 : 1;
    this.flashes.push({ c: this.hex(color), a: alpha * f, life: ms, max: ms });
    this.wake();
  },

  shake(amount) {
    if (!this.shakeEnabled) return;
    const m = this.reduced ? 0.3 : 1;
    this.trauma = Math.min(1, this.trauma + amount * m);
    this.wake();
  },

  hitStop(ms) {
    if (this.reduced || typeof state === 'undefined') return;
    if (Perf.level === 'low') ms *= 0.6;
    state.hitStopMs = Math.max(state.hitStopMs || 0, ms);
  },

  slowmo(scale, ms) {
    if (this.reduced || typeof state === 'undefined') return;
    state.timeScale = scale;
    state.timeScaleMs = ms;
  },

  vibrate(ms) {
    if (!this.shakeEnabled) return;
    try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* ignore */ }
  },

  vignette(rgb, strength = 0.6, ms = 420) {
    if (!this.vignetteEl) return;
    const c = this.hex(rgb);
    this.vignetteEl.style.boxShadow = `inset 0 0 70px 26px rgba(${c[0]},${c[1]},${c[2]},${strength})`;
    try {
      this.vignetteEl.getAnimations().forEach(a => a.cancel());
      this.vignetteEl.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: 'ease-out' });
    } catch (e) { /* ignore */ }
  },

  setLowHp(on) {
    if (this.frameEl) this.frameEl.classList.toggle('fx-lowhp', !!on);
  },

  banner(text, sub, kind = 'wave', ms = 1500) {
    if (!this.bannerEl) return;
    const key = kind + ':' + text;
    const now = performance.now();
    if (this._lastBanner.key === key && now - this._lastBanner.t < 700) return;
    this._lastBanner = { key, t: now };
    const el = document.createElement('div');
    el.className = 'fx-banner-item fx-banner--' + kind;
    el.style.setProperty('--fx-ms', ms + 'ms');
    const h = document.createElement('b'); h.textContent = text; el.appendChild(h);
    if (sub) { const s = document.createElement('small'); s.textContent = sub; el.appendChild(s); }
    this.bannerEl.appendChild(el);
    setTimeout(() => el.remove(), ms + 80);
  },

  // ── event router ────────────────────────────────────────────────────────────
  handle(name, d = {}) {
    if (!this.ready) return;
    try { this._handle(name, d); } catch (e) { if (typeof Guard !== 'undefined') Guard.report(e, 'fx:' + name); }
  },

  _handle(name, d) {
    const pal = this.charPalette();
    const now = performance.now();
    const p = (typeof state !== 'undefined') ? state.player : { x: 60, y: 180 };
    const pcx = (d.x !== undefined && (name.startsWith('player_') || name === 'barrier_break') ? d.x : p.x) + 18;
    const pcy = (d.y !== undefined && (name.startsWith('player_') || name === 'barrier_break') ? d.y : p.y) + 18;

    switch (name) {

      case 'bullet_hit': {
        if (now - this._lastSparkAt < 55) return;
        this._lastSparkAt = now;
        this.burst((d.x || 0) + 4, (d.y || 0) + 4, { count: 4, color: pal.main, alt: pal.alt, speed: 2.4, life: 14, size: 1.8, kind: 4 });
        break;
      }

      case 'enemy_hit': break;   // bullet_hit already covers the spark; the sprite flash is in script.js

      case 'boss_hit': {
        if (now - this._lastBossSparkAt < 90) return;
        this._lastBossSparkAt = now;
        const e = this.enemyInfo(d);
        this.burst(e.cx, e.cy, { count: 5, color: [255, 255, 255], alt: e.color, speed: 3, life: 16, size: 2, kind: 4 });
        this.shake(0.05);
        break;
      }

      case 'enemy_death': {
        const e = this.enemyInfo(d);
        this.ring(e.cx, e.cy, { color: e.color, r0: 6, r1: 46, life: 20, width: 3 });
        this.ring(e.cx, e.cy, { color: [255, 255, 255], r0: 3, r1: 28, life: 14, width: 2 });
        this.burst(e.cx, e.cy, { count: 20, color: e.color, alt: [255, 255, 255], speed: 4.6, life: 30, size: 2.6, kind: 3, grav: 0.04 });
        this.burst(e.cx, e.cy, { count: 8, color: [255, 255, 255], speed: 6, life: 16, size: 1.6, kind: 1 });
        this.shake(0.2);
        this.hitStop(32);
        break;
      }

      case 'boss_death': {
        const e = this.enemyInfo(d);
        const big = [e.color, [255, 255, 255], pal.main];
        for (let i = 0; i < 4; i++) this.ring(e.cx, e.cy, { color: big[i % 3], r0: 8, r1: 90 + i * 34, life: 26 + i * 6, width: 4 - i * 0.6 });
        this.burst(e.cx, e.cy, { count: 60, color: e.color, alt: [255, 255, 255], speed: 7, life: 46, size: 3.2, kind: 3, grav: 0.03 });
        this.burst(e.cx, e.cy, { count: 24, color: [255, 255, 255], speed: 10, life: 22, size: 1.8, kind: 1 });
        this.flash([255, 255, 255], 0.75, 420);
        this.shake(0.9);
        this.hitStop(150);
        this.slowmo(0.35, 700);
        break;
      }

      case 'player_hit': {
        this.ring(pcx, pcy, { color: [255, 70, 70], r0: 6, r1: 60, life: 18, width: 3 });
        this.burst(pcx, pcy, { count: 18, color: [255, 80, 80], alt: [255, 255, 255], speed: 5, life: 30, size: 2.4, kind: 3 });
        this.vignette([255, 20, 20], 0.7, 520);
        this.flash([255, 60, 60], 0.28, 180);
        this.shake(0.55);
        this.hitStop(85);
        this.vibrate(70);
        break;
      }

      case 'barrier_break': {
        this.ring(pcx, pcy, { color: [68, 255, 221], r0: 8, r1: 54, life: 18, width: 3 });
        this.burst(pcx, pcy, { count: 14, color: [68, 255, 221], alt: [220, 255, 250], speed: 4.4, life: 26, size: 2.2, kind: 3 });
        this.shake(0.22);
        this.hitStop(40);
        this.vibrate(25);
        break;
      }

      case 'player_death': {
        this.ring(pcx, pcy, { color: pal.main, r0: 8, r1: 140, life: 34, width: 4 });
        this.ring(pcx, pcy, { color: [255, 255, 255], r0: 4, r1: 90, life: 26, width: 2 });
        this.burst(pcx, pcy, { count: 46, color: pal.main, alt: [255, 255, 255], speed: 6.5, life: 50, size: 3, kind: 3, grav: 0.02 });
        this.flash([255, 255, 255], 0.6, 380);
        this.vignette([255, 0, 0], 0.8, 900);
        this.shake(0.8);
        this.vibrate([80, 40, 120]);
        break;
      }

      case 'player_revive': {
        this.ring(pcx, pcy, { color: [255, 221, 85], r0: 6, r1: 120, life: 32, width: 4 });
        this.ring(pcx, pcy, { color: [255, 255, 255], r0: 4, r1: 70, life: 24, width: 2 });
        this.burst(pcx, pcy, { count: 40, color: [255, 221, 85], alt: [255, 255, 255], speed: 5, life: 44, size: 2.4, kind: 4, grav: -0.05 });
        this.flash([255, 230, 140], 0.55, 420);
        this.vignette([255, 221, 85], 0.5, 700);
        this.shake(0.3);
        break;
      }

      case 'pickup':
      case 'golden_heart': {
        const col = d.color || (name === 'golden_heart' ? '#ffdd55' : '#ffffff');
        this.burst(pcx, pcy, { count: name === 'golden_heart' ? 22 : 10, color: col, alt: [255, 255, 255], speed: 2.8, life: 32, size: 2, kind: 4, grav: -0.04 });
        this.ring(pcx, pcy, { color: col, r0: 4, r1: name === 'golden_heart' ? 50 : 32, life: 16, width: 2 });
        if (name === 'golden_heart') this.flash([255, 221, 85], 0.25, 250);
        break;
      }

      case 'graze': {
        this.burst(d.x || 0, d.y || 0, { count: 2, color: [255, 255, 255], alt: pal.main, speed: 1.8, life: 10, size: 1.3, kind: 4 });
        break;
      }

      case 'player_shoot': {
        if (Perf.level !== 'high' || now - (this._lastMuzzle || 0) < 120) return;
        this._lastMuzzle = now;
        this.burst((d.x || 0) + 38, (d.y || 0) + 18, { count: 2, color: pal.main, speed: 1.6, life: 9, size: 1.6, angle: 0, spread: 0.8 });
        break;
      }

      case 'stage_start': {
        break;   // wave banner comes from wave_start
      }

      case 'wave_start': {
        if (d.boss) return;
        const n = (d.wave || 0) + 1;
        this.banner('WAVE ' + n, d.mode === 'endless' ? 'ENDLESS' : null, 'wave', 1400);
        break;
      }

      case 'wave_clear': {
        this.banner('WAVE CLEAR', null, 'clear', 1300);
        this.burst(this.W / 2, this.H / 2, { count: 26, color: pal.main, alt: [255, 255, 255], speed: 6, life: 40, size: 2.2, kind: 4, grav: 0.05 });
        break;
      }

      case 'boss_warning': {
        this.banner('WARNING', 'A powerful presence approaches', 'warning', 2200);
        this.vignette([255, 30, 30], 0.55, 1400);
        this.shake(0.18);
        break;
      }

      case 'boss_enter': {
        this.shake(0.3);
        break;
      }

      case 'game_over': {
        this.banner('GAME OVER', null, 'warning', 1800);
        break;
      }

      case 'victory': {
        this.banner('VICTORY', null, 'clear', 2400);
        for (let i = 0; i < 6; i++) {
          setTimeout(() => this.burst(80 + Math.random() * 440, 60 + Math.random() * 200,
            { count: 26, color: pal.main, alt: [255, 255, 255], speed: 5, life: 46, size: 2.4, kind: 4, grav: 0.05 }), i * 220);
        }
        break;
      }

      // ── ULTIMATES ──────────────────────────────────────────────────────────
      case 'ult_cutin_start': {
        this.barsEl.classList.add('on');
        this.vignette(pal.main, 0.55, 1600);
        this.shake(0.15);
        this.speedLines = { until: now + 900, c: pal.main };
        this.wake();
        break;
      }

      case 'ult_cutin_end': {
        this.barsEl.classList.remove('on');
        this.speedLines = null;
        this.banner(pal.name, 'SPELL CARD', 'spell', 1900);
        this.flash(pal.alt, 0.5, 260);
        break;
      }

      case 'reimu_bomb_burst': {
        (d.points || []).forEach((pt, i) => {
          if (i % 2 === 0 || Perf.level === 'high') {
            this.ring(pt.x, pt.y, { color: [255, 90, 100], r0: 4, r1: 40, life: 20, width: 2.5 });
            this.burst(pt.x, pt.y, { count: 5, color: [255, 70, 90], alt: [255, 255, 255], speed: 3.6, life: 26, size: 2, kind: 3 });
          }
        });
        this.flash([255, 255, 255], 0.65, 380);
        this.shake(0.8);
        break;
      }

      case 'marisa_beam_start': {
        this.beam = { x: d.x, y: d.y, h: d.h, w: d.w, until: now + (d.ms || 950) };
        this.flash([255, 255, 220], 0.7, 300);
        this.shake(0.7);
        this.ring(d.x, d.y, { color: [255, 240, 150], r0: 6, r1: 70, life: 22, width: 4 });
        this.wake();
        break;
      }

      case 'marisa_beam_end': {
        this.beam = null;
        break;
      }

      case 'yukari_bomb_hit': {
        (d.points || []).forEach(pt => {
          this.ring(pt.x, pt.y, { color: [190, 110, 255], r0: 50, r1: 6, life: 14, width: 3 });
          this.ring(pt.x, pt.y, { color: [255, 255, 255], r0: 6, r1: 56, life: 22, width: 2 });
          this.burst(pt.x, pt.y, { count: 14, color: [179, 107, 255], alt: [255, 255, 255], speed: 5, life: 30, size: 2.4, kind: 4 });
        });
        this.flash([200, 150, 255], 0.5, 320);
        this.shake(0.6);
        break;
      }

      case 'youmu_slash': {
        const len = (d.size || 70) * (d.big ? 1.6 : 1.1);
        const a = (d.rotation || 0) * Math.PI / 180 + Math.PI / 2;
        const dx = Math.cos(a) * len, dy = Math.sin(a) * len;
        this.streak(d.x - dx, d.y - dy, d.x + dx, d.y + dy, { color: d.big ? [255, 255, 255] : [140, 255, 240], life: d.big ? 18 : 9, width: d.big ? 7 : 2.5 });
        if (Perf.level !== 'low') this.burst(d.x, d.y, { count: d.big ? 16 : 3, color: [140, 255, 240], alt: [255, 255, 255], speed: d.big ? 6 : 3, life: 16, size: 1.6, kind: 1 });
        if (!d.big) this.shake(0.05);
        break;
      }

      case 'youmu_final_slash': {
        this.shake(0.9);
        this.flash([255, 255, 255], 0.8, 360);
        this.ring(this.W / 2, this.H / 2, { color: [140, 255, 240], r0: 10, r1: 260, life: 28, width: 5 });
        break;
      }

      case 'reisen_lockon': {
        (d.points || []).forEach(pt => {
          this.ring(pt.x, pt.y, { color: [255, 110, 190], r0: 54, r1: 10, life: 18, width: 2.5 });
        });
        break;
      }

      case 'reisen_impact': {
        this.ring(d.x, d.y, { color: [255, 122, 200], r0: 4, r1: 46, life: 16, width: 3 });
        this.burst(d.x, d.y, { count: 12, color: [255, 122, 200], alt: [255, 255, 255], speed: 5.4, life: 24, size: 2.2, kind: 1 });
        this.shake(0.25);
        break;
      }

      case 'bomb_clear': {
        (d.points || []).forEach(pt => this.burst(pt.x, pt.y, { count: 2, color: pal.main, alt: [255, 255, 255], speed: 2.2, life: 14, size: 1.6, kind: 4 }));
        break;
      }

      case 'bomb': {
        this.ring(pcx, pcy, { color: pal.main, r0: 8, r1: 150, life: 26, width: 4 });
        this.shake(0.25);
        break;
      }

      case 'pause': break;
      default: break;
    }
  },

  // ── loop ────────────────────────────────────────────────────────────────────
  wake() {
    if (this._raf) return;
    this._last = performance.now();
    this._raf = requestAnimationFrame((t) => this.loop(t));
  },

  idle() {
    return !this.parts.length && !this.flashes.length && this.trauma <= 0.001 && !this.beam && !this.speedLines;
  },

  loop(ts) {
    this._raf = 0;
    let dt = Math.min(50, ts - this._last || 16.7);
    this._last = ts;

    // Freeze FX while the pause menu is open (but keep animating during ultimates,
    // which pause the sim themselves).
    const frozen = typeof state !== 'undefined' && state.paused && !state.bombSequenceActive;
    if (!frozen) this.update(dt / 16.667, ts);
    this.render(ts);

    if (!this.idle() || frozen) this._raf = requestAnimationFrame((t) => this.loop(t));
    else this.applyShake(0);
  },

  update(k, ts) {
    const ps = this.parts;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      p.life -= k;
      if (p.life <= 0) { ps[i] = ps[ps.length - 1]; ps.pop(); continue; }
      if (p.k === 2) { p.size += p.grow * k; continue; }
      if (p.k === 5) continue;
      p.vx *= Math.pow(p.drag, k);
      p.vy *= Math.pow(p.drag, k);
      p.vy += p.grav * k;
      p.x += p.vx * k;
      p.y += p.vy * k;
      p.rot += p.spin * k;
    }
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      this.flashes[i].life -= k * 16.667;
      if (this.flashes[i].life <= 0) this.flashes.splice(i, 1);
    }

    // sustained Master Spark: particles + rumble along the beam
    if (this.beam) {
      if (ts > this.beam.until) this.beam = null;
      else {
        this.trauma = Math.max(this.trauma, this.shakeEnabled ? 0.45 : 0);
        const b = this.beam;
        for (let i = 0; i < this.count(3); i++) {
          const x = b.x + Math.random() * b.w;
          const y = b.y + (Math.random() - 0.5) * b.h * 0.9;
          this.add({ k: 4, x, y, vx: 2 + Math.random() * 3, vy: (Math.random() - 0.5) * 1.5, life: 18, max: 18, size: 2.2,
            r: 255, g: 245, b: 170, drag: 0.97, grav: 0, rot: 0, spin: 0.2 });
        }
      }
    }
    if (this.speedLines && ts > this.speedLines.until) this.speedLines = null;

    this.trauma = Math.max(0, this.trauma - 0.022 * k);
    this.applyShake(this.trauma);
  },

  applyShake(t) {
    if (!this.frameEl) return;
    if (t <= 0.001) {
      if (this._shaking) { this.frameEl.style.translate = ''; this.frameEl.style.rotate = ''; this._shaking = false; }
      return;
    }
    const scale = (typeof LAYOUT !== 'undefined' && LAYOUT.scale) ? LAYOUT.scale : 1;
    const m = t * t * 11 * scale;
    const x = (Math.random() * 2 - 1) * m;
    const y = (Math.random() * 2 - 1) * m;
    const r = (Math.random() * 2 - 1) * t * t * 1.1;
    this.frameEl.style.translate = x.toFixed(2) + 'px ' + y.toFixed(2) + 'px';
    this.frameEl.style.rotate = r.toFixed(3) + 'deg';
    this._shaking = true;
  },

  render(ts) {
    const ctx = this.ctx;
    if (!ctx) return;
    const res = this.res || 1;
    ctx.setTransform(res, 0, 0, res, 0, 0);
    ctx.clearRect(0, 0, this.W, this.H);

    // Master Spark glow
    if (this.beam) {
      const b = this.beam;
      const pulse = 0.75 + Math.sin(ts / 40) * 0.25;
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient(0, b.y - b.h / 2, 0, b.y + b.h / 2);
      g.addColorStop(0, 'rgba(255,230,120,0)');
      g.addColorStop(0.5, 'rgba(255,250,200,' + (0.35 * pulse) + ')');
      g.addColorStop(1, 'rgba(255,230,120,0)');
      ctx.fillStyle = g;
      ctx.fillRect(b.x, b.y - b.h / 2, b.w, b.h);
    }

    // Ultimate speed lines radiating from the player
    if (this.speedLines) {
      const sl = this.speedLines, c = sl.c;
      const cx = (typeof state !== 'undefined' ? state.player.x + 18 : 100);
      const cy = (typeof state !== 'undefined' ? state.player.y + 18 : 200);
      const fade = Math.max(0, (sl.until - ts) / 900);
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      const n = Perf.level === 'high' ? 36 : 18;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + (ts / 900);
        const r0 = 60 + ((ts / 3 + i * 53) % 140);
        const r1 = r0 + 80 + (i % 5) * 20;
        ctx.strokeStyle = 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (0.35 * fade) + ')';
        ctx.lineWidth = 1 + (i % 3);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.stroke();
      }
    }

    // Particles
    ctx.globalCompositeOperation = 'lighter';
    const ps = this.parts;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      const a = Math.max(0, Math.min(1, p.life / p.max));
      const col = 'rgba(' + p.r + ',' + p.g + ',' + p.b + ',' + a.toFixed(3) + ')';
      switch (p.k) {
        case 2: // ring
          ctx.strokeStyle = col; ctx.lineWidth = p.width * a + 0.5;
          ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size), 0, 6.2832); ctx.stroke();
          break;
        case 1: // streak along velocity
          ctx.strokeStyle = col; ctx.lineWidth = p.size; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 2.6, p.y - p.vy * 2.6); ctx.stroke();
          break;
        case 5: // fixed slash line
          ctx.strokeStyle = col; ctx.lineWidth = p.size * a + 0.5; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x2, p.y2); ctx.stroke();
          break;
        case 3: // shard
          ctx.fillStyle = col;
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
          ctx.fillRect(-p.size, -p.size * 0.4, p.size * 2, p.size * 0.8);
          ctx.restore();
          break;
        case 4: { // 4-point sparkle
          const s = p.size * (0.6 + a * 0.8);
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - s * 2); ctx.lineTo(p.x + s * 0.5, p.y); ctx.lineTo(p.x, p.y + s * 2); ctx.lineTo(p.x - s * 0.5, p.y);
          ctx.moveTo(p.x - s * 2, p.y); ctx.lineTo(p.x, p.y + s * 0.5); ctx.lineTo(p.x + s * 2, p.y); ctx.lineTo(p.x, p.y - s * 0.5);
          ctx.fill();
          break;
        }
        default:
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.5 + a * 0.5), 0, 6.2832); ctx.fill();
      }
    }

    // Full-frame flashes
    ctx.globalCompositeOperation = 'source-over';
    for (const f of this.flashes) {
      const a = Math.max(0, f.a * (f.life / f.max));
      ctx.fillStyle = 'rgba(' + f.c[0] + ',' + f.c[1] + ',' + f.c[2] + ',' + a.toFixed(3) + ')';
      ctx.fillRect(0, 0, this.W, this.H);
    }
  },

  // Remove everything instantly (new run / exit to lobby).
  reset() {
    this.parts.length = 0;
    this.flashes.length = 0;
    this.trauma = 0;
    this.beam = null;
    this.speedLines = null;
    this.applyShake(0);
    if (this.barsEl) this.barsEl.classList.remove('on');
    if (this.bannerEl) this.bannerEl.innerHTML = '';
    this.setLowHp(false);
    if (this.ctx) this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  },
};

FX.init();
