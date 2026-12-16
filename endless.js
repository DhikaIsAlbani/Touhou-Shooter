// ═══════════════════════════════════════════════════════════════════════════════
// endless.js — Endless Mode: wave generator, scoring, speed ramp, records
// Load AFTER script.js (uses ENEMY_VARIANTS, state, showFloatingText) and BEFORE menu.js.
// ═══════════════════════════════════════════════════════════════════════════════
const ENDLESS_BEST_KEY = 'dg_endless_best';
const ENDLESS_LAST_KEY = 'dg_endless_last';

const Endless = {
  _pool: null,
  _t: 0,

  getBest() { return Math.max(0, Math.floor(Safe.num(ENDLESS_BEST_KEY, 0))); },
  getLast() { return Math.max(0, Math.floor(Safe.num(ENDLESS_LAST_KEY, 0))); },

  pool() {
    if (!this._pool) {
      const num = id => parseInt(id.replace(/\D+/g, ''), 10);
      this._pool = Object.keys(ENEMY_VARIANTS)
        .filter(id => /^(Fairy|Spirit)\d+$/.test(id))          // no mini-bosses, no Yuyuko
        .sort((a, b) => num(a) - num(b) || a.localeCompare(b));
    }
    return this._pool;
  },

  begin() {
    state.score = 0; state.streak = 0; state.speed = 1; this._t = 0;
    this.resetMedia();
  },

  // Smooth, continuous ramp tied to score: 1.0x -> ~2.2x
  speedForScore(score) { return 1 + 1.25 * (1 - Math.exp(-score / 30000)); },

  tick(dt) {
    this._t += dt;
    if (this._t < 500) return;
    this._t = 0;
    const sp = this.speedForScore(state.score);
    if (Math.abs(sp - state.speed) > 0.004) {
      const prevTier = Math.floor((state.speed - 1) * 5);
      state.speed = sp;
      this.applyMedia(sp);
      if (Math.floor((sp - 1) * 5) > prevTier) showFloatingText('SPEED UP  x' + sp.toFixed(2), 230, 20, '#ff9966');
    }
  },

  applyMedia(speed) {
    try {
      const v = document.getElementById('game-background');
      if (v) v.playbackRate = Math.min(1.6, 1 + (speed - 1) * 0.4);
      if (typeof AudioManager !== 'undefined' && AudioManager.bgmAudio && AudioManager.bgmTrack === 'game') {
        AudioManager.bgmAudio.playbackRate = Math.min(1.2, 1 + (speed - 1) * 0.15);
      }
    } catch (e) { /* cosmetic */ }
  },

  resetMedia() {
    try {
      const v = document.getElementById('game-background');
      if (v) v.playbackRate = 1;
      if (typeof AudioManager !== 'undefined' && AudioManager.bgmAudio) AudioManager.bgmAudio.playbackRate = 1;
    } catch (e) { /* cosmetic */ }
  },

  // n = zero-based wave number. Enemies repeat, never a boss.
  generate(n) {
    const ids = this.pool();
    const maxTier = Math.min(ids.length, 3 + Math.floor(n * 0.9));
    const swarm = n % 5 === 4;
    const count = Math.min(6, 1 + Math.floor((n + 1) / 3) + (swarm ? 2 : 0));
    const out = [];
    for (let i = 0; i < count; i++) {
      const id = ids[Math.floor(Math.random() * maxTier)];
      const v = ENEMY_VARIANTS[id] || {};
      const pool = v.patternPool && v.patternPool.length ? v.patternPool : ['straight'];
      const pattern = pool[Math.floor(Math.random() * pool.length)];
      const y = count === 1 ? 180 : 70 + (240 * i) / (count - 1);
      const hp = Math.round((12 + n * 2.4) * (swarm ? 0.7 : 1));
      out.push({
        id, hp, maxHp: hp,
        x: 650, y,
        anchorX: 440 + (i % 2) * 45, anchorY: y,
        patternInterval: Math.max(750, Math.round(2300 - n * 55 + Math.random() * 300)),
        pattern,
      });
    }
    return out;
  },

  onWaveClear(n) {
    const bonus = 100 + n * 25;
    addScore(bonus, false);
    showFloatingText('WAVE BONUS +' + bonus, 210, 60, '#7dffb0');
  },

  finish() {
    const score = Math.floor(state.score);
    const prevBest = this.getBest();
    const isNew = score > prevBest;
    Safe.set(ENDLESS_LAST_KEY, String(score));           // always the most recent run
    if (isNew) Safe.set(ENDLESS_BEST_KEY, String(score)); // best only if beaten
    return { score, best: Math.max(prevBest, score), isNew };
  },
};

function addScore(points, popup, x, y) {
  if (state.mode !== 'endless') return;
  state.score += points;
  state.hudDirty = true;
  if (popup) showFloatingText('+' + Math.round(points), x, y, '#ffe36e');
}

function awardKillScore(enemy) {
  if (state.mode !== 'endless') return;
  state.streak++;
  const mult = 1 + Math.min(1, state.streak * 0.05);            // up to x2.0 while undamaged
  const pts = (20 + (enemy.maxHp || 10) * 1.5) * mult;
  addScore(pts, true, enemy.x, enemy.y);
}
