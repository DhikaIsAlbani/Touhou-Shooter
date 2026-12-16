// ─── CONSTANTS ────────────────────────────────────────────────────────────────
const FRAME_W             = 600;
const FRAME_H             = 400;
const PLAYER_SIZE         = 36;
const ENEMY_SIZE          = 48;
const BULLET_SIZE         = 8;
const ENEMY_BULLET_SPEED  = 2.5;
const GOLDEN_HEARTS_MAX   = 3;   // revival charges cap — see Golden Heart drops
const BOMB_START_COUNT    = 3;   // placeholder bomb economy — see triggerBomb()
const BOMB_COOLDOWN_MS    = 5000; // time before another bomb can be used after one ends

// ─── SIMULATION / HITBOX TUNING ───────────────────────────────────────────────
const STEP_MS              = 1000 / 60; // fixed simulation step: identical speed on 60/120/144 Hz screens
const MAX_STEPS_PER_FRAME  = 4;         // lag catch-up cap — beyond this we drop time instead of spiralling
const PLAYER_HITBOX_R      = 6;         // radius (px) of the player's real hitbox (the glowing core), not the whole sprite
const BULLET_HIT_SCALE     = 0.8;       // enemy-bullet hit radius = 80% of its logical radius
const GRAZE_PAD            = 15;        // extra radius (px) in which a passing bullet counts as a graze
const HIT_INVULN_MS        = 1500;      // invulnerability after losing HP
const BARRIER_INVULN_MS    = 550;       // invulnerability after a barrier absorbs a hit
const REVIVE_INVULN_MS     = 2200;      // invulnerability after a Golden Heart revive
const bossBarEl    = document.getElementById('bossbar');
const bossBarFill  = document.getElementById('bossbar-fill');
const bossBarName  = document.getElementById('bossbar-name');
const bossBarPhase = document.getElementById('bossbar-phase');

// ─── AUDIO HOOK ───────────────────────────────────────────────────────────────
// Thin, safe wrapper around menu.js's AudioManager placeholder — a no-op until
// real audio files are wired up there.
function sfx(name) {
  if (typeof AudioManager !== 'undefined') AudioManager.playSFX(name);
}

function playUltimateVoice(characterId, context) {
  if (typeof AudioManager !== 'undefined' && typeof AudioManager.playVoice === 'function') {
    return AudioManager.playVoice(characterId, context);
  }
  return null;
}
function bgm(track) {
  if (typeof AudioManager !== 'undefined') AudioManager.playBGM(track);
}
// ─── VFX PLACEHOLDER SYSTEM ───────────────────────────────────────────────────
// Visual effects are intentionally empty for now.
// Gameplay can call vfx(name, data) safely before actual effects are designed.

const VFX_EVENTS = new Set([
  // Combat
  'player_shoot',
  'bullet_hit',
  'enemy_hit',
  'enemy_death',
  'player_hit',
  'player_death',

  // Enemy / Boss
  'enemy_spawn',
  'boss_warning',
  'boss_enter',
  'boss_hit',
  'boss_phase',
  'boss_death',

  // Items
  'pickup',
  'golden_heart',
  'barrier_break',
  'player_revive',

  // Bomb
  'bomb',
  'yukari_bomb_start',
  'yukari_eye_appear',
  'yukari_eye_open',
  'yukari_bomb_hit',
  'yukari_bomb_end',
  'youmu_bomb_start',
  'youmu_slash_barrage',
  'youmu_final_slash',
  'youmu_bomb_hit',
  'youmu_bomb_end',
  'reisen_bomb_start',
  'reisen_lockon',
  'reisen_launch',
  'reisen_bomb_hit',
  'reisen_bomb_end',

  // Stage / Game
  'wave_clear',
  'stage_start',
  'game_over',
  'victory',

  // Extended feedback events (fx.js)
  'wave_start',
  'graze',
  'ult_cutin_start',
  'ult_cutin_end',
  'reimu_bomb_burst',
  'marisa_beam_start',
  'marisa_beam_end',
  'youmu_slash',
  'reisen_impact',
  'bomb_clear',

  // UI
  'ui_click',
  'ui_confirm',
  'ui_back',
  'pause',
]);

const VFXManager = {

  enabled: true,

  play(name, data = {}) {
    if (!this.enabled) return;

    if (!VFX_EVENTS.has(name)) {
      console.warn(`[vfx] Unknown event: ${name}`);
      return;
    }

    // Route existing gameplay events to the real SFX manager.
    // AudioManager's per-event cooldowns suppress duplicate legacy sfx()+vfx() pairs.
    if (typeof AudioManager !== 'undefined' && typeof AudioManager.playSFX === 'function') {
      AudioManager.playSFX(name, data);
    }

    // Visual layer lives in fx.js — it never throws into gameplay (FX.handle is guarded).
    if (typeof FX !== 'undefined') FX.handle(name, data);
    //
    // Legacy notes on the event payload:
    //
    // data may contain:
    //   x, y
    //   color
    //   characterId
    //   enemyId
    //   enemyType
    //   bossPhase
    //   damage
    //   etc.
    //
    // Nothing is rendered yet.
  },
};

function vfx(name, data = {}) {
  if (typeof VFXManager !== 'undefined') {
    VFXManager.play(name, data);
  }
}

// ─── CHARACTER TEXTURES ─────────────────────────────────────────────────────
const CHARACTER_TEXTURES = {
  Reimu:  './assets/characters/reimu.png',
  Marisa: './assets/characters/marisa.png',
  Yukari: './assets/characters/yukari.png',
  Youmu:  './assets/characters/youmu.png',
  Reisen: './assets/characters/reisen.png',
};

// ─── ENEMY TEXTURES ────────────────────────────────────────────────────────
const ENEMY_TEXTURES = {
  Fairy1:  './assets/enemies/fairies/icefairy',
  Spirit1: './assets/enemies/spirits/hauntedspirit',
  Fairy2:  './assets/enemies/fairies/firefairy',
  Spirit2: './assets/enemies/spirits/skullspirit',
  Fairy3:  './assets/enemies/fairies/greenfairy',
  Spirit3: './assets/enemies/spirits/firespirit',
  Fairy4:  './assets/enemies/fairies/humanfairy',
  Spirit4: './assets/enemies/spirits/lightningspirit',
  Fairy5:  './assets/enemies/fairies/ashfairy',
  Spirit5: './assets/enemies/spirits/skullfirespirit',
  Fairy6: './assets/enemies/fairies/shadowfairy',
  Spirit6: './assets/enemies/spirits/shadowspirit',
  Fairy7: './assets/enemies/fairies/crystalfairy',
  Spirit7: './assets/enemies/spirits/crystalspirit',
  Fairy8: './assets/enemies/fairies/toxicfairy',
  Spirit8: './assets/enemies/spirits/plaguespirit',
  Fairy9: './assets/enemies/fairies/celestialfairy',
  Spirit9: './assets/enemies/spirits/cosmicspirit',
  Fairy10: './assets/enemies/fairies/mechfairy',
  Spirit10: './assets/enemies/spirits/clockworkspirit',
  Youkai1: './assets/enemies/youkai/kasaobake',
  Youkai2: './assets/enemies/youkai/chochinobake',
  Youkai3: './assets/enemies/youkai/karasu',
  Youkai4: './assets/enemies/youkai/nue',
  Youkai5: './assets/enemies/youkai/kogasa',
  Yuyuko: './assets/bosses/yuyuko',
};

// ─── PLAYER BULLET TEXTURES ────────────────────────────────────────────────
const PLAYER_BULLET_TEXTURES = {
  reimu_needle: './assets/bullets/jail-talisman.gif',
  reimu_orb:    './assets/bullets/yin-yang.gif',
  // Yukari
  yukari_cube:  './assets/bullets/tesser.gif',

  // Youmu
  youmu_slash:  './assets/bullets/slasm.gif',

};
const LASER_TEXTURES = {
      // Reisen
    reisen_laser: './assets/bullets/reisenlaser.png',
    master_spark: "./assets/lasers/master_spark.png",
};
const MARISA_ORBS = [
  './assets/bullets/marisa_orb1.gif',
  './assets/bullets/marisa_orb2.gif',
  './assets/bullets/marisa_orb3.gif',
  './assets/bullets/marisa_orb4.gif',
  './assets/bullets/marisa_orb5.gif',
];

// ─── ENEMY BULLET TEXTURES ─────────────────────────────────────────────────
const ENEMY_BULLET_TEXTURES = {
  fairy_red:  './assets/bullets/enemyfire1.png',
  spirit_blue: './assets/bullets/enemyice2.png',
  fairy_gold: './assets/bullets/enemyvoid3.png',
  spirit_void: './assets/bullets/enemystar4.png',
  fairy_ice: './assets/bullets/enemyplasma5.png',
  spirit_fire: './assets/bullets/enemyruby6.png',

  // Shadow
  shadow_fairy:  './assets/bullets/enemyshadow6.png',
  shadow_spirit: './assets/bullets/enemyshadow6-2.png',

  // Crystal
  crystal_fairy:  './assets/bullets/enemycrystal7.png',
  crystal_spirit: './assets/bullets/enemycrystal7-2.png',

  // Toxic / Plague
  toxic_fairy:  './assets/bullets/enemytoxic8.png',
  plague_spirit: './assets/bullets/enemyplague9.png',

  // Celestial / Cosmic
  celestial_fairy: './assets/bullets/enemycelestial10.png',
  cosmic_spirit: './assets/bullets/enemycosmic11.png',

  // Mechanical
  mech_fairy:   './assets/bullets/enemymech12.png',
  clock_spirit: './assets/bullets/enemyclock13.png',

  // Kasa Obake
  kasa:      './assets/bullets/kasa.png',
  glowkasa:  './assets/bullets/glowkasa.png',

  // Chōchin Obake
  cho:      './assets/bullets/cho.png',
  glowcho:  './assets/bullets/glowcho.png',

  // Karasu Tengu
  tengu_orb:    './assets/bullets/tenguorb.png',
  tengu_orb2:   './assets/bullets/tenguorb2.png',
  tengu_feather:'./assets/bullets/tengufeather.png',

  // Kogasa Tatara
  kogasa_kasa:    './assets/bullets/kogasakasa.png',
  kogasa_orb:     './assets/bullets/kogasaorb.png',
  kogasa_redorb:  './assets/bullets/kogasaredorb.png',
  kogasa_minikasa:'./assets/bullets/kogasaminikasa.png',

  // Nue Houjuu
  nue_red:     './assets/bullets/nuered.png',
  nue_blue:    './assets/bullets/nueblue.png',
  nue_green:   './assets/bullets/nuegreen.png',
  nue_yellow:  './assets/bullets/nueyellow.png',
  nue_rainbow: './assets/bullets/nuerainbow.png',
  nue_flame:   './assets/bullets/nueflame.png',

  // Yuyuko
  yuko_spirit:      './assets/bullets/yukospirit.png',
  sakura_heavy:     './assets/bullets/energedsakura.png',
  sakura_shielded:  './assets/bullets/shieldedsakura.png',
  sakura_quick:     './assets/bullets/quicksakura.png',
  sakura:           './assets/bullets/sakura.png',
};

// ─── TRAIL CONFIG ─────────────────────────────────────────────────────────────
// Each bullet type can carry a trail. Keyed by trailKey string.
// colors: CSS values head→tail
const TRAIL_DEFS = {
  reimu_needle: {
    length:  7,
    spacing: 7,    // px behind head per particle
    colors:  ['#ff6644', '#dd8855', '#ccaa88', '#bbbbaa', 'rgba(200,200,180,0)'],
    size:    8,
  },
  reimu_orb: {
    length:  8,
    spacing: 6,
    colors:  ['rgba(255,255,255,0.9)', 'rgba(200,200,255,0.6)', 'rgba(150,150,220,0.3)', 'rgba(80,80,120,0)'],
    size:    6,
  },
};

// ─── REIMU UPGRADE SPEEDS ─────────────────────────────────────────────────────
const REIMU_SPEED_SLOW = 4.5;
const REIMU_SPEED_FAST = 7.5;

// ─── CHARACTER REGISTRY ───────────────────────────────────────────────────────
const CHARACTERS = {

  // ── REIMU ─────────────────────────────────────────────────────────────────
Reimu: {
  upgraded: false,

  shoot(p) {

    const spd = 7;
    const cx  = p.y + PLAYER_SIZE / 2;
    const px  = p.x + PLAYER_SIZE;

    // ── CENTER NEEDLE ─────────────────────────────────────
    state.playerBullets.push(
      makePlayerBullet(
        px + 8,
        cx - BULLET_SIZE / 2,
        spd,
        0,
        {
          color: '#ff4444',
          size: BULLET_SIZE,
          texture: 'reimu_needle',
          rotation: 90,
          renderScale: 2,
          trail: 'reimu_needle',
        }
      )
    );

    // ── ORBS ONLY AFTER UPGRADE ───────────────────────────
    if (!this.upgraded) return;

    // TOP ORB
    state.playerBullets.push(
      makePlayerBullet(
        px - 4,
        cx - 33,
        spd,
        0,
        {
          color: '#ffffff',
          size: 12,
          renderScale: 1.5,
          texture: 'reimu_orb',
          trail: 'reimu_orb',
        }
      )
    );

    // BOTTOM ORB
    state.playerBullets.push(
      makePlayerBullet(
        px - 4,
        cx + 25,
        spd,
        0,
        {
          color: '#ffffff',
          size: 12,
          renderScale: 1.5,
          texture: 'reimu_orb',
          trail: 'reimu_orb',
        }
      )
    );
  },
},

Marisa: {
  _hue: 0,

  shoot(p) {

    const spd = 7;
    const px  = p.x + PLAYER_SIZE;
    const cy  = p.y + PLAYER_SIZE / 2;

    // CENTER SHOT
    this._hue = (this._hue + 30) % 360;

    state.playerBullets.push(
      makePlayerBullet(
        px,
        cy,
        spd,
        0,
        {
          color: `hsl(${this._hue},100%,65%)`,
          size: 12,
          texture: 'marisa_orb',
        }
      )
    );

    const angle = Math.atan2(24, 150);

    // TOP ORB → DOWNWARD
    this._hue = (this._hue + 30) % 360;

    state.playerBullets.push(
      makePlayerBullet(
        px,
        cy - 24,
        spd * Math.cos(angle),
        spd * Math.sin(angle),
        {
          color: `hsl(${this._hue},100%,65%)`,
          size: 12,
          texture: 'marisa_orb',
        }
      )
    );

    // BOTTOM ORB → UPWARD
    this._hue = (this._hue + 30) % 360;

    state.playerBullets.push(
      makePlayerBullet(
        px,
        cy + 24,
        spd * Math.cos(angle),
        -spd * Math.sin(angle),
        {
          color: `hsl(${this._hue},100%,65%)`,
          size: 12,
          texture: 'marisa_orb',
        }
      )
    );
  },
},
  Yukari: {

  shoot(p) {

    const px = p.x + PLAYER_SIZE;
    const cy = p.y + PLAYER_SIZE / 2;

    [-28, 28].forEach(offset => {

      const b = makePlayerBullet(
        px,
        cy + offset,
        4.2,
        0,
        {
          texture: 'yukari_cube',
          size: 32,
          renderScale: 1,
          damage: 2.8,
          rotation: 0,
        }
      );

      b.track = true;
      b.turnSpeed = 0.025;
      b.maxTrackTime = 9999;

      state.playerBullets.push(b);
    });
  },
},
  Youmu: {

  shoot(p) {

    const slashCount =
      Math.random() < 0.5 ? 1 : 2;

    for (let i = 0; i < slashCount; i++) {

      const yOffset =
        (Math.random() - 0.5) * 180;

      const slash = makePlayerBullet(
        p.x + 180 + Math.random() * 140,
        p.y + yOffset,
        -0.5,
        0,
        {
          texture: 'youmu_slash',
          size: 64,
          renderScale: 1,
          damage: 4,
          rotation: -28,
        }
      );

      slash.life = 10;
      slash.slash = true;


      state.playerBullets.push(slash);
    }
  },
},
  Reisen: {

  shoot(p) {

    if (state.player._reisenLaser)
      return;

    const laser = makeLaser(
    p.x + PLAYER_SIZE + 0,
    p.y + PLAYER_SIZE / 2 - 3 + 0,
    {
        texture: 'reisen_laser',
        width: 1000,
        height: 64,
        damage: 0.1,
    }
);
state.player._reisenLaser = laser;
state.playerBullets.push(laser);
  },
},
};

const ENEMY_VARIANTS = {

  Fairy1: {
    color: '#ff6666',
    bulletColor: '#ff9999',
    bulletTexture: 'spirit_blue',
    bulletSize: 8,
    followPlayer: false,
    patternPool: ['straight'],
    upgradeChance: 0.10,
  },

  Spirit1: {
    color: '#8888ff',
    bulletColor: '#bbbbff',
    bulletTexture: 'fairy_ice',
    bulletSize: 10,
    followPlayer: true,
    patternPool: ['wave'],
    upgradeChance: 1,
  },

  Fairy2: {
    color: '#ffaa44',
    bulletColor: '#ffdd99',
    bulletTexture: 'fairy_red',
    bulletSize: 9,
    followPlayer: false,
    patternPool: ['spread'],
    upgradeChance: 0.18,
  },

  Spirit2: {
    color: '#cc66ff',
    bulletColor: '#eeccff',
    bulletTexture: 'spirit_void',
    bulletSize: 11,
    followPlayer: true,
    patternPool: ['autoTrack'],
    upgradeChance: 0.20,
  },

  Fairy3: {
    color: '#ff4444',
    bulletColor: '#ffaaaa',
    bulletTexture: 'toxic_fairy',
    bulletSize: 8,
    followPlayer: false,
    patternPool: ['burst'],
    upgradeChance: 0.22,
  },

  Spirit3: {
    color: '#66ffff',
    bulletColor: '#ccffff',
    bulletTexture: 'spirit_fire',
    bulletSize: 12,
    followPlayer: true,
    patternPool: ['wave', 'autoTrack'],
    upgradeChance: 0.25,
  },

  Fairy4: {
    color: '#ff2277',
    bulletColor: '#ff88aa',
    bulletTexture: 'celestial_fairy',
    bulletSize: 10,
    followPlayer: false,
    patternPool: ['spread', 'burst'],
    upgradeChance: 0.30,
  },

  Spirit4: {
    color: '#9955ff',
    bulletColor: '#ddbbff',
    bulletTexture: 'spirit_void',
    bulletSize: 12,
    followPlayer: true,
    patternPool: ['autoTrack', 'wave'],
    upgradeChance: 0.35,
  },

  Fairy5: {
    color: '#ff0033',
    bulletColor: '#ff99aa',
    bulletTexture: 'fairy_gold',
    bulletSize: 11,
    followPlayer: true,
    patternPool: ['spread', 'burst', 'straight'],
    upgradeChance: 0.40,
  },

  Spirit5: {
    color: '#5500aa',
    bulletColor: '#ddccff',
    bulletTexture: 'fairy_red',
    bulletSize: 13,
    followPlayer: true,
    patternPool: ['wave', 'burst', 'autoTrack'],
    upgradeChance: 0.45,
  },
  Fairy6: {
    color: '#ff6600', bulletColor: '#ffaa44', bulletTexture: 'shadow_fairy',
    bulletSize: 9, followPlayer: false,
    patternPool: ['spread', 'straight'], upgradeChance: 0.20,
  },
  Spirit6: {
    color: '#0066ff', bulletColor: '#44aaff', bulletTexture: 'shadow_spirit',
    bulletSize: 11, followPlayer: true,
    patternPool: ['wave', 'ring'], upgradeChance: 0.25,
  },
  Fairy7: {
    color: '#cc00ff', bulletColor: '#ee88ff', bulletTexture: 'crystal_fairy',
    bulletSize: 10, followPlayer: false,
    patternPool: ['burst', 'zigzag'], upgradeChance: 0.25,
  },
  Spirit7: {
    color: '#00ffaa', bulletColor: '#88ffcc', bulletTexture: 'crystal_spirit',
    bulletSize: 12, followPlayer: true,
    patternPool: ['spiral', 'autoTrack'], upgradeChance: 0.30,
  },
  Fairy8: {
    color: '#ff3300', bulletColor: '#ff7755', bulletTexture: 'toxic_fairy',
    bulletSize: 10, followPlayer: false,
    patternPool: ['burst', 'spread', 'straight'], upgradeChance: 0.30,
  },
  Spirit8: {
    color: '#3300ff', bulletColor: '#7766ff', bulletTexture: 'plague_spirit',
    bulletSize: 13, followPlayer: true,
    patternPool: ['wave', 'ring', 'autoTrack'], upgradeChance: 0.35,
  },
  Fairy9: {
    color: '#ff0066', bulletColor: '#ff55aa', bulletTexture: 'celestial_fairy',
    bulletSize: 11, followPlayer: true,
    patternPool: ['spiral', 'burst', 'spread'], upgradeChance: 0.35,
  },
  Spirit9: {
    color: '#6600cc', bulletColor: '#aa55ff', bulletTexture: 'cosmic_spirit',
    bulletSize: 14, followPlayer: true,
    patternPool: ['zigzag', 'ring', 'autoTrack'], upgradeChance: 0.40,
  },
  Fairy10: {
    color: '#ff2200', bulletColor: '#ff6644', bulletTexture: 'mech_fairy',
    bulletSize: 12, followPlayer: true,
    patternPool: ['burst', 'spiral', 'spread', 'straight'], upgradeChance: 0.40,
  },
  Spirit10: {
    color: '#220088', bulletColor: '#9955ff', bulletTexture: 'clock_spirit',
    bulletSize: 15, followPlayer: true,
    patternPool: ['wave', 'ring', 'zigzag', 'autoTrack'], upgradeChance: 0.45,
  },
// ── Mini-bosses ──
Youkai1: {
  name: 'Kasa Obake',
  color: '#884400',
  bulletColor: '#ffaa44',
  bulletTexture: null,
  bulletSize: 13,
  followPlayer: true,
  size: 44,
  patternPool: ['kasaRound'],
  upgradeChance: 1.0,
},

Youkai2: {
  name: 'Chōchin Obake',
  color: '#006644',
  bulletColor: '#44ffaa',
  bulletTexture: null,
  bulletSize: 14,
  followPlayer: true,
  size: 64,
  patternPool: ['choRapid'],
  upgradeChance: 1.0,
},

Youkai3: {
  name: 'Karasu Tengu',
  color: '#440088',
  bulletColor: '#cc66ff',
  bulletTexture: null,
  bulletSize: 15,
  followPlayer: false,
  size: 44,
  patternPool: ['tenguCorridor'],
  upgradeChance: 1.0,
},

Youkai4: {
  name: 'Nue Houjuu',
  color: '#880022',
  bulletColor: '#ff5577',
  bulletTexture: null,
  bulletSize: 16,
  followPlayer: true,
  size: 44,
  patternPool: ['nueDistraction'],
  upgradeChance: 1.0,
},

Youkai5: {
  name: 'Kogasa Tatara',
  color: '#004488',
  bulletColor: '#44aaff',
  bulletTexture: null,
  bulletSize: 16,
  followPlayer: true,
  size: 44,
  patternPool: ['kogasaChain'],
  upgradeChance: 1.0,
},

// ── Final Boss ──
Yuyuko: {
  color: '#ff88cc',
  bulletColor: '#ffccee',
  bulletTexture: null,
  bulletSize: 14,
  followPlayer: false,
  size: 54,
  patternPool: ['yuyukoSakura'],
  upgradeChance: 0,
  },
};

const killCounts = {}; // tracks kills per enemy id

function vari(enemy, key, fallback) {
  const v = ENEMY_VARIANTS[enemy.id];
  return (v && v[key] !== undefined) ? v[key] : fallback;
}
function varOnDeath(enemy, key, fallback) {
  const v = ENEMY_VARIANTS[enemy.id];
  return (v && v.onDeath && v.onDeath[key] !== undefined) ? v.onDeath[key] : fallback;
}

// ─── WAVE DEFINITIONS ─────────────────────────────────────────────────────────
const WAVES = [
  // W1 or 0 — tutorial: one slow fairy
  [{ id:'Fairy1', hp:10, maxHp:10, x:650, y:180, anchorX:650, anchorY:180, patternInterval:2400, pattern:'straight' }],

  // W2 — two enemies, gentle
  [
    { id:'Fairy2',  hp:14, maxHp:14, x:520, y:100, anchorX:460, anchorY:100, patternInterval:2000, pattern:'spread'   },
    { id:'Spirit1', hp:12, maxHp:12, x:520, y:280, anchorX:460, anchorY:280, patternInterval:2200, pattern:'wave'     },
  ],

  // W3
  [
    { id:'Fairy3',  hp:18, maxHp:18, x:650, y:80,  anchorX:465, anchorY:80,  patternInterval:1800, pattern:'burst'    },
    { id:'Spirit2', hp:16, maxHp:16, x:650, y:300, anchorX:465, anchorY:300, patternInterval:1900, pattern:'autoTrack'},
  ],

  // W4
  [
    { id:'Fairy4',  hp:20, maxHp:20, x:520, y:80,  anchorX:460, anchorY:80,  patternInterval:1600, pattern:'spread'   },
    { id:'Spirit3', hp:20, maxHp:20, x:520, y:300, anchorX:460, anchorY:300, patternInterval:1700, pattern:'wave'     },
  ],

  // W5 — first mini-boss
  [{ id:'Youkai1', hp:80, maxHp:80, x:650, y:175, anchorX:465, anchorY:175, patternInterval:2600, pattern:'kasaRound' }],

  // W6
  [
    { id:'Fairy5',  hp:24, maxHp:24, x:650, y:80,  anchorX:465, anchorY:80,  patternInterval:1500, pattern:'burst'    },
    { id:'Spirit4', hp:24, maxHp:24, x:650, y:300, anchorX:465, anchorY:300, patternInterval:1600, pattern:'autoTrack'},
  ],

  // W7
  [
    { id:'Fairy6',  hp:26, maxHp:26, x:520, y:80,  anchorX:460, anchorY:80,  patternInterval:1400, pattern:'zigzag'   },
    { id:'Spirit5', hp:28, maxHp:28, x:520, y:200, anchorX:460, anchorY:200, patternInterval:1500, pattern:'wave'     },
    { id:'Fairy6',  hp:26, maxHp:26, x:520, y:320, anchorX:460, anchorY:320, patternInterval:1400, pattern:'spread'   },
  ],

  // W8
  [
    { id:'Fairy7',  hp:28, maxHp:28, x:650, y:80,  anchorX:465, anchorY:80,  patternInterval:1300, pattern:'spiral'   },
    { id:'Spirit6', hp:30, maxHp:30, x:650, y:300, anchorX:465, anchorY:300, patternInterval:1400, pattern:'ring'     },
  ],

  // W9
  [
    { id:'Fairy8',  hp:30, maxHp:30, x:520, y:80,  anchorX:460, anchorY:80,  patternInterval:1200, pattern:'burst'    },
    { id:'Spirit7', hp:32, maxHp:32, x:520, y:200, anchorX:460, anchorY:200, patternInterval:1300, pattern:'spiral'   },
    { id:'Fairy8',  hp:30, maxHp:30, x:520, y:320, anchorX:460, anchorY:320, patternInterval:1200, pattern:'spread'   },
  ],

  // W10 — second mini-boss
  [{ id:'Youkai2', hp:110, maxHp:110, x:650, y:175, anchorX:465, anchorY:175, patternInterval:1200, pattern:'choRapid' }],

  // W11
  [
    { id:'Fairy9',  hp:32, maxHp:32, x:650, y:80,  anchorX:465, anchorY:80,  patternInterval:1100, pattern:'zigzag'   },
    { id:'Spirit8', hp:34, maxHp:34, x:650, y:300, anchorX:465, anchorY:300, patternInterval:1200, pattern:'ring'     },
  ],

  // W12
  [
    { id:'Fairy10', hp:34, maxHp:34, x:520, y:80,  anchorX:460, anchorY:80,  patternInterval:1000, pattern:'burst'    },
    { id:'Spirit8', hp:36, maxHp:36, x:520, y:190, anchorX:460, anchorY:190, patternInterval:1100, pattern:'spiral'   },
    { id:'Spirit9', hp:36, maxHp:36, x:520, y:310, anchorX:460, anchorY:310, patternInterval:1100, pattern:'ring'     },
  ],

  // W13
  [
    { id:'Fairy10', hp:36, maxHp:36, x:650, y:80,  anchorX:465, anchorY:80,  patternInterval:900,  pattern:'zigzag'   },
    { id:'Spirit9', hp:38, maxHp:38, x:650, y:200, anchorX:465, anchorY:200, patternInterval:1000, pattern:'autoTrack'},
    { id:'Fairy10', hp:36, maxHp:36, x:650, y:320, anchorX:465, anchorY:320, patternInterval:900,  pattern:'spread'   },
  ],

  // W14
  [
    { id:'Spirit10', hp:42, maxHp:42, x:520, y:100, anchorX:460, anchorY:100, patternInterval:900,  pattern:'ring'     },
    { id:'Fairy10',  hp:38, maxHp:38, x:520, y:300, anchorX:460, anchorY:300, patternInterval:950,  pattern:'spiral'   },
  ],

  // W15 — third mini-boss
  [{ id:'Youkai3', hp:140, maxHp:140, x:650, y:175, anchorX:465, anchorY:175, patternInterval:1000, pattern:'tenguCorridor' }],

  // W16
  [
    { id:'Spirit10', hp:44, maxHp:44, x:650, y:80,  anchorX:465, anchorY:80,  patternInterval:850,  pattern:'zigzag'   },
    { id:'Spirit10', hp:44, maxHp:44, x:650, y:300, anchorX:465, anchorY:300, patternInterval:850,  pattern:'spiral'   },
  ],

  // W17
  [
    { id:'Fairy10',  hp:42, maxHp:42, x:520, y:80,  anchorX:460, anchorY:80,  patternInterval:800,  pattern:'burst'    },
    { id:'Spirit10', hp:46, maxHp:46, x:520, y:200, anchorX:460, anchorY:200, patternInterval:850,  pattern:'ring'     },
    { id:'Fairy10',  hp:42, maxHp:42, x:520, y:320, anchorX:460, anchorY:320, patternInterval:800,  pattern:'zigzag'   },
  ],

  // W18
  [
    { id:'Spirit10', hp:48, maxHp:48, x:650, y:90,  anchorX:465, anchorY:90,  patternInterval:780,  pattern:'spiral'   },
    { id:'Fairy10',  hp:44, maxHp:44, x:650, y:200, anchorX:465, anchorY:200, patternInterval:820,  pattern:'autoTrack'},
    { id:'Spirit10', hp:48, maxHp:48, x:650, y:310, anchorX:465, anchorY:310, patternInterval:780,  pattern:'ring'     },
  ],

  // W19
  [
    { id:'Spirit10', hp:50, maxHp:50, x:520, y:80,  anchorX:460, anchorY:80,  patternInterval:750,  pattern:'ring'     },
    { id:'Spirit10', hp:50, maxHp:50, x:520, y:200, anchorX:460, anchorY:200, patternInterval:750,  pattern:'spiral'   },
    { id:'Spirit10', hp:50, maxHp:50, x:520, y:320, anchorX:460, anchorY:320, patternInterval:750,  pattern:'zigzag'   },
  ],

  // W20 — fourth mini-boss
  [{ id:'Youkai4', hp:175, maxHp:175, x:650, y:175, anchorX:465, anchorY:175, patternInterval:900, pattern:'nueDistraction' }],

  // W21
  [
    { id:'Spirit10', hp:52, maxHp:52, x:650, y:80,  anchorX:465, anchorY:80,  patternInterval:700,  pattern:'ring'     },
    { id:'Fairy10',  hp:48, maxHp:48, x:650, y:190, anchorX:465, anchorY:190, patternInterval:750,  pattern:'burst'    },
    { id:'Spirit10', hp:52, maxHp:52, x:650, y:310, anchorX:465, anchorY:310, patternInterval:700,  pattern:'autoTrack'},
  ],

  // W22
  [
    { id:'Spirit10', hp:54, maxHp:54, x:520, y:80,  anchorX:460, anchorY:80,  patternInterval:660,  pattern:'spiral'   },
    { id:'Spirit10', hp:54, maxHp:54, x:520, y:200, anchorX:460, anchorY:200, patternInterval:660,  pattern:'ring'     },
    { id:'Fairy10',  hp:50, maxHp:50, x:520, y:320, anchorX:460, anchorY:320, patternInterval:700,  pattern:'zigzag'   },
  ],

  // W23
  [
    { id:'Fairy10',  hp:52, maxHp:52, x:650, y:80,  anchorX:465, anchorY:80,  patternInterval:630,  pattern:'burst'    },
    { id:'Spirit10', hp:56, maxHp:56, x:650, y:175, anchorX:465, anchorY:175, patternInterval:650,  pattern:'ring'     },
    { id:'Fairy10',  hp:52, maxHp:52, x:650, y:310, anchorX:465, anchorY:310, patternInterval:630,  pattern:'spread'   },
  ],

  // W24
  [
    { id:'Spirit10', hp:58, maxHp:58, x:520, y:80,  anchorX:460, anchorY:80,  patternInterval:600,  pattern:'spiral'   },
    { id:'Spirit10', hp:58, maxHp:58, x:520, y:200, anchorX:460, anchorY:200, patternInterval:600,  pattern:'zigzag'   },
    { id:'Spirit10', hp:58, maxHp:58, x:520, y:320, anchorX:460, anchorY:320, patternInterval:600,  pattern:'autoTrack'},
  ],

  // W25 — fifth mini-boss
  [{ id:'Youkai5', hp:220, maxHp:220, x:650, y:175, anchorX:465, anchorY:175, patternInterval:800, pattern:'kogasaChain' }],

  // W26 — final boss
  [{ id:'Yuyuko', hp:500, maxHp:500, x:650, y:160, anchorX:650, anchorY:160, patternInterval:700, pattern:'yuyukoSakura' }],
];

// ─── GAME STATE ───────────────────────────────────────────────────────────────
const state = {
  player: {
    x: 60, y: 180, targetX: 60, targetY: 180,
    hp: 5, maxHp: 5,
    barriers: 3,                 // barrier count
    goldenHearts: 0,             // revival charges — see reviveWithGoldenHeart()
    bombs: BOMB_START_COUNT,     // placeholder bomb economy — see triggerBomb()
    bombCooldown: 0,             // ms remaining before another bomb can be used
    shootInterval: 350,
    baseShootInterval: 350,
    lastShot: 0,
    characterId: 'Reimu',
    invulnMs: 0,                 // i-frames remaining (sim ms)
  },
  mode: 'story',                 // 'story' | 'endless'
  score: 0,
  streak: 0,                     // kills since last HP loss (score multiplier)
  speed: 1,                      // endless difficulty multiplier (bullets, fire rate)
  hitStopMs: 0,                  // sim freeze remaining (real ms) — see fx.js
  timeScale: 1,                  // slow-motion factor
  timeScaleMs: 0,
  _runGen: 0,                    // bumps every run — stale async work compares against it
  _loopToken: 0,                 // bumps whenever the loop restarts — stale rAF callbacks die
  _simTs: 0,
  _lastFrame: 0,
  _cdToken: 0,                   // resume-countdown cancel token
  _ended: false,
  _waveTransition: false,
  hudDirty: true,
  bombSequenceActive: false,     // true while a bomb cutscene/ultimate is playing out
  runElapsedMs: 0,                // elapsed play time this run (see tickPerfOverlay) — only advances while unpaused
  activeEffects: {               // temporary powerup timers (ms remaining)
    speedUp:  0,
    sizeUp:   0,
  },
  enemies: [],
  playerBullets: [],
  enemyBullets: [],
  dropItems: [],                 // falling pickups
  currentWave: 0,
  running: false,
  paused: false,                 // true while the pause menu (menu.js) is open
  lastTime: 0,
};

// ─── DOM REFS ─────────────────────────────────────────────────────────────────
const gameFrame = document.querySelector('.Gameframe');
const charEl    = document.querySelector('.character');
const trackpad  = document.querySelector('.mousetrackpad');
const heartsEl  = document.querySelector('.userhearts');
const enemyHPEl = document.querySelector('.enemyhealth');
const cloudLayer =
  document.querySelector('.cloud-layer');

function spawnCloud(x, y, size, speed, texture) {

  const cloud =
    document.createElement('img');

  cloud.className = 'cloud';

  cloud.src = texture;

  cloud.style.left = x + 'px';
  cloud.style.top  = y + 'px';
  cloud.style.zIndex =
  Math.random() < 0.5 ? 1 : 2;
  cloud.style.opacity =
  0.10 + Math.random() * 0.08;
  cloud.style.filter =
  `blur(${1 + Math.random() * 1.5}px)`;
  cloud.style.width = size + 'px';
  cloud.style.height = 'auto';

  cloud.style.animationDuration =
    speed + 's';

  cloudLayer.appendChild(cloud);

  // remove after drifting
  setTimeout(() => {
    cloud.remove();
  }, speed * 1000);
}

function applyCharacterTexture() {

  const id = state.player.characterId;
  const tex = CHARACTER_TEXTURES[id];

  if (tex) {

    charEl.style.background =
      `url('${tex}') center/cover no-repeat`;

    charEl.style.backgroundize = '100% 100%';
    charEl.style.imageRendering = 'pixelated';
    charEl.style.backgroundColor = 'transparent';
    charEl.style.boxShadow = 'none';
    charEl.style.width  = PLAYER_SIZE + 'px';
    charEl.style.height = PLAYER_SIZE + 'px';

  } else {

    charEl.style.background = '#fff';

  }
}
// ─── TRACKPAD ─────────────────────────────────────────────────────────────────
let lastMouseX = null, lastMouseY = null;
trackpad.addEventListener('mouseenter', (e) => { lastMouseX = e.clientX; lastMouseY = e.clientY; });
trackpad.addEventListener('mouseleave', () => { lastMouseX = null; lastMouseY = null; });
trackpad.addEventListener('mousemove', (e) => {
  if (!state.running || state.paused) return;
  if (lastMouseX === null) { lastMouseX = e.clientX; lastMouseY = e.clientY; return; }
  let dx = e.clientX - lastMouseX, dy = e.clientY - lastMouseY;
  lastMouseX = e.clientX; lastMouseY = e.clientY;
  dx /= LAYOUT.scale;   
  dy /= LAYOUT.scale;   
  state.player.targetX = Math.max(0, Math.min(FRAME_W - PLAYER_SIZE, state.player.targetX + dx));
  state.player.targetY = Math.max(0, Math.min(FRAME_H - PLAYER_SIZE, state.player.targetY + dy));
});
let lastTouchX = null, lastTouchY = null;
trackpad.addEventListener('touchstart', (e) => {
  lastTouchX = e.touches[0].clientX; lastTouchY = e.touches[0].clientY;
}, { passive: true });
trackpad.addEventListener('touchmove', (e) => {
  if (!state.running || state.paused || lastTouchX === null) return;
  e.preventDefault();
  let dx = e.touches[0].clientX - lastTouchX, dy = e.touches[0].clientY - lastTouchY;
  lastTouchX = e.touches[0].clientX; lastTouchY = e.touches[0].clientY;
  dx /= LAYOUT.scale;   
  dy /= LAYOUT.scale;   
  state.player.targetX = Math.max(0, Math.min(FRAME_W - PLAYER_SIZE, state.player.targetX + dx));
  state.player.targetY = Math.max(0, Math.min(FRAME_H - PLAYER_SIZE, state.player.targetY + dy));
}, { passive: false });

// ─── KEYBOARD MOVEMENT (fallback for PC users with the mousepad off) ──────────
// Only takes effect when the "MOUSEPAD" setting is off (see menu.js /
// layout.js's SETTINGS.TRACKPAD_ENABLED) — otherwise the trackpad is the
// only movement input, unchanged. Feeds the exact same targetX/targetY the
// trackpad uses, so it goes through identical smoothing/bounds logic.
const KEYBOARD_MOVE_KEYS = new Set(['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d']);
const KEYS_PRESSED = new Set();
const KEYBOARD_MOVE_SPEED = 4.2; // px per frame, roughly matching trackpad feel

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (!KEYBOARD_MOVE_KEYS.has(k)) return;
  if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
  if (typeof SETTINGS !== 'undefined' && SETTINGS.TRACKPAD_ENABLED) return; // mousepad is on — keyboard stays inactive
  e.preventDefault();
  KEYS_PRESSED.add(k);
});
window.addEventListener('keyup', (e) => {
  KEYS_PRESSED.delete(e.key.toLowerCase());
});

function applyKeyboardMovement() {
  if (typeof SETTINGS !== 'undefined' && SETTINGS.TRACKPAD_ENABLED) return;
  if (KEYS_PRESSED.size === 0) return;

  let dx = 0, dy = 0;
  if (KEYS_PRESSED.has('arrowleft')  || KEYS_PRESSED.has('a')) dx -= 1;
  if (KEYS_PRESSED.has('arrowright') || KEYS_PRESSED.has('d')) dx += 1;
  if (KEYS_PRESSED.has('arrowup')    || KEYS_PRESSED.has('w')) dy -= 1;
  if (KEYS_PRESSED.has('arrowdown')  || KEYS_PRESSED.has('s')) dy += 1;
  if (dx === 0 && dy === 0) return;
  if (dx !== 0 && dy !== 0) { dx *= 0.7071; dy *= 0.7071; } // normalize diagonal speed

  const p = state.player;
  p.targetX = Math.max(0, Math.min(FRAME_W - PLAYER_SIZE, p.targetX + dx * KEYBOARD_MOVE_SPEED));
  p.targetY = Math.max(0, Math.min(FRAME_H - PLAYER_SIZE, p.targetY + dy * KEYBOARD_MOVE_SPEED));
}

// ─── PERF OVERLAY: FPS + RUN TIMER (both toggleable in Settings) ──────────────
// Both are driven from here so they naturally pause with everything else —
// this only runs while state.running && !state.paused.

function formatRunTimer(ms) {
  const totalSec = Math.floor(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return m + ':' + String(s).padStart(2, '0');
}

function tickPerfOverlay(timestamp) {
  _fpsFrames++;
  if (!_fpsLast) _fpsLast = timestamp;
  if (timestamp - _fpsLast >= 500) {
    _fpsShown = Math.round((_fpsFrames * 1000) / (timestamp - _fpsLast));
    _fpsFrames = 0;
    _fpsLast = timestamp;
    const fpsEl = document.getElementById('fps-readout');
    if (fpsEl) fpsEl.textContent = 'FPS ' + _fpsShown;
    const timerEl = document.getElementById('timer-readout');
    if (timerEl) timerEl.textContent = formatRunTimer(state.runElapsedMs);
  }
}

// ─── BOMB ─────────────────────────────────────────────────────────────────────
// Reimu, Marisa, Yukari, Youmu, and Reisen have their real sequences below.
// Other characters keep the original lightweight placeholder (clears enemy
// bullets, no cutscene) until their own ultimates are designed — this
// branch is intentionally untouched.
function triggerBomb() {
  if (!state.running || state.paused) return;
  if (state.bombSequenceActive) return;
  if (state.player.bombs <= 0) return;
  if (state.player.bombCooldown > 0) return;

  state.player.bombs--;

  if (state.player.characterId === 'Reimu') {
    runBombSafely(runReimuBombSequence);
    return;
  }

  if (state.player.characterId === 'Marisa') {
    runBombSafely(runMarisaBombSequence);
    return;
  }

  if (state.player.characterId === 'Yukari') {
    runBombSafely(runYukariBombSequence);
    return;
  }

  if (state.player.characterId === 'Youmu') {
    runBombSafely(runYoumuBombSequence);
    return;
  }

  if (state.player.characterId === 'Reisen') {
    runBombSafely(runReisenBombSequence);
    return;
  }

  // ── Placeholder for every other character ──────────────────────────────
  state.enemyBullets.forEach(b => { removeTrail(b); b.el?.remove(); });
  state.enemyBullets.length = 0;

  showFloatingText('💥 BOMB! (placeholder)', state.player.x, state.player.y - 30, '#ffaa33');
  sfx('bomb');
  state.player.bombCooldown = BOMB_COOLDOWN_MS;
  updateHUD();
  vfx('bomb', {
  x: state.player.x,
  y: state.player.y,
});
}

const bombBtnEl = document.getElementById('btn-bomb');
if (bombBtnEl) bombBtnEl.addEventListener('click', triggerBomb);

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.key === 'x' || e.key === 'X') {
    if (!state.running || state.paused) return;
    e.preventDefault();
    triggerBomb();
  }
});

// ─── REIMU BOMB: "FANTASY SEAL" ULTIMATE ───────────────────────────────────────
// Sequence: freeze (reuses the existing pause system) → white flash → video
// cut-in (reimu_bomb_cutin_600x400.mp4) → white flash → one large lead
// talisman → a right-to-left sweep of diagonal talisman streams that settle
// into a fixed formation over the battlefield → brief charge/glow → all
// talismans explode simultaneously, damaging whatever they're covering →
// cleanup → resume + cooldown.
//
// The video is purely Reimu's character animation. Everything after it —
// every talisman, every explosion — is plain DOM/CSS driven, deterministic,
// and independent of the (paused) main game loop.

function wait(ms) {
  return new Promise((resolve, reject) => setTimeout(() => {
    if (state._runGen !== state._bombRunGen) {
      const e = new Error('run ended'); e.name = 'AbortError'; reject(e); return;   // stale ultimate: stop quietly
    }
    resolve();
  }, ms));
}

// Runs an ultimate; if it throws, the game is put back into a playable state.
function runBombSafely(fn) {
  state._bombRunGen = state._runGen;
  Promise.resolve().then(fn).catch(err => {
    if (err && err.name === 'AbortError') return;
    if (typeof Guard !== 'undefined') Guard.report(err, 'ultimate');
    forceEndBombSequence('error');
  });
}

// Plays the cut-in video, retrying muted if autoplay-with-sound is blocked,
// and resolves on 'ended' (with a safety-timeout fallback so the sequence
// can never get stuck waiting on a video that fails to fire that event).
async function playBombVideo(video) {
  video.currentTime = 0;
  video.volume = getVoiceVolume();

  try {
    await video.play();
  } catch (err) {
    video.muted = true;
    try { await video.play(); } catch (err2) { /* fall through to the timed fallback below */ }
  }

  // Start the long narrative voice with the actual MP4 playback, not on the
  // bomb-button press or opening flash.
  const cutinCharacters = {
    'bomb-cutin': 'Reimu',
    'marisa-bomb-cutin': 'Marisa',
    'yukari-bomb-cutin': 'Yukari',
    'youmu-bomb-cutin': 'Youmu',
    'reisen-bomb-cutin': 'Reisen',
  };
  const characterId = cutinCharacters[video.id];
  if (characterId) playUltimateVoice(characterId, 'ult_cutin');

  const fallbackMs = (isFinite(video.duration) ? video.duration * 1000 : 3900) + 600;
  await new Promise(resolve => {
    let done = false;
    const finish = () => { if (done) return; done = true; resolve(); };
    video.addEventListener('ended', finish, { once: true });
    setTimeout(finish, fallbackMs);
  });
}

function getVoiceVolume() {
  if (typeof AudioManager !== 'undefined' && typeof AudioManager.getVolume === 'function') {
    return AudioManager.getVolume('voice');
  }
  try {
    const raw = localStorage.getItem('dg_settings');
    const s = raw ? JSON.parse(raw) : null;
    const v = s && typeof s.voice === 'number' ? s.voice : 70;
    return Math.max(0, Math.min(100, v)) / 100;
  } catch (e) { return 0.7; }
}

// A talisman is a plain styled DOM element (reusing Reimu's existing needle
// texture/rendering path) with its own x/y bookkeeping — deliberately kept
// out of state.playerBullets, since this whole sequence runs while the main
// game loop is paused.
function createTalisman(x, y, size, angleDeg) {
  const el = createBulletEl({
    texture: 'reimu_needle',
    size,
    renderScale: 1,
    rotation: angleDeg,
  });
  el.classList.add('talisman');
  el.style.left = x + 'px';
  el.style.top  = y + 'px';
  return { el, x, y, size };
}

// Animates a talisman to a new position via CSS transition (the browser
// handles the interpolation — no per-frame loop needed) and resolves once
// the flight duration has elapsed.
function flyTalismanTo(t, targetX, targetY, durationMs) {
  return new Promise(resolve => {
    t.el.style.transition = `left ${durationMs}ms linear, top ${durationMs}ms linear`;
    void t.el.offsetWidth; // force a reflow so the transition actually applies
    t.el.style.left = targetX + 'px';
    t.el.style.top  = targetY + 'px';
    t.x = targetX;
    t.y = targetY;
    setTimeout(resolve, durationMs);
  });
}

// ── Shared bomb-sequence infrastructure (used by every character's ultimate) ──
function setBombUIHidden(hidden) {
  const settingsShortcutEl = document.getElementById('btn-settings-shortcut');
  const bombButtonEl       = document.getElementById('btn-bomb');
  if (settingsShortcutEl) settingsShortcutEl.style.display = hidden ? 'none' : '';
  if (bombButtonEl)       bombButtonEl.style.display = hidden ? 'none' : '';
  if (!hidden && typeof updateShortcutVisibility === 'function') updateShortcutVisibility();
}

async function bombFlash() {
  const flashEl = document.getElementById('bomb-flash');
  if (flashEl) flashEl.classList.add('active');
  await wait(120);
  if (flashEl) flashEl.classList.remove('active');
  await wait(150);
}

// Flash → play the given character's cut-in video (waits for it to actually
// end) → flash. Shared by every character so the video element is the only
// thing that changes between them.
async function playCutinSequence(videoId, fallbackMs = 3000) {
  await bombFlash();

  const videoEl = document.getElementById(videoId);
  vfx('ult_cutin_start', { characterId: state.player.characterId });
  if (videoEl) {
    videoEl.classList.add('active');
    await playBombVideo(videoEl);
    videoEl.classList.remove('active');
    videoEl.pause();
  } else {
    await wait(fallbackMs); // no video element found — hold roughly the same beat
  }

  vfx('ult_cutin_end', { characterId: state.player.characterId });
  await bombFlash();
}

function endBombSequence(cooldownMs = BOMB_COOLDOWN_MS) {
  clearBulletsAround(0, 0, 0, true);      // ultimates wipe the bullet field
  grantInvuln(1500);
  state.player.bombCooldown = cooldownMs;
  state.bombSequenceActive = false;
  setBombUIHidden(false);
  updateHUD();
  if (state.running) resumeGame();
}

async function runReimuBombSequence() {
  state.bombSequenceActive = true;
  pauseGame(); // freezes enemies, enemy bullets, and the game clock
  setBombUIHidden(true);

  sfx('bomb');
  vfx('bomb', { x: state.player.x, y: state.player.y });

  // ── Flash → cut-in → flash ──────────────────────────────────────────────
  await playCutinSequence('bomb-cutin');

  // ── Ultimate: one large lead talisman, straight forward off-screen ─────
  const p  = state.player;
  const leadSize = 52;
  const lead = createTalisman(
    p.x + PLAYER_SIZE,
    p.y + PLAYER_SIZE / 2 - leadSize / 2,
    leadSize,
    90
  );
  playUltimateVoice('Reimu', 'ult_attack');
  await flyTalismanTo(lead, FRAME_W + 60, lead.y, 480);
  lead.el.remove();

  // ── Continuous stream: rows of talismans fall straight down from off-
  //    screen top, one row right after the last, until the whole battlefield
  //    is covered — a continuous top-to-bottom curtain, not discrete bursts ──
  const cols = 5, rows = 6;
  const gridX0 = 170, gridX1 = 560;
  const gridY0 = 40,  gridY1 = 360;
  const talismanSize = 26;
  const travelMs = 380;
  const rowStaggerMs = 110;

  const talismans = [];

  for (let r = 0; r < rows; r++) {
    const targetY = gridY0 + (gridY1 - gridY0) * (r / (rows - 1));

    for (let c = 0; c < cols; c++) {
      const targetX = gridX0 + (gridX1 - gridX0) * (c / (cols - 1));
      const spawnY  = -30;

      // 180deg — the texture faces straight down for a pure vertical fall.
      const t = createTalisman(targetX, spawnY, talismanSize, 180);
      talismans.push(t);
      flyTalismanTo(t, targetX, targetY, travelMs); // not awaited — falls concurrently with the rest of its row
    }

    await wait(rowStaggerMs); // next row starts before this one lands — a continuous cascade
  }

  await wait(travelMs); // let the last row finish arriving

  // ── Charge / glow ────────────────────────────────────────────────────────
  talismans.forEach(t => t.el.classList.add('talisman--charging'));
  await wait(450);

  // ── Explode simultaneously — damage whatever the formation is covering ──
  talismans.forEach(t => t.el.classList.remove('talisman--charging'));
  talismans.forEach(t => t.el.classList.add('talisman--burst'));
  vfx('reimu_bomb_burst', { points: talismans.map(t => ({ x: t.x + t.size / 2, y: t.y + t.size / 2 })) });

  const hitEnemies = new Set();
  const talismanDamage = 14;

  state.enemies.forEach(enemy => {
    if (!enemy.alive) return;
    const eSize = vari(enemy, 'size', ENEMY_SIZE);

    talismans.forEach(t => {
      if (rectsOverlap(t.x, t.y, t.size, t.size, enemy.x, enemy.y, eSize, eSize)) {
        hitEnemies.add(enemy);
      }
    });
  });

  hitEnemies.forEach(enemy => {
    enemy.hp -= talismanDamage;
    flashHit(enemy.el);

    vfx(
      (enemy.id === 'Yuyuko' || enemy.id.startsWith('Youkai')) ? 'boss_hit' : 'enemy_hit',
      { x: enemy.x, y: enemy.y, enemyId: enemy.id, damage: talismanDamage }
    );

    if (enemy.hp <= 0) {
      enemy.alive = false;
      enemy.el.remove();
      if (enemy.hpBar) enemy.hpBar.wrap.remove();
      applyDeathRewards(enemy);

      vfx(
        (enemy.id === 'Yuyuko' || enemy.id.startsWith('Youkai')) ? 'boss_death' : 'enemy_death',
        { x: enemy.x, y: enemy.y, enemyId: enemy.id }
      );
    }
  });

  if (hitEnemies.size) {
    sfx('hit');
    checkWaveClear();
  }

  updateHUD();

  await wait(220);
  talismans.forEach(t => t.el.remove());

  endBombSequence();
}

// ─── MARISA BOMB: "MASTER SPARK" ULTIMATE ──────────────────────────────────────
// A completely new visual element — not Marisa's needle/orb bullet texture —
// since Master Spark is a single massive beam, not a swarm of small shots.
// Sequence: freeze → flash → video cut-in → flash → a bright charge spark at
// her muzzle → the beam snaps out to near-full frame width almost instantly →
// holds at full power → damages everything in its band → fades → resume +
// cooldown. The beam is deliberately sized to 75% of the frame's height
// (massive) while still leaving a visible margin above and below so it reads
// as a beam shape, not a plain screen-covering flash.
async function runMarisaBombSequence() {
  state.bombSequenceActive = true;
  pauseGame();
  setBombUIHidden(true);

  sfx('bomb');
  vfx('bomb', { x: state.player.x, y: state.player.y });

  await playCutinSequence('marisa-bomb-cutin');

  const p = state.player;
  const beamEl   = document.getElementById('marisa-beam');
  const chargeEl = document.getElementById('marisa-charge');

  const beamHeight  = FRAME_H * 0.75; // massive, but leaves margin above/below for shape
  const beamTop     = Math.max(0, Math.min(FRAME_H - beamHeight, p.y + PLAYER_SIZE / 2 - beamHeight / 2));
  const beamOriginX = p.x + PLAYER_SIZE;
  const beamFullWidth = FRAME_W - beamOriginX + 60; // reaches past the right edge

  // ── Charge: a bright spark builds at the muzzle before firing ──────────
  if (chargeEl) {
    chargeEl.style.left = (beamOriginX - 15) + 'px';
    chargeEl.style.top  = (p.y + PLAYER_SIZE / 2 - 15) + 'px';
    chargeEl.classList.remove('active');
    void chargeEl.offsetWidth; // restart the charge animation cleanly if reused
    chargeEl.classList.add('active');
  }
  await wait(400);
  if (chargeEl) chargeEl.classList.remove('active');
  playUltimateVoice('Marisa', 'ult_attack');

  // ── Fire: the beam snaps out to near-full length almost instantly ──────
  if (beamEl) {
    beamEl.style.transition = 'none';
    beamEl.style.left   = beamOriginX + 'px';
    beamEl.style.top    = beamTop + 'px';
    beamEl.style.height = beamHeight + 'px';
    beamEl.style.width  = '0px';
    beamEl.style.opacity = '1';
    beamEl.classList.add('active');
    void beamEl.offsetWidth; // commit the width:0 starting state
    beamEl.style.transition = 'width 200ms ease-out';
    beamEl.style.width = beamFullWidth + 'px';
  }
  vfx('marisa_beam_start', { x: beamOriginX, y: p.y + PLAYER_SIZE / 2, h: beamHeight, w: beamFullWidth, ms: 1000 });
  await wait(200);

  // ── Sustain: full-power hold ────────────────────────────────────────────
  await wait(750);

  // ── Damage: everything the beam's band is covering ─────────────────────
  const beamDamage = 40;
  const hitEnemies = [];

  state.enemies.forEach(enemy => {
    if (!enemy.alive) return;
    const eSize = vari(enemy, 'size', ENEMY_SIZE);
    const inBeamX = enemy.x + eSize > beamOriginX;
    const inBeamY = enemy.y + eSize > beamTop && enemy.y < beamTop + beamHeight;
    if (inBeamX && inBeamY) hitEnemies.push(enemy);
  });

  hitEnemies.forEach(enemy => {
    enemy.hp -= beamDamage;
    flashHit(enemy.el);

    vfx(
      (enemy.id === 'Yuyuko' || enemy.id.startsWith('Youkai')) ? 'boss_hit' : 'enemy_hit',
      { x: enemy.x, y: enemy.y, enemyId: enemy.id, damage: beamDamage }
    );

    if (enemy.hp <= 0) {
      enemy.alive = false;
      enemy.el.remove();
      if (enemy.hpBar) enemy.hpBar.wrap.remove();
      applyDeathRewards(enemy);

      vfx(
        (enemy.id === 'Yuyuko' || enemy.id.startsWith('Youkai')) ? 'boss_death' : 'enemy_death',
        { x: enemy.x, y: enemy.y, enemyId: enemy.id }
      );
    }
  });

  if (hitEnemies.length) {
    sfx('hit');
    checkWaveClear();
  }

  updateHUD();

  // ── Fade out ─────────────────────────────────────────────────────────────
  if (beamEl) {
    beamEl.style.transition = 'opacity 260ms ease-in';
    beamEl.style.opacity = '0';
  }
  vfx('marisa_beam_end');
  await wait(260);
  if (beamEl) {
    beamEl.classList.remove('active');
    beamEl.style.width = '0px';
    beamEl.style.opacity = '';
  }

  endBombSequence();
}

// ─── YUKARI BOMB: EYE MANIFESTATION ULTIMATE ───────────────────────────────────
// Not a projectile system. One eye creature is assigned to each enemy that is
// alive at the moment the bomb activates — a fixed snapshot taken once, no
// continuous spawning, no grid, no random positions. Every captured enemy
// takes exactly one hit through the game's normal damage/death/reward
// pipeline (same flashHit/applyDeathRewards/checkWaveClear path everything
// else uses) rather than any bespoke collision system.
//
// Only two sprites exist for this creature — closed and open — used purely
// as two animation frames (scale-in closed → stare → open/attack → close →
// scale-out). No third frame, no CSS-drawn mouth, no video.

const YUKARI_EYE_CLOSED_TEXTURE = './assets/vfx/yukari_eye_closed.png';
const YUKARI_EYE_OPEN_TEXTURE   = './assets/vfx/yukari_eye_open.png';
const YUKARI_BOMB_DAMAGE = 10;

function createYukariEye(enemy) {
  const eSize = vari(enemy, 'size', ENEMY_SIZE);
  const cx = enemy.x + eSize / 2;
  const cy = enemy.y + eSize / 2;
  const size = 56;

  // OPEN eye behind enemy
  const backEl = document.createElement('div');
  backEl.className = 'yukari-eye yukari-eye--back';
  backEl.style.width = size + 'px';
  backEl.style.height = size + 'px';
  backEl.style.left = (cx - size / 2) + 'px';
  backEl.style.top = (cy - size / 2) + 'px';
  backEl.style.backgroundImage = `url('${YUKARI_EYE_OPEN_TEXTURE}')`;
  backEl.style.transform = 'scale(0.15)';

  // CLOSED eye in front of enemy
  const frontEl = document.createElement('div');
  frontEl.className = 'yukari-eye yukari-eye--front';
  frontEl.style.width = size + 'px';
  frontEl.style.height = size + 'px';
  frontEl.style.left = (cx - size / 2) + 'px';
  frontEl.style.top = (cy - size / 2) + 'px';
  frontEl.style.backgroundImage = `url('${YUKARI_EYE_CLOSED_TEXTURE}')`;
  frontEl.style.transform = 'scale(0.15)';
  frontEl.style.opacity = '0';

  gameFrame.appendChild(backEl);
  gameFrame.appendChild(frontEl);

  return { backEl, frontEl, enemy };
}

async function runYukariBombSequence() {
  state.bombSequenceActive = true;
  pauseGame(); // freezes enemies, enemy bullets, and the game clock
  setBombUIHidden(true);

  sfx('bomb');
  vfx('yukari_bomb_start', { x: state.player.x, y: state.player.y });

  // ── Phase 2: cut-in ──────────────────────────────────────────────────────
  await playCutinSequence('yukari-bomb-cutin');

  // ── Phase 3: capture the enemies — a one-time snapshot, nothing added later ──
  const capturedEnemies = state.enemies.filter(e => e.alive);

  if (capturedEnemies.length === 0) {
    // Nothing alive to attack — still a complete, valid bomb use.
    vfx('yukari_bomb_end', { x: state.player.x, y: state.player.y });
    endBombSequence();
    return;
  }

  // ── Phase 4: open eye appears BEHIND the enemy ─────────────────────────────
  const eyes = capturedEnemies.map(enemy => createYukariEye(enemy));

  vfx('yukari_eye_appear', { count: eyes.length });
  sfx('yukari_eye_appear');

  eyes.forEach(eye => {
    eye.backEl.style.transition = 'transform 220ms ease-out';
    void eye.backEl.offsetWidth;
    eye.backEl.style.transform = 'scale(1.10)';
  });
  await wait(220);

  eyes.forEach(eye => {
    eye.backEl.style.transition = 'transform 110ms ease-in-out';
    eye.backEl.style.transform = 'scale(1.00)';
  });
  await wait(110);

  // ── Phase 5: stare — open eye remains BEHIND enemy ─────────────────────────
  await wait(500);

  // ── Phase 6: CLOSED eye manifests IN FRONT of enemy ───────────────────────
  const frontStaggerMs = 30;

  eyes.forEach((eye, i) => {
    setTimeout(() => {
      eye.frontEl.style.transition =
        'opacity 100ms ease-out, transform 140ms ease-out';

      eye.frontEl.style.opacity = '1';
      eye.frontEl.style.transform = 'scale(1.0)';
    }, i * frontStaggerMs);
  });

  vfx('yukari_eye_open', { count: eyes.length });
  sfx('yukari_eye_open');

  await wait(eyes.length * frontStaggerMs + 150);

  // ── Phase 7: front eye OPENS and attacks ───────────────────────────────────
  playUltimateVoice('Yukari', 'ult_attack');
  eyes.forEach(eye => {
    eye.frontEl.style.backgroundImage =
      `url('${YUKARI_EYE_OPEN_TEXTURE}')`;

    eye.frontEl.style.transition = 'transform 140ms ease-out';
    eye.frontEl.style.transform = 'scale(1.15)';
  });

  await wait(140);

  // ── Phase 8: attack — exactly one hit per captured enemy ───────────────────
  eyes.forEach(eye => {
    const enemy = eye.enemy;
    if (!enemy.alive) return;

    enemy.hp -= YUKARI_BOMB_DAMAGE;
    flashHit(enemy.el);

    vfx(
      (enemy.id === 'Yuyuko' || enemy.id.startsWith('Youkai'))
        ? 'boss_hit'
        : 'enemy_hit',
      {
        x: enemy.x,
        y: enemy.y,
        enemyId: enemy.id,
        damage: YUKARI_BOMB_DAMAGE
      }
    );

    if (enemy.hp <= 0) {
      enemy.alive = false;
      enemy.el.remove();

      if (enemy.hpBar) enemy.hpBar.wrap.remove();

      applyDeathRewards(enemy);

      vfx(
        (enemy.id === 'Yuyuko' || enemy.id.startsWith('Youkai'))
          ? 'boss_death'
          : 'enemy_death',
        {
          x: enemy.x,
          y: enemy.y,
          enemyId: enemy.id
        }
      );
    }
  });

  sfx('hit');
  vfx('yukari_bomb_hit', { count: eyes.length, points: eyes.map(e => { const sz = vari(e.enemy, 'size', ENEMY_SIZE); return { x: e.enemy.x + sz / 2, y: e.enemy.y + sz / 2 }; }) });
  updateHUD();

   // ── Phase 8: closure / disappearance ─────────────────────────────────────
  await wait(150);

  // Both eye layers close
  eyes.forEach(eye => {
    eye.frontEl.style.backgroundImage =
      `url('${YUKARI_EYE_CLOSED_TEXTURE}')`;
  });

  await wait(100);

  // Remove BOTH layers
  eyes.forEach(eye => {
    [eye.backEl, eye.frontEl].forEach(el => {
      el.style.transition =
        'transform 260ms ease-in, opacity 260ms ease-in';
      el.style.opacity = '0';
      el.style.transform = 'scale(0.2)';
    });
  });

  await wait(260);

  eyes.forEach(eye => {
    eye.backEl.remove();
    eye.frontEl.remove();
  });

  vfx('yukari_bomb_end', { x: state.player.x, y: state.player.y });
  sfx('yukari_bomb_end');

  // ── Phase 9: resume ──────────────────────────────────────────────────────
  endBombSequence();
  checkWaveClear();
}

// ─── YOUMU BOMB: SWORDMASTER ULTIMATE ──────────────────────────────────────────
// A dedicated, self-contained visual-effect element (.youmu-ultimate-slash) —
// deliberately NOT state.playerBullets and NOT built on makePlayerBullet().
// Youmu's normal gameplay slash projectile is completely untouched; this is a
// separate system that only exists for the duration of the bomb, entirely
// driven by setTimeout + CSS animation so it needs nothing from the (paused)
// main loop. Damage is decoupled from the individual slash visuals — exactly
// like Reimu's talisman formation and Yukari's eyes, a fixed enemy snapshot
// is hit through two controlled, explicit damage events (post-barrage and
// post-final-slash) rather than any per-frame/per-slash collision check.

const YOUMU_SLASH_DAMAGE = 8;        // first wave, applied once after the barrage
const YOUMU_FINAL_SLASH_DAMAGE = 20; // finishing blow, applied once after the final slash

// One momentary sword cut in space: appears at (x,y) with the given rotation,
// scales up to a peak then fades, and removes itself. Nothing about this
// touches state.playerBullets or normal bullet movement/collision code.
function spawnYoumuSlash({ x, y, rotation = 0, size = 70, delayMs = 0, lifeMs = 180, peakScale = 1.15, big = false }) {
  setTimeout(() => {
    const el = createBulletEl({
      texture: 'youmu_slash',
      size,
      renderScale: 1,
      rotation,
    });
    el.classList.add('youmu-ultimate-slash');
    if (big) el.classList.add('youmu-ultimate-slash--final');
    el.style.left = (x - size / 2) + 'px';
    el.style.top  = (y - size / 2) + 'px';
    el.style.setProperty('--slash-rot', rotation + 'deg');
    el.style.setProperty('--slash-life', lifeMs + 'ms');
    el.style.setProperty('--slash-peak', peakScale);
    el.classList.add('youmu-ultimate-slash--anim');
    vfx('youmu_slash', { x, y, rotation, size, big });

    setTimeout(() => el.remove(), lifeMs + 30);
  }, delayMs);
}

// Fires a barrage of "count" slashes with varied position/rotation/size so
// they read as cuts from multiple directions across the battlefield rather
// than a uniform pattern. Fire-and-forget — each one cleans itself up.
function spawnYoumuBarrage(count, windowMs) {
  // A mix of orientations so the barrage reads as diagonal/horizontal/
  // vertical/crossing cuts rather than one repeated angle.
  const rotations = [-45, 45, 0, 90, -30, 30, -60, 60, 20, -20];

  for (let i = 0; i < count; i++) {
    const isForeground = Math.random() < 0.35; // some big & close, some smaller & distant
    spawnYoumuSlash({
      x: 60 + Math.random() * 480,
      y: 20 + Math.random() * 360,
      rotation: rotations[Math.floor(Math.random() * rotations.length)] + (Math.random() * 16 - 8),
      size: isForeground ? 90 + Math.random() * 30 : 40 + Math.random() * 30,
      delayMs: Math.random() * windowMs,
      lifeMs: 140 + Math.random() * 100,
      peakScale: isForeground ? 1.25 : 1.1,
    });
  }
}

async function runYoumuBombSequence() {
  state.bombSequenceActive = true;
  pauseGame(); // freezes enemies, enemy bullets, and the game clock
  setBombUIHidden(true);

  sfx('bomb');
  vfx('youmu_bomb_start', { x: state.player.x, y: state.player.y });

  // ── Cut-in ────────────────────────────────────────────────────────────────
  await playCutinSequence('youmu-bomb-cutin');

  // ── Capture the enemies — a one-time snapshot, nothing added later ────────
  const capturedEnemies = state.enemies.filter(e => e.alive);

  if (capturedEnemies.length === 0) {
    vfx('youmu_bomb_end', { x: state.player.x, y: state.player.y });
    endBombSequence();
    checkWaveClear();
    return;
  }

  // ── Rapid barrage: dozens of fast, varied cuts across the battlefield ─────
  const barrageCount = 34;
  const barrageWindowMs = 480;

  vfx('youmu_slash_barrage', { count: barrageCount });
  sfx('youmu_slash_barrage');
  playUltimateVoice('Youmu', 'ult_attack');

  spawnYoumuBarrage(barrageCount, barrageWindowMs);

  // Let the barrage actually play out before the first damage tick lands —
  // a controlled, one-time event, not something tied to individual slashes.
  await wait(barrageWindowMs + 220);

  applyYoumuBombDamage(capturedEnemies, YOUMU_SLASH_DAMAGE);
  sfx('hit');
  vfx('youmu_bomb_hit', { count: capturedEnemies.length, damage: YOUMU_SLASH_DAMAGE });
  updateHUD();

  // Brief stillness before the finishing blow — contrast makes it land harder.
  await wait(150);

  // ── Final slash: one dominant, unmistakably distinct cut ──────────────────
  const p = state.player;
  vfx('youmu_final_slash', { x: p.x, y: p.y });
  sfx('youmu_final_slash');

  spawnYoumuSlash({
    x: FRAME_W / 2,
    y: FRAME_H / 2,
    rotation: -35,
    size: 260,
    delayMs: 0,
    lifeMs: 420,
    peakScale: 1.35,
    big: true,
  });

  await wait(160); // let the final slash reach its peak before the impact lands
  await bombFlash(); // dramatic screen flash — reuses the same shared flash as every other ultimate

  applyYoumuBombDamage(capturedEnemies, YOUMU_FINAL_SLASH_DAMAGE);
  sfx('hit');
  vfx('youmu_bomb_hit', { count: capturedEnemies.length, damage: YOUMU_FINAL_SLASH_DAMAGE });
  updateHUD();

  await wait(140); // let the final slash finish its own fade/cleanup

  vfx('youmu_bomb_end', { x: p.x, y: p.y });
  sfx('youmu_bomb_end');

  // ── Resume ───────────────────────────────────────────────────────────────
  endBombSequence();
  checkWaveClear();
}

// Shared by both damage ticks — one hit per still-alive captured enemy,
// through the exact same flashHit/applyDeathRewards/vfx path every other
// hit in the game uses. Enemies already dead from the previous tick (or any
// other mechanism) are skipped, so nothing is ever damaged twice by the
// same event.
function applyYoumuBombDamage(capturedEnemies, damage) {
  capturedEnemies.forEach(enemy => {
    if (!enemy.alive) return;

    enemy.hp -= damage;
    flashHit(enemy.el);

    vfx(
      (enemy.id === 'Yuyuko' || enemy.id.startsWith('Youkai')) ? 'boss_hit' : 'enemy_hit',
      { x: enemy.x, y: enemy.y, enemyId: enemy.id, damage }
    );

    if (enemy.hp <= 0) {
      enemy.alive = false;
      enemy.el.remove();
      if (enemy.hpBar) enemy.hpBar.wrap.remove();
      applyDeathRewards(enemy);

      vfx(
        (enemy.id === 'Yuyuko' || enemy.id.startsWith('Youkai')) ? 'boss_death' : 'enemy_death',
        { x: enemy.x, y: enemy.y, enemyId: enemy.id }
      );
    }
  });
}

// ─── REISEN BOMB: EXECUTION ULTIMATE ───────────────────────────────────────────
// A dedicated, self-contained tracking-bullet element (.reisen-ultimate-bullet)
// — deliberately NOT state.playerBullets and NOT built on Reisen's normal
// laser. That laser is completely untouched; this is a separate system that
// only exists for the duration of the bomb, driven by setTimeout + CSS
// transitions so it needs nothing from the (paused) main loop.
//
// One bullet is created per captured normal mob (a fixed snapshot — nothing
// added after the attack begins). Bosses are excluded from the bullet system
// entirely and take a separate, controlled damage hit instead, since they
// must not be instantly killed.

const REISEN_LOCK_TEXTURES = [
  './assets/vfx/lock_1.png',
  './assets/vfx/lock_2.png',
  './assets/vfx/lock_3.png',
  './assets/vfx/lock_4.png',
];

const REISEN_BOSS_DAMAGE = 60; // large but controlled — bosses are never one-shot

function isBossEnemy(enemy) {
  return enemy.id === 'Yuyuko' || enemy.id.startsWith('Youkai');
}

function angleDegBetween(x0, y0, x1, y1) {
  return Math.atan2(y1 - y0, x1 - x0) * (180 / Math.PI);
}

// A small, sharp red bullet — created directly as a plain element (not
// createBulletEl/a texture) since this is a bomb-specific visual with no
// existing asset to reuse. Starts hidden/undersized; the caller animates it.
function createReisenUltimateBullet(x, y, angleDeg) {
  const size = 24;
  const el = document.createElement('div');
  el.className = 'reisen-ultimate-bullet';
  el.style.width  = size + 'px';
  el.style.height = size + 'px';
  el.style.left = (x - size / 2) + 'px';
  el.style.top  = (y - size / 2) + 'px';
  el.style.transform = `rotate(${angleDeg}deg) scale(0.7)`;
  el.style.opacity = '0';

  gameFrame.appendChild(el);

  return { el, angleDeg };
}

function createReisenLockVFX(enemy) {
  const eSize = vari(enemy, 'size', ENEMY_SIZE);
  const cx = enemy.x + eSize / 2;
  const cy = enemy.y + eSize / 2;

  const size = 52;

  const el = document.createElement('div');
  el.className = 'reisen-lock-vfx';

  el.style.width = size + 'px';
  el.style.height = size + 'px';
  el.style.left = (cx - size / 2) + 'px';
  el.style.top = (cy - size / 2) + 'px';
  el.style.backgroundImage = `url('${REISEN_LOCK_TEXTURES[0]}')`;

  gameFrame.appendChild(el);

  return { el, enemy };
}

async function runReisenBombSequence() {
  state.bombSequenceActive = true;
  pauseGame(); // freezes enemies, enemy bullets, and the game clock
  setBombUIHidden(true);

  sfx('bomb');
  vfx('reisen_bomb_start', { x: state.player.x, y: state.player.y });

  // ── Cut-in ────────────────────────────────────────────────────────────────
  await playCutinSequence('reisen-bomb-cutin');

  // ── Snapshot: capture alive enemies once, split mobs vs bosses ────────────
  const capturedEnemies = state.enemies.filter(e => e.alive);
  const capturedMobs    = capturedEnemies.filter(e => !isBossEnemy(e));
  const capturedBosses  = capturedEnemies.filter(e => isBossEnemy(e));

  if (capturedEnemies.length === 0) {
    vfx('reisen_bomb_end', { x: state.player.x, y: state.player.y });
    endBombSequence();
    checkWaveClear();
    return;
  }

  const p = state.player;
  const originX = p.x + PLAYER_SIZE;
  const originY = p.y + PLAYER_SIZE / 2;

  // ── Lock-on: one bullet per captured mob, staged partway toward its own
  //    target so each one is already visibly aimed at something distinct 
  // ── Lock-on VFX ──────────────────────────────────────────────────────────
// One reticle per captured mob. Four sprite frames rapidly progress into
// the final locked state before the execution bullets appear.
const locks = capturedMobs.map(enemy => createReisenLockVFX(enemy));

vfx('reisen_lockon', { count: locks.length, points: capturedMobs.map(e => { const sz = vari(e, 'size', ENEMY_SIZE); return { x: e.x + sz / 2, y: e.y + sz / 2 }; }) });
sfx('reisen_lockon');

const lockFrameMs = 55;

for (let frame = 0; frame < REISEN_LOCK_TEXTURES.length; frame++) {
  locks.forEach(lock => {
    lock.el.style.backgroundImage =
      `url('${REISEN_LOCK_TEXTURES[frame]}')`;
  });

  await wait(lockFrameMs);
}

// Hold the completed target lock very briefly.
await wait(120);

// Remove targeting sprites before the execution bullets appear.
locks.forEach(lock => lock.el.remove());


// ── Execution bullets ────────────────────────────────────────────────────
const bullets = capturedMobs.map(enemy => {
  const eSize  = vari(enemy, 'size', ENEMY_SIZE);
  const targetX = enemy.x + eSize / 2;
  const targetY = enemy.y + eSize / 2;
  const angle   = angleDegBetween(originX, originY, targetX, targetY);

  const hoverX = originX + (targetX - originX) * 0.18;
  const hoverY = originY + (targetY - originY) * 0.18;

  const bullet = createReisenUltimateBullet(
    hoverX,
    hoverY,
    angle
  );

  return {
    ...bullet,
    enemy,
    targetX,
    targetY
  };
});

bullets.forEach(b => {
  b.el.style.transition =
    'transform 180ms ease-out, opacity 180ms ease-out';

  void b.el.offsetWidth;

  b.el.style.opacity = '1';
  b.el.style.transform =
    `rotate(${b.angleDeg}deg) scale(1)`;

  b.el.classList.add(
    'reisen-ultimate-bullet--locked'
  );
});

await wait(180);

  // ── Launch: rapid, accelerating flight straight to each target ───────────
  bullets.forEach(b => b.el.classList.remove('reisen-ultimate-bullet--locked'));

  vfx('reisen_launch', { count: bullets.length });
  sfx('reisen_launch');
  playUltimateVoice('Reisen', 'ult_attack');

  const launchMs = 300;
  bullets.forEach(b => {
    b.el.style.transition =
      `left ${launchMs}ms cubic-bezier(0.6,0,0.9,0.25), top ${launchMs}ms cubic-bezier(0.6,0,0.9,0.25)`;
    b.el.style.left = (b.targetX - 7) + 'px';
    b.el.style.top  = (b.targetY - 7) + 'px';
  });

  await wait(launchMs);

  // ── Impact: guaranteed kill for every captured mob ────────────────────────
  bullets.forEach(b => {
    vfx('reisen_impact', { x: b.targetX, y: b.targetY });
    b.el.classList.add('reisen-ultimate-bullet--impact');
    setTimeout(() => b.el.remove(), 180);
  });

  capturedMobs.forEach(enemy => {
    if (!enemy.alive) return; // never double-hit an already-resolved enemy

    flashHit(enemy.el);
    vfx('enemy_hit', { x: enemy.x, y: enemy.y, enemyId: enemy.id, damage: enemy.hp });

    enemy.alive = false;
    enemy.el.remove();
    if (enemy.hpBar) enemy.hpBar.wrap.remove();
    applyDeathRewards(enemy);

    vfx('enemy_death', { x: enemy.x, y: enemy.y, enemyId: enemy.id });
  });

  // ── Bosses: no bullet, a separate controlled (non-lethal) hit instead ────
  capturedBosses.forEach(enemy => {
    if (!enemy.alive) return;

    enemy.hp -= REISEN_BOSS_DAMAGE;
    flashHit(enemy.el);
    vfx('boss_hit', { x: enemy.x, y: enemy.y, enemyId: enemy.id, damage: REISEN_BOSS_DAMAGE });

    if (enemy.hp <= 0) {
      enemy.alive = false;
      enemy.el.remove();
      if (enemy.hpBar) enemy.hpBar.wrap.remove();
      applyDeathRewards(enemy);

      vfx('boss_death', { x: enemy.x, y: enemy.y, enemyId: enemy.id });
    }
  });

  sfx('hit');
  vfx('reisen_bomb_hit', { mobCount: capturedMobs.length, bossCount: capturedBosses.length });
  updateHUD();

  await wait(200); // let the impact flashes finish before wrapping up

  vfx('reisen_bomb_end', { x: p.x, y: p.y });
  sfx('reisen_bomb_end');

  // ── Resume ───────────────────────────────────────────────────────────────
  endBombSequence();
  checkWaveClear();
}

// ─── TRAIL SYSTEM ─────────────────────────────────────────────────────────────
function initTrail(b) {
  const def = TRAIL_DEFS[b.trailKey];
  if (!def) return;
  if (typeof Perf !== 'undefined' && !Perf.params().trails) return;   // low quality: skip trail elements
  b.trail = [];
  for (let i = 0; i < def.length; i++) {
    const el = document.createElement('span');
    el.style.cssText = [
      'position:absolute', 'border-radius:50%', 'pointer-events:none',
      `width:${def.size}px`, `height:${def.size}px`, 'opacity:0', `height:${def.size / LAYOUT.scale}px`, 'opacity:0',
    ].join(';');
    gameFrame.appendChild(el);
    b.trail.push(el);
  }
}

function updateTrail(b) {
  if (!b.trail) return;
  const def = TRAIL_DEFS[b.trailKey];
  if (!def) return;
  b.trail.forEach((el, i) => {
    const t  = (i + 1) / b.trail.length;                 // 0 near head, 1 at tail
    const speed = Math.hypot(b.vx, b.vy);
    const tx = b.x - i * def.spacing * (speed / 7);
    const ty = b.y + (b.size || BULLET_SIZE) / 2 - def.size / 2;
    const ci = Math.min(Math.floor(t * def.colors.length), def.colors.length - 1);
    el.style.left       = tx + 'px';
    el.style.top        = ty + 'px';
    el.style.background = def.colors[ci];
    el.style.opacity    = String(Math.max(0, 1 - t * 0.9));
  });
}

function removeTrail(b) {
  if (!b || !b.trail) return;
  b.trail.forEach(el => el.remove());
  b.trail = null;
}

// ─── DROP ITEMS ───────────────────────────────────────────────────────────────
// Types: 'barrier' | 'speedUp' | 'sizeUp' | 'goldenHeart'
// Spawned on enemy death (random chance) or fall from top periodically.

const DROP_COLORS  = { barrier: '#44ffdd', speedUp: '#ffee44', sizeUp: '#ff88ff', goldenHeart: '#ffdd55' };
const DROP_LABELS  = { barrier: '',          speedUp: '⚡',      sizeUp:  '⬆',      goldenHeart: '' };
const DROP_ICONS   = {
  barrier: './assets/imgs/shield.png',
  goldenHeart: './assets/imgs/golden_heart.png',
};
const DROP_FALL_V  = 1.2;  // px per frame, logical space

function spawnDrop(type, x, y) {
  const el = document.createElement('div');
  el.style.cssText = [
    'position:absolute', 'border-radius:4px', 'pointer-events:none',
    'width:20px', 'height:20px', 'z-index:30',
    `background:${DROP_COLORS[type]}`,
    'display:flex', 'align-items:center', 'justify-content:center',
    'box-shadow:0 0 6px currentColor',
  ].join(';');

  if (DROP_ICONS[type]) {
    const img = document.createElement('img');
    img.src = DROP_ICONS[type];
    img.alt = '';
    img.draggable = false;
    img.style.cssText = 'width:100%;height:100%;object-fit:contain;image-rendering:auto;pointer-events:none;';
    el.appendChild(img);
  } else {
    el.style.fontSize = '10px';
    el.style.lineHeight = '20px';
    el.style.textAlign = 'center';
    el.textContent = DROP_LABELS[type];
  }

  gameFrame.appendChild(el);
  state.dropItems.push({ type, x, y, el });
}

function updateDropItems() {
  state.dropItems = state.dropItems.filter(d => {
    d.y += DROP_FALL_V;
    if (d.y > FRAME_H) { d.el.remove(); return false; }

    // Collect on overlap with player
    if (rectsOverlap(
    d.x,
    d.y,
    16,
    16,
    state.player.x,
    state.player.y,
    PLAYER_SIZE,
    PLAYER_SIZE
)) {
      collectDrop(d);
      d.el.remove();
      return false;
    }

    d.el.style.left = d.x + 'px';
    d.el.style.top  = d.y + 'px';
    return true;
  });
}

function collectDrop(d) {
vfx('pickup', {
    x: d.x,
    y: d.y,
    type: d.type,
  });
  
  if (d.type === 'barrier') {
    state.player.barriers = Math.min(state.player.barriers + 1, 9);
    showFloatingText('Barrier +1', d.x, d.y, '#44ffdd', './assets/imgs/shield.png');
    sfx('drop');
  } else if (d.type === 'speedUp') {
    state.activeEffects.speedUp = 3000;   // 3 seconds
    showFloatingText('⚡ Speed Up! 8s', d.x, d.y, '#ffee44');
    sfx('drop');
  } else if (d.type === 'sizeUp') {
    state.activeEffects.sizeUp = 6000;    // 6 seconds
    showFloatingText('⬆ Shot Up! 6s', d.x, d.y, '#ff88ff');
    sfx('drop');
  } else if (d.type === 'goldenHeart') {
    if (state.player.goldenHearts < GOLDEN_HEARTS_MAX) {
    
      state.player.goldenHearts++;
      vfx('golden_heart', {
      x: d.x,
      y: d.y,
    });
    
      showFloatingText('Golden Heart +1', d.x, d.y, '#ffdd55', './assets/imgs/golden_heart.png');
    } else {
      showFloatingText('Golden Hearts Full', d.x, d.y, '#ffdd55', './assets/imgs/golden_heart.png');
    }
    sfx('goldenHeart');
  }
  updateHUD();
}

// Random drop from sky — called on an interval in the game loop
let _dropTimer = 0;
const DROP_SKY_INTERVAL = 8000;   // ms between sky drops

function tickSkyDrops(dt) {
  _dropTimer += dt;
  if (_dropTimer >= DROP_SKY_INTERVAL) {
    _dropTimer = 0;
    // goldenHeart is intentionally rarer than the other three
    const types = ['barrier', 'speedUp', 'sizeUp', 'barrier', 'speedUp', 'sizeUp', 'goldenHeart'];
    const type  = types[Math.floor(Math.random() * types.length)];
    const x     = 60 + Math.random() * (FRAME_W - 200);  // left half-ish
    spawnDrop(type, x, -16);
  }
}

// ─── BULLET FACTORY ───────────────────────────────────────────────────────────
function createBulletEl(opts = {}) {

  const {
    color = '#fff',
    size = BULLET_SIZE,
    texture = null,
    rotation = 0,
    renderScale = 1,
  } = opts;

  const el = document.createElement('span');
  el.className = 'bullet';
  el._rot = rotation;

  let texPath = null;

  if (texture === 'marisa_orb') {
    texPath = MARISA_ORBS[
      Math.floor(Math.random() * MARISA_ORBS.length)
    ];
  } else {
    texPath =
      PLAYER_BULLET_TEXTURES[texture] ||
      ENEMY_BULLET_TEXTURES[texture];
  }

  if (texPath) {

    // The sprite can be larger than the hitbox (renderScale). Offset it so the
    // sprite's CENTRE sits on the hitbox centre — otherwise bullets would hit
    // from their top-left corner instead of from where they visibly are.
    const visual = size * renderScale;
    const off = -(visual - size) / 2;

    el.style.cssText = [
      'position:absolute',
      'left:0',
      'top:0',
      `margin:${off}px 0 0 ${off}px`,
      `width:${visual}px`,
      `height:${visual}px`,
      `background:url('${texPath}') center/contain no-repeat`,
      `transform:rotate(${rotation}deg)`,
    ].join(';');

  } else {

    el.style.cssText = [
      'position:absolute',
      'left:0',
      'top:0',
      'border-radius:50%',
      `width:${size}px`,
      `height:${size}px`,
      `background:${color}`,
    ].join(';');
  }

  gameFrame.appendChild(el);
  return el;
}

// GPU-friendly bullet placement: one transform write, no layout work.
function setBulletPos(el, x, y) {
  el.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)' + (el._rot ? ' rotate(' + el._rot + 'deg)' : '');
}

function createLaserEl(opts = {}) {
    const {
        texture,
        width = 1000,
        height = 7
    } = opts;
    

    const el = document.createElement("span");
    el.className = "laser";

    el.style.position = "absolute";
    el.style.width = width + "px";
    el.style.height = height + "px";

    el.style.background =
        `url('${LASER_TEXTURES[texture]}') left center / 100% 100% no-repeat`;

    gameFrame.appendChild(el);
    return el;
}
    
function makePlayerBullet(x, y, vx, vy, opts = {}) {

  opts = effectiveBulletOpts(opts);

  const speedMult = opts._speedMult || 1;

  vx *= speedMult;
  vy *= speedMult;

  const b = {
    x,
    y,
    vx,
    vy,
    size:     opts.size || BULLET_SIZE,
    trailKey: opts.trail || null,
    damage: opts.damage || 1,
    trail:    null,
    el:       createBulletEl(opts),
  };

  if (b.trailKey) initTrail(b);
  setBulletPos(b.el, b.x, b.y);
  return b;
}

function makeLaser(x, y, opts = {}) {

  const {
    texture = null,
    width = 1000,
    height = 8,
    damage = 1,
    rotation = 0,
    renderScale = 1,
    color = '#fff',
  } = opts;

  const laser = {
    x,
    y,
    width,
    height,
    damage,
    rotation,
    laser: true,
    el: createLaserEl({
    texture,
    width,
    height,
    })
  };
laser.offsetX = 0;
laser.offsetY = -7;
laser.el.style.backgroundSize = "100% 100%";
laser.el.style.zIndex = "2";
  return laser;
}

function makeEnemyBullet(enemy, vx, vy, opts = {}) {
  const bSize = opts.size ?? vari(enemy, 'bulletSize', BULLET_SIZE);
  const bColor = opts.color ?? vari(enemy, 'bulletColor', '#f88');
  const bTexture = opts.texture ?? vari(enemy, 'bulletTexture', null);

  const sp = state.speed || 1;       // endless-mode difficulty scaling (1 in story)
  const b = {
    x: enemy.x,
    y: enemy.y + vari(enemy, 'size', ENEMY_SIZE) / 2 - bSize / 2,
    vx: vx * sp,
    vy: vy * sp,
    size: bSize,
    trail: null,

    damage: opts.damage ?? 1,

    life: opts.life ?? null,
    age: 0,

    track: opts.track ?? false,
    turnSpeed: opts.turnSpeed ?? 0.025,
    trackTime: 0,
    maxTrackTime: opts.maxTrackTime ?? 9999,

    el: createBulletEl({
      color: bColor,
      size: bSize,
      texture: bTexture,
      renderScale: 1.7,
    }),
  };

  setBulletPos(b.el, b.x, b.y);
  return b;
}

// ─── PLAYER SHOOT DISPATCH ────────────────────────────────────────────────────
function effectiveBulletOpts(opts) {
  const eff = state.activeEffects;
  const out = { ...opts };
  if (eff.speedUp > 0) { out._speedMult = 1.5; }
  if (eff.sizeUp > 0) {

  out.size =
    Math.round((opts.size || BULLET_SIZE) * 1.6);

  out.damage =
    (opts.damage || 1) * 2.2;
}
  return out;
}
function spawnPlayerBullet() {
  const char = CHARACTERS[state.player.characterId];
  if (char) char.shoot(state.player);

  sfx('shoot');

  vfx('player_shoot', {
    x: state.player.x,
    y: state.player.y,
    characterId: state.player.characterId,
  });
}

// ─── ENEMY PATTERNS ───────────────────────────────────────────────────────────
const patterns = {
  spread(enemy) {
    [-20, 0, 20].forEach(deg => {
      const r = deg * Math.PI / 180;
      state.enemyBullets.push(makeEnemyBullet(enemy,
        Math.cos(Math.PI + r) * ENEMY_BULLET_SPEED,
        Math.sin(Math.PI + r) * ENEMY_BULLET_SPEED));
    });
  },
  straight(enemy) {
    state.enemyBullets.push(makeEnemyBullet(enemy, -ENEMY_BULLET_SPEED * 1.5, 0));
  },
  wave(enemy) {
    [0, 1, 2].forEach(i => {
      const b = makeEnemyBullet(enemy, -ENEMY_BULLET_SPEED, 0);
      b.wave = true; b.waveAmp = 2.5; b.waveFreq = 0.08;
      b.wavePhase = i * (Math.PI * 2 / 3); b.age = 0;
      state.enemyBullets.push(b);
    });
  },
  burst(enemy) {
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const b = makeEnemyBullet(enemy,
        Math.cos(angle) * ENEMY_BULLET_SPEED,
        Math.sin(angle) * ENEMY_BULLET_SPEED);
      const bSize = vari(enemy, 'bulletSize', BULLET_SIZE);
      b.x = enemy.x + ENEMY_SIZE / 2 - bSize / 2;
      b.y = enemy.y + ENEMY_SIZE / 2 - bSize / 2;
      state.enemyBullets.push(b);
    }
  },
  autoTrack(enemy) {
    const cx = enemy.x + ENEMY_SIZE / 2, cy = enemy.y + ENEMY_SIZE / 2;
    const angle = Math.atan2(
      (state.player.y + PLAYER_SIZE / 2) - cy,
      (state.player.x + PLAYER_SIZE / 2) - cx);
    const b = makeEnemyBullet(enemy,
      Math.cos(angle) * ENEMY_BULLET_SPEED,
      Math.sin(angle) * ENEMY_BULLET_SPEED);
    b.x = cx - b.size / 2; b.y = cy - b.size / 2;
    b.track = true; b.turnSpeed = 0.04; b.trackTime = 0; b.maxTrackTime = 60;
    state.enemyBullets.push(b);
  },
  // ── Ring: evenly spaced circle of N bullets ───────────────
  ring(enemy, count = 12) {
    const eSize = vari(enemy, 'size', ENEMY_SIZE);
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const b = makeEnemyBullet(enemy, Math.cos(angle) * ENEMY_BULLET_SPEED, Math.sin(angle) * ENEMY_BULLET_SPEED);
      b.x = enemy.x + eSize / 2 - b.size / 2;
      b.y = enemy.y + eSize / 2 - b.size / 2;
      state.enemyBullets.push(b);
    }
  },

  // ── Zigzag: alternating up/down angled shots ──────────────
  zigzag(enemy) {
    enemy._zigPhase = ((enemy._zigPhase || 0) + 1) % 2;
    const sign = enemy._zigPhase === 0 ? -1 : 1;
    [-1, 0, 1].forEach(lane => {
      const ang = Math.PI + (lane + sign * 0.4) * 0.25;
      state.enemyBullets.push(makeEnemyBullet(enemy, Math.cos(ang) * ENEMY_BULLET_SPEED * 1.2, Math.sin(ang) * ENEMY_BULLET_SPEED * 1.2));
    });
  },

  // ── Spiral: rotating single bullet over time ──────────────
  spiral(enemy) {
    enemy._spiralAngle = ((enemy._spiralAngle || Math.PI) + 0.45) % (Math.PI * 2);
    const a = enemy._spiralAngle;
    const eSize = vari(enemy, 'size', ENEMY_SIZE);
    const b = makeEnemyBullet(enemy, Math.cos(a) * ENEMY_BULLET_SPEED * 1.3, Math.sin(a) * ENEMY_BULLET_SPEED * 1.3);
    b.x = enemy.x + eSize / 2 - b.size / 2;
    b.y = enemy.y + eSize / 2 - b.size / 2;
    state.enemyBullets.push(b);
  },

  // ── Kasa Obake: Three Spiral sequences attack ──────────
// ── Kasa Obake: two offset rings — no more easy gaps ─────
kasaRound(enemy) {

  if (enemy._kasaBusy)
    return;

  enemy._kasaBusy = true;

  const count = 8;
  const speed = ENEMY_BULLET_SPEED;
  const eSize = vari(enemy, 'size', ENEMY_SIZE);
  const cx = enemy.x + eSize / 2;
  const cy = enemy.y + eSize / 2;

const fireRing = (angleOffset, texture) => {

  for (let i = 0; i < count; i++) {

    const angle =
      (i / count) * Math.PI * 2 + angleOffset;

    const b = makeEnemyBullet(
      enemy,
      Math.cos(angle) * speed,
      Math.sin(angle) * speed,
      {
        texture
      }
    );

    b.x = cx - b.size / 2;
    b.y = cy - b.size / 2;

    state.enemyBullets.push(b);
  }
};

// First ring
fireRing(
  0,
  'kasa'
);

  // Second ring, rotated by half a slice, fired just after — it lands
  // exactly in the gaps the first ring left open, so there's no longer
  // a free "safe" lane between bullets.
  setTimeout(() => {

  if (!enemy.alive) {
    enemy._kasaBusy = false;
    return;
  }

  fireRing(
    Math.PI / count,
    'glowkasa'
  );

  enemy._kasaBusy = false;

}, 280);
},

// ── Chōchin Obake: rapid-fire spinner, sweeps a full circle ─
choRapid(enemy) {

  if (enemy._choCooldown)
    return;

  enemy._choCooldown = true;
  enemy._choShot = 0;
  enemy._choAngle = enemy._choAngle || 0;

  const totalShots = 18;
  // ~1.4 full turns across the burst — enough overlap to read as a
  // spinning spiral rather than a single ring.
  const angleStep = (Math.PI * 2 / totalShots) * 1.4;

  const fire = (texture) => {

  if (!enemy.alive) {
    enemy._choShot = undefined;
    enemy._choCooldown = false;
    return;
  }

  const eSize = vari(enemy, 'size', ENEMY_SIZE);
  const cx = enemy.x + eSize / 2;
  const cy = enemy.y + eSize / 2;

  const angle = enemy._choAngle;
  const speed = ENEMY_BULLET_SPEED * 1.4;

  const b = makeEnemyBullet(
    enemy,
    Math.cos(angle) * speed,
    Math.sin(angle) * speed,
    {
      size: 12,
      damage: 1,
      texture
    }
  );

  b.x = cx - b.size / 2;
  b.y = cy - b.size / 2;

  state.enemyBullets.push(b);

  enemy._choAngle += angleStep;
  enemy._choShot++;

  if (enemy._choShot < totalShots) {
    setTimeout(() => {

      // First half: normal lantern
      // Second half: glowing lantern
      if (enemy._choShot < 9) {
        fire('cho');
      } else {
        fire('glowcho');
      }

    }, 45);

  } else {

    enemy._choShot = undefined;

    setTimeout(() => {
      enemy._choCooldown = false;
    }, 700);
  }
};

  fire('cho');
},

// ── Karasu Tengu: constant closing corridor + offset rapid bursts + homing feathers ─
tenguCorridor(enemy) {

  if (enemy._tenguBusy)
    return;

  enemy._tenguBusy = true;

  const eSize = vari(enemy, 'size', ENEMY_SIZE);
  const cx = enemy.x + eSize / 2;
  const cy = enemy.y + eSize / 2;
  const wallSize = 26;
  const edgeMargin = 40;
  const topBaseY = edgeMargin;
  const bottomBaseY = FRAME_H - edgeMargin - wallSize;

  // Phase 1: constant corridor fire (walls drift inward = "closing space")
  const corridorSteps = 10;
  const corridorInterval = 65;   // ms between spawns — dense but not laggy
  const closeShift = 1;          // px each wall moves inward per step
  let step = 0;

  const corridorTimer = setInterval(() => {

    if (!enemy.alive) {
      clearInterval(corridorTimer);
      enemy._tenguBusy = false;
      return;
    }

    const progress = step / (corridorSteps - 1);
    const currentTopY    = topBaseY    + progress * closeShift * 3;
    const currentBottomY = bottomBaseY - progress * closeShift * 3;

    // Top bullet — now uses tengu_orb2 to match bottom
    const bTop = makeEnemyBullet(
      enemy,
      -ENEMY_BULLET_SPEED * 1.15,
      0,
      { size: wallSize, texture: 'tengu_orb2' }
    );
    bTop.x = cx - bTop.size / 2;
    bTop.y = currentTopY;
    state.enemyBullets.push(bTop);

    // Bottom bullet
    const bBot = makeEnemyBullet(
      enemy,
      -ENEMY_BULLET_SPEED * 1.15,
      0,
      { size: wallSize, texture: 'tengu_orb2' }
    );
    bBot.x = cx - bBot.size / 2;
    bBot.y = currentBottomY;
    state.enemyBullets.push(bBot);

    step++;
    if (step >= corridorSteps) {
      clearInterval(corridorTimer);

      // Phase 2: two rapid triple bursts, one slightly up, one slightly down
      const burstOffset = 16;
      const burstY1 = cy - burstOffset; // slightly above
      const burstY2 = cy + burstOffset; // slightly below

      [burstY1, burstY2].forEach((burstY, burstIdx) => {
        for (let i = 0; i < 3; i++) {
          setTimeout(() => {
            if (!enemy.alive) return;
            const b = makeEnemyBullet(
              enemy,
              -ENEMY_BULLET_SPEED * 1.3,
              0,
              { size: wallSize, texture: 'tengu_orb' }
            );
            b.x = cx - b.size / 2;
            b.y = burstY - b.size / 2;
            state.enemyBullets.push(b);
          }, i * 50 + burstIdx * 25);
        }
      });

      // Phase 3: homing feathers
      setTimeout(() => {

        if (!enemy.alive) {
          enemy._tenguBusy = false;
          return;
        }

        for (let i = 0; i < 4; i++) {
          setTimeout(() => {
            if (!enemy.alive) return;
            const angle = Math.atan2(
              (state.player.y + PLAYER_SIZE / 2) - cy,
              (state.player.x + PLAYER_SIZE / 2) - cx
            );
            const spread = (i - 1.5) * 0.09;
            const b = makeEnemyBullet(
              enemy,
              Math.cos(angle + spread) * ENEMY_BULLET_SPEED * 1.7,
              Math.sin(angle + spread) * ENEMY_BULLET_SPEED * 1.7,
              {
                size: 10,
                track: true,
                turnSpeed: 0.04,
                maxTrackTime: 60,
                texture: 'tengu_feather'
              }
            );
            b.x = cx - b.size / 2;
            b.y = cy - b.size / 2;
            state.enemyBullets.push(b);
          }, i * 100);
        }

        setTimeout(() => {
          enemy._tenguBusy = false;
        }, 500);

      }, 280);
    }
  }, corridorInterval);
},

// ── Kogasa: Kasa → two orbs → mini Kasa ────────────────
kogasaChain(enemy) {

  if (enemy._kogasaBusy)
    return;

  enemy._kogasaBusy = true;

  const eSize = vari(enemy, 'size', ENEMY_SIZE);
  const cx = enemy.x + eSize / 2;
  const cy = enemy.y + eSize / 2;

  const kasa = makeEnemyBullet(
  enemy,
  -ENEMY_BULLET_SPEED * 1.2,
  0,
  {
    size: 18,
    texture: 'kogasa_kasa'
  }
);

  kasa.x = cx - kasa.size / 2;
  kasa.y = cy - kasa.size / 2;

  state.enemyBullets.push(kasa);

  setTimeout(() => {

    if (!enemy.alive)
      return;

    const splitY = kasa.y;

    [
  [-0.35, 'kogasa_orb'],
  [ 0.35, 'kogasa_redorb']
].forEach(([angle, texture]) => {

      const b = makeEnemyBullet(
        enemy,
        -ENEMY_BULLET_SPEED * 1.5,
        Math.sin(angle) * ENEMY_BULLET_SPEED * 1.5,
        {
  size: 12,
  texture
}
      );

      b.x = kasa.x;
      b.y = splitY;

      state.enemyBullets.push(b);
    });

  }, 650);

  setTimeout(() => {

    if (!enemy.alive)
      return;

    const mini = makeEnemyBullet(
      enemy,
      -ENEMY_BULLET_SPEED * 1.75,
      0,
      {
  size: 9,
  texture: 'kogasa_minikasa'
}
    );

    mini.x = cx - mini.size / 2;
    mini.y = cy - mini.size / 2;

    state.enemyBullets.push(mini);

    // The umbrella "pops" open — a startling little ring burst, true
    // to Kogasa's mischievous habit of surprising people with her kasa.
    const popCount = 6;
    for (let i = 0; i < popCount; i++) {
      const angle = (i / popCount) * Math.PI * 2;

      const b = makeEnemyBullet(
        enemy,
        Math.cos(angle) * ENEMY_BULLET_SPEED * 0.9,
        Math.sin(angle) * ENEMY_BULLET_SPEED * 0.9,
        {
  size: 8,
  texture: 'kogasa_orb'
}
      );

      b.x = cx - b.size / 2;
      b.y = cy - b.size / 2;

      state.enemyBullets.push(b);
    }

    enemy._kogasaBusy = false;

  }, 850);
},

// ── Nue: illusion volley that suddenly turns real, + rainbow burst ─
// The first volley uses six distinct projectile appearances.
// After 500ms they become homing.
// Then a six-bullet rainbow burst follows.
nueDistraction(enemy) {

  if (enemy._nueBusy)
    return;

  enemy._nueBusy = true;

  const eSize = vari(enemy, 'size', ENEMY_SIZE);
  const cx = enemy.x + eSize / 2;
  const cy = enemy.y + eSize / 2;

  // ── Illusion volley ────────────────────────────────
  const illusionTextures = [
    'nue_red',
    'nue_blue',
    'nue_green',
    'nue_yellow',
    'nue_rainbow',
    'nue_flame'
  ];

  const illusionBullets = [];

  for (let i = 0; i < 6; i++) {

    const angle =
      Math.PI + (i - 2.5) * 0.24;

    const b = makeEnemyBullet(
      enemy,
      Math.cos(angle) * ENEMY_BULLET_SPEED * 1.3,
      Math.sin(angle) * ENEMY_BULLET_SPEED * 1.3,
      {
        size: 11,
        texture: illusionTextures[i]
      }
    );

    b.x = cx - b.size / 2;
    b.y = cy - b.size / 2;

    state.enemyBullets.push(b);
    illusionBullets.push(b);
  }

  // ── Illusion becomes real ──────────────────────────
  setTimeout(() => {

    illusionBullets.forEach(b => {

      if (state.enemyBullets.includes(b)) {

        b.track = true;
        b.turnSpeed = 0.05;
        b.trackTime = 0;
        b.maxTrackTime = 45;

      }

    });

  }, 500);

  // ── Rainbow burst ──────────────────────────────────
  setTimeout(() => {

    if (!enemy.alive) {
      enemy._nueBusy = false;
      return;
    }

    for (let i = 0; i < 6; i++) {

      const angle =
        -0.75 + i * 0.3;

      const b = makeEnemyBullet(
        enemy,
        Math.cos(angle) * ENEMY_BULLET_SPEED * 1.35,
        Math.sin(angle) * ENEMY_BULLET_SPEED * 1.35,
        {
          size: 11,
          texture: 'nue_rainbow'
        }
      );

      b.x = cx - b.size / 2;
      b.y = cy - b.size / 2;

      state.enemyBullets.push(b);
    }

    enemy._nueBusy = false;

  }, 650);
},

// ── Yuyuko: Sakura boss pattern ─────────────────────────
yuyukoSakura(enemy) {

  if (enemy._yuyukoBusy)
    return;

  enemy._yuyukoBusy = true;

  const eSize = vari(enemy, 'size', ENEMY_SIZE);
  const cx = enemy.x + eSize / 2;
  const cy = enemy.y + eSize / 2;

  // Two homing spirits.
  [-55, 55].forEach(offset => {

    const angle = Math.atan2(
      (state.player.y + PLAYER_SIZE / 2) - cy,
      (state.player.x + PLAYER_SIZE / 2) - cx
    );

    const b = makeEnemyBullet(
      enemy,
      Math.cos(angle) * ENEMY_BULLET_SPEED * 1.25,
      Math.sin(angle) * ENEMY_BULLET_SPEED * 1.25,
      {
        size: 13,
        track: true,
        maxTrackTime: 30,
        turnSpeed: 0.03,
        texture: 'yuko_spirit'
      }
    );

    b.x = cx - b.size / 2;
    b.y = cy + offset - b.size / 2;

    state.enemyBullets.push(b);
  });

  // Normal Sakura.
  for (let i = 0; i < 8; i++) {

    const angle =
      (i / 8) * Math.PI * 2;

    const b = makeEnemyBullet(
      enemy,
      Math.cos(angle) * ENEMY_BULLET_SPEED,
      Math.sin(angle) * ENEMY_BULLET_SPEED,
      {
        size: 10,
        damage: 1,
        texture: 'sakura'
      }
    );

    b.x = cx - b.size / 2;
    b.y = cy - b.size / 2;

    state.enemyBullets.push(b);
  }

  // Heavy Sakura.
  setTimeout(() => {

    if (!enemy.alive)
      return;

    const angle = Math.atan2(
      (state.player.y + PLAYER_SIZE / 2) - cy,
      (state.player.x + PLAYER_SIZE / 2) - cx
    );

    const b = makeEnemyBullet(
      enemy,
      Math.cos(angle) * ENEMY_BULLET_SPEED * 0.75,
      Math.sin(angle) * ENEMY_BULLET_SPEED * 0.75,
      {
        size: 18,
        damage: 3,
        texture: 'sakura_heavy'
      }
    );

    b.x = cx - b.size / 2;
    b.y = cy - b.size / 2;

    state.enemyBullets.push(b);

  }, 250);

  // Shielded Sakura: slow, heavy, temporary.
  setTimeout(() => {

    if (!enemy.alive)
      return;

    const angle = Math.atan2(
      (state.player.y + PLAYER_SIZE / 2) - cy,
      (state.player.x + PLAYER_SIZE / 2) - cx
    );

    const b = makeEnemyBullet(
      enemy,
      Math.cos(angle) * ENEMY_BULLET_SPEED * 0.45,
      Math.sin(angle) * ENEMY_BULLET_SPEED * 0.45,
      {
        size: 20,
        damage: 3,
        life: 138,
        texture: 'sakura_shielded'
      }
    );

    b.x = cx - b.size / 2;
    b.y = cy - b.size / 2;

    state.enemyBullets.push(b);

  }, 500);

  // Quick Sakura.
  setTimeout(() => {

    if (!enemy.alive)
      return;

    for (let i = 0; i < 4; i++) {

      const angle =
        Math.PI + (i - 1.5) * 0.12;

      const b = makeEnemyBullet(
        enemy,
        Math.cos(angle) * ENEMY_BULLET_SPEED * 2.2,
        Math.sin(angle) * ENEMY_BULLET_SPEED * 2.2,
        {
          size: 8,
          damage: 0.5,
          texture: 'sakura_quick'
        }
      );

      b.x = cx - b.size / 2;
      b.y = cy - b.size / 2;

      state.enemyBullets.push(b);
    }

  }, 750);

  // Falling petals — a gentle, drifting flourish true to her sakura
  // motif; elegant amid the rest of the aggressive pattern.
  setTimeout(() => {

    if (!enemy.alive)
      return;

    for (let i = 0; i < 3; i++) {

      const b = makeEnemyBullet(
        enemy,
        -ENEMY_BULLET_SPEED * 0.9,
        0,
        {
  size: 9,
  damage: 1,
  texture: 'sakura'
}
      );

      b.wave = true;
      b.waveAmp = 3;
      b.waveFreq = 0.07;
      b.wavePhase = i * (Math.PI * 2 / 3);
      b.age = 0;

      b.x = cx - b.size / 2;
      b.y = cy - b.size / 2 + (i - 1) * 30;

      state.enemyBullets.push(b);
    }

  }, 1000);

  setTimeout(() => {
    enemy._yuyukoBusy = false;
  }, 1500);
},
};

// ─── STEERING ─────────────────────────────────────────────────────────────────
function steerBullet(b) {
  const desired = Math.atan2(
    (state.player.y + PLAYER_SIZE / 2) - b.y,
    (state.player.x + PLAYER_SIZE / 2) - b.x);
  const current = Math.atan2(b.vy, b.vx);
  let diff = desired - current;
  while (diff >  Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const newAngle = current + Math.sign(diff) * Math.min(Math.abs(diff), b.turnSpeed);
  const spd = Math.hypot(b.vx, b.vy);
  b.vx = Math.cos(newAngle) * spd;
  b.vy = Math.sin(newAngle) * spd;
}

// ─── COLLISION ────────────────────────────────────────────────────────────────
function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
    return (
        ax < bx + bw &&
        ax + aw > bx &&
        ay < by + bh &&
        ay + ah > by
    );
}

// ─── FEEDBACK ─────────────────────────────────────────────────────────────────
function flashHit(el) {

  el.style.filter = 'brightness(2.5)';

  setTimeout(() => {
    el.style.filter = 'none';
  }, 80);
}

function showFloatingText(text, x, y, color = '#fff', iconSrc = null) {
  const el = document.createElement('div');
  el.style.cssText = [
    'position:absolute',
    `left:${Math.min(x, FRAME_W - 120)}px`,
    `top:${y}px`,
    `color:${color}`,
    'font:bold 12px monospace',
    'pointer-events:none',
    'z-index:50',
    'white-space:nowrap',
    'display:flex',
    'align-items:center',
    'gap:4px',
    'transition:top 0.65s ease, opacity 0.65s ease',
  ].join(';');

  if (iconSrc) {
    const img = document.createElement('img');
    img.src = iconSrc;
    img.alt = '';
    img.draggable = false;
    img.style.cssText = 'width:16px;height:16px;object-fit:contain;image-rendering:auto;';
    el.appendChild(img);
  }

  const label = document.createElement('span');
  label.textContent = text;
  el.appendChild(label);

  gameFrame.appendChild(el);
  requestAnimationFrame(() => { el.style.top = (y - 44) + 'px'; el.style.opacity = '0'; });
  setTimeout(() => el.remove(), 700);
}

// ─── DEATH REWARDS ────────────────────────────────────────────────────────────
function applyDeathRewards(enemy) {
  const data = ENEMY_VARIANTS[enemy.id];
  if (!data) return;
  sfx('death');
  awardKillScore(enemy);

  // Bullet upgrade (existing Reimu logic)
  if (Math.random() < (data.upgradeChance || 0)) {
    if (state.player.characterId === 'Reimu' && !CHARACTERS.Reimu.upgraded) {
      CHARACTERS.Reimu.upgraded = true;
      showFloatingText('⬆ Yin-Yang Unlocked!', enemy.x, enemy.y, '#ffcc44');
    }
  }

  // Random drop spawn at enemy position
  const dropRoll = Math.random();
  const eSize    = vari(enemy, 'size', ENEMY_SIZE);
  const ex       = enemy.x + eSize / 2 - 8;
  const ey       = enemy.y;
  if (dropRoll < 0.12)       spawnDrop('barrier',     ex, ey);
  else if (dropRoll < 0.22)  spawnDrop('speedUp',     ex, ey);
  else if (dropRoll < 0.30)  spawnDrop('sizeUp',      ex, ey);
  else if (dropRoll < 0.34)  spawnDrop('goldenHeart', ex, ey);

  updateHUD();
}

// ─── HP BAR ───────────────────────────────────────────────────────────────────
function createHPBar(enemy) {

  const wrap = document.createElement('div');

  wrap.style.cssText =
    'position:absolute;pointer-events:none;';

  const width =
    vari(enemy, 'size', ENEMY_SIZE) * 1.3;

  const bg = document.createElement('div');

  bg.style.cssText = `
    width:${width}px;
    height:4px;
    background:#555;
  `;

  const fill = document.createElement('div');

  fill.style.cssText = `
    height:100%;
    background:#f44;
    transform-origin:left;
    transition:width 0.1s;
  `;

  bg.appendChild(fill);
  wrap.appendChild(bg);

  gameFrame.appendChild(wrap);

  return { wrap, fill };
}

function updateEnemyHPBar(enemy) {
  if (!enemy.hpBar) return;
  const pct = Math.max(0, enemy.hp / enemy.maxHp);
  enemy.hpBar.fill.style.width = (pct * 100) + '%';
  enemy.hpBar.wrap.style.left  = enemy.x + 'px';
  enemy.hpBar.wrap.style.top   = (enemy.y - 8) + 'px';
  updateBossBar();
}

function updateBossBar() {
  const boss = state.enemies.find(e => e.alive && (e.id === 'Yuyuko' || e.id.startsWith('Youkai')));
  if (!boss) {
    if (bossBarEl) bossBarEl.style.display = 'none';
    if (state._bossMusic !== false) { state._bossMusic = false; bgm('game'); }
    return;
  }
  if (state._bossMusic !== true) { state._bossMusic = true; bgm('boss'); }
  if (bossBarEl) bossBarEl.style.display = '';
  const pct = Math.max(0, boss.hp / boss.maxHp) * 100;
  if (bossBarFill)  bossBarFill.style.width  = pct + '%';
  const displayName =
  vari(boss, 'name', boss.id);

bossBarName.textContent =
  boss.id === 'Yuyuko'
    ? '🌸 Yuyuko Saigyouji'
    : `⚡ ${displayName}`;
  if (bossBarPhase) bossBarPhase.textContent  = boss._phase2 ? '— Phase 2 —' : '';
}

// ─── HUD ──────────────────────────────────────────────────────────────────────
const _hudLast = { hearts: '', wave: '', bomb: '' };

function updateHUD() {
  const p    = state.player;
  const eff  = state.activeEffects;
  const char = CHARACTERS[p.characterId];
  let tierLabel = '';
  if (p.characterId === 'Reimu') {
    tierLabel = char.upgraded ? ' [Yin-Yang]' : ' [Base]';
  }

  const icon = (src, alt = '', className = 'hud-icon') =>
    `<img class=\"${className}\" src=\"${src}\" alt=\"${alt}\" draggable=\"false\">`;

  const hpFull = icon('./assets/imgs/heart.png', 'HP');
  const hpDead = icon('./assets/imgs/dead_heart.png', 'Empty HP');
  const golden = icon('./assets/imgs/golden_heart.png', 'Golden HP');
  const shield = icon('./assets/imgs/shield.png', 'Shield');

  const hpStr = hpFull.repeat(Math.max(0, p.hp))
    + hpDead.repeat(Math.max(0, p.maxHp - p.hp));
  const goldenStr = p.goldenHearts > 0
    ? ` ${golden.repeat(p.goldenHearts)}`
    : '';
  const barrierStr = p.barriers > 0
    ? ` ${shield.repeat(p.barriers)}`
    : ' —';

  const effStr = [
    eff.speedUp > 0 ? `⚡${(eff.speedUp/1000).toFixed(1)}s` : '',
    eff.sizeUp  > 0 ? `⬆${(eff.sizeUp /1000).toFixed(1)}s` : '',
  ].filter(Boolean).join(' ');

  const heartsHTML = `[${p.characterId}]${tierLabel}  HP: `
    + hpStr
    + goldenStr
    + barrierStr
    + (effStr ? `  ${effStr}` : '');
  if (heartsHTML !== _hudLast.hearts) { heartsEl.innerHTML = heartsHTML; _hudLast.hearts = heartsHTML; }

  const waveText = state.mode === 'endless'
    ? 'Wave ' + (state.currentWave + 1) + '  SCORE ' + Math.floor(state.score).toLocaleString()
    : 'Wave ' + state.currentWave + '/' + (WAVES.length - 1);
  if (waveText !== _hudLast.wave) { enemyHPEl.textContent = waveText; _hudLast.wave = waveText; }

  if (typeof FX !== 'undefined') FX.setLowHp(state.running && p.hp <= 1 && p.hp > 0);

  const bombBtn = document.getElementById('btn-bomb');
  if (bombBtn) {
    const bombCount = bombBtn.querySelector('.bomb-count');
    const bombIcon = bombBtn.querySelector('.shortcut-icon--bomb');

    if (p.bombCooldown > 0) {
      const bombHTML = Math.ceil(p.bombCooldown / 1000) + 's';
      if (bombHTML !== _hudLast.bomb) { bombBtn.innerHTML = bombHTML; _hudLast.bomb = bombHTML; }
      bombBtn.disabled = true;
    } else {
      const bombHTML = '<img class="shortcut-icon shortcut-icon--bomb" src="./assets/imgs/bomb.png" alt="" draggable="false"><span class="bomb-count">' + p.bombs + '</span>';
      if (bombHTML !== _hudLast.bomb) { bombBtn.innerHTML = bombHTML; _hudLast.bomb = bombHTML; }
      bombBtn.disabled = p.bombs <= 0;
    }
  }
}

// ─── ENEMY MOVEMENT ───────────────────────────────────────────────────────────
function moveEnemy(enemy) {
  if (vari(enemy, 'followPlayer', false)) {

  const index =
    state.enemies
      .filter(e => e.alive && vari(e, 'followPlayer', false))
      .indexOf(enemy);

  const spacing = 60;

  enemy.anchorY =
    state.player.y
    + (index - 1) * spacing;
}

state.enemies.forEach(other => {

  if (
    other === enemy ||
    !other.alive
  ) return;

  const dx = enemy.x - other.x;
  const dy = enemy.y - other.y;

  const dist =
    Math.hypot(dx, dy);

  if (dist < 70) {

    enemy.anchorY +=
      dy * 0.08;

  }
});

  enemy.anchorY =
  Math.max(
    20,
    Math.min(FRAME_H - ENEMY_SIZE - 20, enemy.anchorY)
  );
  enemy.x += (enemy.anchorX - enemy.x) * 0.03;
  enemy.y += (enemy.anchorY - enemy.y) * 0.03;
  enemy.x = Math.max(FRAME_W / 2, Math.min(FRAME_W - ENEMY_SIZE, enemy.x));
  enemy.y = Math.max(0,           Math.min(FRAME_H - ENEMY_SIZE, enemy.y));
}

// ─── SPAWN WAVE ───────────────────────────────────────────────────────────────
// Story waves come from the WAVES table; Endless waves are generated on demand.
function getWaveTemplates(i) {
  return state.mode === 'endless' ? Endless.generate(i) : WAVES[i];
}

function spawnWave(waveIndex) {
  state.enemies.forEach(e => { e.el.remove(); if (e.hpBar) e.hpBar.wrap.remove(); });
  state.enemies = [];
  state._waveTransition = false;
  const defs = getWaveTemplates(waveIndex);

  defs.forEach(template => {
    const color = vari(template, 'color', '#f44');
    const tex = ENEMY_TEXTURES[template.id];

    const el = document.createElement('div');
    el.className = 'enemy';

    const hitboxSize = vari(template, 'size', ENEMY_SIZE);
    const renderSize = Math.floor(hitboxSize * 1.35);
    // Centre the (larger) sprite on the hitbox so what you see is what you hit.
    const off = Math.round((renderSize - hitboxSize) / 2);

    el.style.cssText = [
      'position:absolute',
      `left:${template.x}px`,
      `top:${template.y}px`,
      `width:${renderSize}px`,
      `height:${renderSize}px`,
      `margin:${-off}px 0 0 ${-off}px`,
      tex
        ? `
      background:url('${tex}.png') center/contain no-repeat;
      background-color:transparent;
      box-shadow:none;
      border:none;
    `
        : `
      background:${color};
      border-radius:6px;
      box-shadow:0 0 8px ${color};
    `,
      'image-rendering:pixelated',
    ].join(';');
    gameFrame.appendChild(el);
    state.enemies.push({ ...template, hp: template.hp, lastShot: 0, alive: true, el, hpBar: createHPBar(template) });

    vfx('enemy_spawn', {
      x: template.x,
      y: template.y,
      enemyId: template.id,
    });
  });

  const bossTemplate = defs.find(e =>
    e.id === 'Yuyuko' || e.id.startsWith('Youkai')
  );

  if (bossTemplate) {
    vfx('boss_warning', {
      bossId: bossTemplate.id,
      wave: waveIndex,
    });
    vfx('boss_enter', {
      bossId: bossTemplate.id,
      x: bossTemplate.x,
      y: bossTemplate.y,
      wave: waveIndex,
    });
  }
  vfx('wave_start', { wave: waveIndex, mode: state.mode, boss: !!bossTemplate });
  updateBossBar();
  updateHUD();
  if (state.mode === 'story') saveProgress();   // Endless never touches the Story save slot
}

// ─── WAVE CLEAR ───────────────────────────────────────────────────────────────
function checkWaveClear() {
  if (!state.running || state._waveTransition) return;
  if (!state.enemies.every(e => !e.alive)) return;

  state._waveTransition = true;   // prevents a double clear (e.g. bomb + bullet kill in one frame)
  vfx('wave_clear', { wave: state.currentWave });
  if (state.mode === 'endless') Endless.onWaveClear(state.currentWave);

  const next = state.currentWave + 1;

  if (state.mode === 'story' && next >= WAVES.length) {
    endGame(true);
    return;
  }

  state.currentWave = next;
  const gen = state._runGen;
  gTimeout(() => {
    if (state.running && state._runGen === gen) spawnWave(state.currentWave);
  }, 1200);
}

// ─── END GAME ─────────────────────────────────────────────────────────────────
// Consumes one Golden Heart to bring the player back at full HP instead of
// ending the run. Called when the player's HP reaches zero.
function reviveWithGoldenHeart() {
  state.player.goldenHearts--;
  state.player.hp = state.player.maxHp;
  grantInvuln(REVIVE_INVULN_MS);
  clearBulletsAround(state.player.x, state.player.y, 0, true);

  showFloatingText(
    'Reborn!',
    state.player.x,
    state.player.y - 24,
    '#ffdd55',
    './assets/imgs/golden_heart.png'
  );

  sfx('revive');

  vfx('player_revive', {
    x: state.player.x,
    y: state.player.y,
    characterId: state.player.characterId,
  });

  updateHUD();
}

function endGame(won) {
  if (state._ended) return;      // never run twice (several bullets can land in the same frame)
  state._ended = true;
  state.running = false;
  state._loopToken++;            // invalidate any queued frame

  vfx(
    won ? 'victory' : 'game_over',
    {
      characterId: state.player.characterId,
    }
  );

  if (state.mode === 'story') clearSaveData();
  if (cloudSpawner) { clearInterval(cloudSpawner); cloudSpawner = null; }
  [...state.playerBullets, ...state.enemyBullets].forEach(b => { removeTrail(b); b.el?.remove(); });
  state.playerBullets.length = 0;
  state.enemyBullets.length  = 0;
  if (state.player._reisenLaser) {
    state.player._reisenLaser.el.remove();
    state.player._reisenLaser = null;
  }
  charEl.classList.remove('invuln');
  if (typeof FX !== 'undefined') FX.setLowHp(false);

  const record = (state.mode === 'endless') ? Endless.finish() : null;
  if (state.mode === 'endless') Endless.resetMedia();

  // Let the death / victory effects play before the result card appears.
  const gen = state._runGen;
  setTimeout(() => {
    if (gen !== state._runGen || state.running) return;   // player already left or restarted
    showEndMessage(won, record);
  }, won ? 1100 : 750);
}

function showEndMessage(won, record) {
  const old = document.getElementById('endmsg');
  if (old) old.remove();
  const msg = document.createElement('div');
  msg.id = 'endmsg';
  msg.style.cssText = 'position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);'
    + 'background:rgba(0,0,0,0.85);color:#fff;padding:20px 32px;font-size:1.4rem;'
    + 'border-radius:8px;text-align:center;z-index:100;';
  let scoreBlock = '';
  if (record) {
    scoreBlock = '<div style="margin-top:8px;font-size:0.9rem;line-height:1.5;color:#ffe9a8;">'
      + 'SCORE ' + record.score.toLocaleString()
      + '<br><span style="color:#bbb;">BEST ' + record.best.toLocaleString() + '</span>'
      + (record.isNew ? '<br><span style="color:#7dffb0;">★ NEW RECORD ★</span>' : '')
      + '<br><span style="color:#bbb;font-size:0.75rem;">Reached wave ' + (state.currentWave + 1) + '</span>'
      + '</div>';
  }
  msg.innerHTML = (won ? '🏆 You Win!' : '💀 Game Over')
    + scoreBlock
    + '<br><button id="restartBtn" style="margin-top:12px;margin-right:8px;padding:8px 20px;cursor:pointer;">Play Again</button>'
    + '<button id="mainMenuBtn" style="margin-top:12px;padding:8px 20px;cursor:pointer;">Main Menu</button>'
    + '<div style="margin-top:14px;font-size:0.6rem;letter-spacing:0.5px;color:#999;">'
    + 'Dhika\'s Game — unofficial, free-to-play, non-commercial Touhou fan project. Code: MIT License. '
    + 'Original code by Dhika with AI-assisted development by ChatGPT (OpenAI) and Claude (Anthropic). Touhou Project and third-party works remain with their respective rights holders.</div>';
  gameFrame.appendChild(msg);
  document.getElementById('restartBtn').addEventListener('click', () => initGame(0, state.mode));
  document.getElementById('mainMenuBtn').addEventListener('click', () => {
    if (typeof returnToLobbyFromGameOver === 'function') returnToLobbyFromGameOver();
  });
}

// ─── MAIN LOOP ────────────────────────────────────────────────────────────────
// One fixed 1/60 s simulation step. The real-time loop (gameLoop below) runs this
// 0..MAX_STEPS_PER_FRAME times per rendered frame, so game speed never depends on
// the monitor's refresh rate or on a hiccup in frame time.
function simStep(timestamp) {
  state.lastTime = timestamp;
  const dt = STEP_MS;
  state.runElapsedMs += dt;
  GameClock.tick(dt);                       // run-scoped timers (patterns, wave transitions)
  if (state.mode === 'endless') Endless.tick(dt);

  // i-frames
  if (state.player.invulnMs > 0) {
    state.player.invulnMs -= dt;
    if (state.player.invulnMs <= 0) { state.player.invulnMs = 0; charEl.classList.remove('invuln'); }
  }

  if (state.activeEffects.speedUp > 0) {
    state.activeEffects.speedUp = Math.max(0, state.activeEffects.speedUp - dt);
    updateHUD();
  }
  if (state.activeEffects.sizeUp > 0) {
    state.activeEffects.sizeUp = Math.max(0, state.activeEffects.sizeUp - dt);
    updateHUD();
  }
  if (state.player.bombCooldown > 0) {
    state.player.bombCooldown = Math.max(0, state.player.bombCooldown - dt);
    updateHUD();
  }
  tickSkyDrops(dt);
  updateDropItems();

  applyKeyboardMovement();

  const p = state.player;
  p.x += (p.targetX - p.x) * 0.75;
  p.y += (p.targetY - p.y) * 0.75;
  charEl.style.left = p.x + 'px';
  charEl.style.top  = p.y + 'px';
  
  if (state.player._reisenLaser) {
    const laser = state.player._reisenLaser;

    laser.x = p.x + PLAYER_SIZE + laser.offsetX;
    laser.y = p.y + PLAYER_SIZE / 2 - laser.height / 2 + laser.offsetY;

    laser.el.style.left = laser.x + 'px';
    laser.el.style.top = laser.y + 'px';
}

// Rapid fire effect
if (state.activeEffects.speedUp > 0) {
  p.shootInterval = 185;
} else {
  p.shootInterval = p.baseShootInterval;
}

if (state.enemies.some(e => e.alive)) {

  // Reisen's laser should appear immediately.
  if (
    p.characterId === 'Reisen' &&
    !state.player._reisenLaser
  ) {
    spawnPlayerBullet();
    p.lastShot = timestamp;
  }

  // Normal firing system for every other character.
  else if (timestamp - p.lastShot > p.shootInterval) {
    p.lastShot = timestamp;
    spawnPlayerBullet();
  }
}

  state.enemies.forEach(enemy => {
    if (!enemy.alive) return;
    if (timestamp - enemy.lastShot > enemy.patternInterval / Math.pow(state.speed || 1, 0.85)) {
      enemy.lastShot = timestamp;
      patterns[enemy.pattern](enemy);
    }
    moveEnemy(enemy);
    enemy.el.style.left = enemy.x + 'px';
    enemy.el.style.top  = enemy.y + 'px';
    updateEnemyHPBar(enemy);
  });

  // ── Player bullets ──
  state.playerBullets = state.playerBullets.filter(b => {

    if (b.track) {

  const target =
    state.enemies.find(e => e.alive);

  if (target) {

    const desired =
      Math.atan2(
        (target.y + ENEMY_SIZE / 2) - b.y,
        (target.x + ENEMY_SIZE / 2) - b.x
      );

    const current =
      Math.atan2(b.vy, b.vx);

    let diff = desired - current;

    while (diff > Math.PI)
      diff -= Math.PI * 2;

    while (diff < -Math.PI)
      diff += Math.PI * 2;

    const newAngle =
      current +
      Math.sign(diff)
      * Math.min(Math.abs(diff), b.turnSpeed);

    const spd =
      Math.hypot(b.vx, b.vy);

    b.vx = Math.cos(newAngle) * spd;
    b.vy = Math.sin(newAngle) * spd;
  }
}

    // Advance position. Lasers reposition themselves relative to the player
    // further down instead, so they're excluded here.
    if (!b.laser) {
      b.x += b.vx;
      b.y += b.vy;
    }

  if (b.slash) {

  b.life--;

  if (b.life <= 0) {

if (!b.laser) {
    removeTrail(b);
    b.el.remove();
    return false;
}
  }
}
    
    const bw = b.laser ? b.width : (b.size || BULLET_SIZE);
const bh = b.laser ? b.height : (b.size || BULLET_SIZE);

if (
    b.x < -bw ||
    b.x > FRAME_W ||
    b.y < -bh ||
    b.y > FRAME_H + bh
) {
    removeTrail(b);
    b.el.remove();
    return false;
}

for (const enemy of state.enemies) {
    if (!enemy.alive) continue;

    const eSize = vari(enemy, 'size', ENEMY_SIZE);

    if (rectsOverlap(
    b.x,
    b.y,
    bw,
    bh,
    enemy.x,
    enemy.y,
    eSize,
    eSize
)) {

    
    const damage = b.damage || 1;
    enemy.hp -= damage;
    flashHit(enemy.el);
    sfx("hit");
    vfx('bullet_hit', {
  x: b.x,
  y: b.y,
  enemyId: enemy.id,
  damage,
});

vfx(
  (enemy.id === 'Yuyuko' || enemy.id.startsWith('Youkai'))
    ? 'boss_hit'
    : 'enemy_hit',
  {
    x: enemy.x,
    y: enemy.y,
    enemyId: enemy.id,
    damage,
  }
);

    if (enemy.hp <= 0) {
  enemy.alive = false;
  enemy.el.remove();

  if (enemy.hpBar) {
    enemy.hpBar.wrap.remove();
  }

  applyDeathRewards(enemy);

  vfx(
    (enemy.id === 'Yuyuko' || enemy.id.startsWith('Youkai'))
      ? 'boss_death'
      : 'enemy_death',
    {
      x: enemy.x,
      y: enemy.y,
      enemyId: enemy.id,
    }
  );

  checkWaveClear();
}

    updateHUD();

    if (!b.laser) {
        removeTrail(b);
        b.el.remove();
        return false;
    }

    return true; // Laser survives and keeps existing
}
}
  
  updateTrail(b);
if (b.laser) { b.el.style.left = b.x + 'px'; b.el.style.top = b.y + 'px'; }
else setBulletPos(b.el, b.x, b.y);
return true;
});

  // ── Enemy bullets (in-place compaction, circular hitbox, swept test) ──
  const pcx = p.x + PLAYER_SIZE / 2;
  const pcy = p.y + PLAYER_SIZE / 2;
  const eb = state.enemyBullets;
  let w = 0;
  for (let i = 0; i < eb.length; i++) {
    const b = eb[i];
    if (stepEnemyBullet(b, p, pcx, pcy)) eb[w++] = b;
    if (!state.running) break;            // the run ended mid-loop (player died)
  }
  if (state.running) eb.length = w;

  if (state.hudDirty) { state.hudDirty = false; updateHUD(); }
}

// ─── REAL-TIME LOOP (fixed-timestep accumulator) ──────────────────────────────
let _acc = 0;
let _fpsFrames = 0, _fpsLast = 0, _fpsShown = 0;

function startLoop() {
  const token = ++state._loopToken;       // any older queued frame sees a stale token and exits
  state._lastFrame = 0;
  _acc = 0;
  requestAnimationFrame(t => gameLoop(t, token));
}

function gameLoop(timestamp, token) {
  if (token !== state._loopToken) return;
  if (!state.running || state.paused) return;
  if (typeof Guard !== 'undefined') Guard.heartbeat = performance.now();

  let frame = state._lastFrame ? timestamp - state._lastFrame : STEP_MS;
  state._lastFrame = timestamp;
  if (!(frame >= 0)) frame = STEP_MS;
  if (typeof Perf !== 'undefined') Perf.frame(frame);
  tickPerfOverlay(timestamp);

  // Lag catch: a long stall (tab throttled, GC, heavy device) must not fast-forward the game.
  if (frame > 120) frame = STEP_MS;

  // Hit-stop: freeze the simulation for a few ms on impactful hits (fx.js).
  if (state.hitStopMs > 0) { state.hitStopMs -= frame; frame = 0; }

  // Slow motion
  if (state.timeScaleMs > 0) {
    state.timeScaleMs -= frame;
    if (state.timeScaleMs <= 0) { state.timeScaleMs = 0; state.timeScale = 1; }
  }
  _acc += frame * (state.timeScale || 1);

  let steps = 0;
  while (_acc >= STEP_MS) {
    _acc -= STEP_MS;
    if (steps >= MAX_STEPS_PER_FRAME) { _acc = 0; break; }   // drop the backlog instead of spiralling
    steps++;
    state._simTs += STEP_MS;
    try {
      simStep(state._simTs);
    } catch (e) {
      if (typeof Guard !== 'undefined') { Guard.report(e, 'simStep'); Guard.sanitize(); }
    }
    if (!state.running || state.paused || token !== state._loopToken) break;
  }

  if (state.running && !state.paused && token === state._loopToken) {
    requestAnimationFrame(t => gameLoop(t, token));
  }
}

// ─── ENEMY BULLET STEP + PLAYER DAMAGE ────────────────────────────────────────
function segPointDist2(ax, ay, bx, by, px, py) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
  t = t < 0 ? 0 : (t > 1 ? 1 : t);
  const cx = ax + dx * t - px, cy = ay + dy * t - py;
  return cx * cx + cy * cy;
}

function disposeBullet(b) {
  removeTrail(b);
  if (b.el) b.el.remove();
  b._dead = true;
}

// Returns true while the bullet should stay alive.
function stepEnemyBullet(b, p, pcx, pcy) {
  if (b._dead || b._kill) { disposeBullet(b); return false; }

  if (b.wave) { b.age++; b.vy = Math.sin(b.age * b.waveFreq + b.wavePhase) * b.waveAmp; }
  if (b.track) {
    b.trackTime++;
    if (b.trackTime < b.maxTrackTime) steerBullet(b);
    else b.track = false;
  }

  const ox = b.x, oy = b.y;
  b.x += b.vx; b.y += b.vy;

  if (!Number.isFinite(b.x) || !Number.isFinite(b.y)) { disposeBullet(b); return false; }

  const bSize = b.size || BULLET_SIZE;
  if (b.x < -bSize || b.x > FRAME_W || b.y < -bSize || b.y > FRAME_H) {
    disposeBullet(b);
    return false;
  }

  // Circle (player core) vs circle (bullet), tested along the whole movement segment
  // so fast bullets can never tunnel through the player.
  const half = bSize / 2;
  const hitR = PLAYER_HITBOX_R + half * BULLET_HIT_SCALE;
  const d2 = segPointDist2(ox + half, oy + half, b.x + half, b.y + half, pcx, pcy);

  if (p.invulnMs <= 0) {
    if (d2 < hitR * hitR) {
      damagePlayer(b, p, pcx, pcy);
      return false;
    }
    const grazeR = hitR + GRAZE_PAD;
    if (!b._grazed && d2 < grazeR * grazeR) {
      b._grazed = true;
      onGraze(b, half);
    }
  }

  if (b.life !== null) {
    b.age++;
    if (b.age >= b.life) { disposeBullet(b); return false; }
  }

  setBulletPos(b.el, b.x, b.y);
  return true;
}

function onGraze(b, half) {
  if (state.mode === 'endless') addScore(5, false);
  const now = performance.now();
  if (now - (state._lastGrazeFx || 0) > 45) {
    state._lastGrazeFx = now;
    vfx('graze', { x: b.x + half, y: b.y + half });
  }
}

function grantInvuln(ms) {
  const p = state.player;
  p.invulnMs = Math.max(p.invulnMs || 0, ms);
  charEl.classList.add('invuln');
}

// Converts nearby enemy bullets into sparks (standard shmup "mercy clear" after a hit).
function clearBulletsAround(cx, cy, radius, all) {
  const r2 = radius * radius;
  const points = [];
  for (const b of state.enemyBullets) {
    if (b._dead || b._kill) continue;
    const half = (b.size || BULLET_SIZE) / 2;
    const dx = b.x + half - cx, dy = b.y + half - cy;
    if (all || dx * dx + dy * dy < r2) {
      b._kill = true;
      if (points.length < 40) points.push({ x: b.x + half, y: b.y + half });
      if (b.el) b.el.style.display = 'none';
    }
  }
  if (points.length) vfx('bomb_clear', { points });
}

function damagePlayer(b, p, pcx, pcy) {
  disposeBullet(b);

  if (p.barriers > 0) {
    p.barriers--;
    vfx('barrier_break', { x: p.x, y: p.y });
    showFloatingText('Barrier!', p.x, p.y - 20, '#44ffdd', './assets/imgs/shield.png');
    sfx('barrier');
    grantInvuln(BARRIER_INVULN_MS);
    clearBulletsAround(pcx, pcy, 46);
    updateHUD();
    return;
  }

  p.hp--;
  state.streak = 0;
  vfx('player_hit', { x: p.x, y: p.y, damage: b.damage || 1 });
  grantInvuln(HIT_INVULN_MS);
  clearBulletsAround(pcx, pcy, 95);
  updateHUD();

  if (p.hp <= 0) {
    if (p.goldenHearts > 0) {
      reviveWithGoldenHeart();
    } else {
      vfx('player_death', { x: p.x, y: p.y, characterId: p.characterId });
      endGame(false);
    }
  }
}

let cloudSpawner = null;

function startCloudSpawner() {
  if (cloudSpawner) clearInterval(cloudSpawner);
  cloudSpawner = setInterval(() => {
    if (typeof Perf !== 'undefined' && !Perf.params().clouds) return;   // low quality: no cloud sprites

    const textures = [
      'assets/background/cloud1.png',
      './assets/background/cloud2.png',
      './assets/background/cloud3.png',
      './assets/background/cloud4.png',
      './assets/background/cloud5.png',
      './assets/background/cloud6.png',
      './assets/background/cloud7.png',
      './assets/background/cloud8.png',
      './assets/background/cloud9.png',
      './assets/background/cloud10.png',
      './assets/background/cloud11.png',
      './assets/background/cloud12.png',
    ];

    const tex =
      textures[
        Math.floor(Math.random() * textures.length)
      ];

    spawnCloud(
      520,
      Math.random() * 220,
      260 + Math.random() * 120,
      50 + Math.random() * 40,
      tex
    );

  }, 4000);
}

// ─── SAVE SYSTEM (backs the Story mode "Continue" option) ─────────────────────
const SAVE_KEY = 'dg_save_progress';

function saveProgress() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      wave: state.currentWave,
      characterId: state.player.characterId,
      reimuUpgraded: CHARACTERS.Reimu.upgraded,
      goldenHearts: state.player.goldenHearts,
      timestamp: Date.now(),
    }));
  } catch (e) { /* localStorage unavailable — ignore */ }
}

function getSaveData() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) { return null; }
}

function clearSaveData() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
}

// ─── PAUSE / RESUME / STOP (used by menu.js) ──────────────────────────────────
function pauseGame() {
  if (!state.running || state.paused) return;
  state.paused = true;
  if (cloudSpawner) { clearInterval(cloudSpawner); cloudSpawner = null; }
}

function resumeGame() {
  if (!state.running || !state.paused) return;
  state.paused = false;
  startCloudSpawner();
  startLoop();
}

// Resume with a short 2-1 countdown so the player is never dropped back into a
// bullet curtain the instant the pause menu closes.
function cancelResumeCountdown() { state._cdToken++; }

function resumeWithCountdown() {
  if (!state.running || !state.paused) return;
  const token = ++state._cdToken;
  let n = 2;
  const tick = () => {
    if (token !== state._cdToken || !state.running || !state.paused) return;
    if (n > 0) {
      if (typeof FX !== 'undefined') FX.banner(String(n), null, 'count', 460);
      n--;
      setTimeout(tick, 430);
    } else {
      resumeGame();
    }
  };
  tick();
}

// Removes every DOM leftover of an ultimate (used on exit AND by the stuck-bomb watchdog).
function cleanupBombDOM() {
  document.querySelectorAll('.talisman').forEach(t => t.remove());
  document.querySelectorAll('.yukari-eye').forEach(e => e.remove());
  document.querySelectorAll('.youmu-ultimate-slash').forEach(s => s.remove());
  document.querySelectorAll('.reisen-ultimate-bullet').forEach(b => b.remove());
  document.querySelectorAll('.reisen-lock-vfx').forEach(e => e.remove());
  ['bomb-cutin', 'marisa-bomb-cutin', 'yukari-bomb-cutin', 'youmu-bomb-cutin', 'reisen-bomb-cutin'].forEach(id => {
    const v = document.getElementById(id);
    if (v) { try { v.pause(); } catch (e) { /* ignore */ } v.classList.remove('active'); }
  });
  const marisaBeamEl = document.getElementById('marisa-beam');
  if (marisaBeamEl) { marisaBeamEl.classList.remove('active'); marisaBeamEl.style.width = '0px'; marisaBeamEl.style.opacity = ''; }
  const marisaChargeEl = document.getElementById('marisa-charge');
  if (marisaChargeEl) marisaChargeEl.classList.remove('active');
  const bombFlashEl = document.getElementById('bomb-flash');
  if (bombFlashEl) bombFlashEl.classList.remove('active');
  if (typeof FX !== 'undefined') { FX.beam = null; FX.speedLines = null; if (FX.barsEl) FX.barsEl.classList.remove('on'); }
}

// Last-resort recovery if an ultimate throws or hangs: put the game back in a playable state.
function forceEndBombSequence(reason) {
  try { cleanupBombDOM(); } catch (e) { /* ignore */ }
  state.bombSequenceActive = false;
  state.player.bombCooldown = Math.max(state.player.bombCooldown, BOMB_COOLDOWN_MS);
  setBombUIHidden(false);
  updateHUD();
  if (typeof Guard !== 'undefined') Guard.toast('⚠ Ultimate interrupted (' + (reason || 'recovered') + ')');
  if (state.running && state.paused && !(typeof pauseOpen !== 'undefined' && pauseOpen)) resumeGame();
}

// Fully tears down the current run and hides the player sprite — used when the
// player exits to the lobby mid-run rather than winning/losing naturally.
function stopGame() {
  state.running = false;
  state.paused  = false;
  state._runGen++;               // orphaned async work (bombs, timeouts) compares against this and aborts
  state._loopToken++;
  state._cdToken++;
  GameClock.reset();
  if (cloudSpawner) { clearInterval(cloudSpawner); cloudSpawner = null; }

  [...state.playerBullets, ...state.enemyBullets].forEach(b => { removeTrail(b); b.el?.remove(); });
  state.playerBullets.length = 0;
  state.enemyBullets.length  = 0;

  state.dropItems.forEach(d => d.el?.remove());
  state.dropItems.length = 0;

  state.enemies.forEach(e => { e.el?.remove(); if (e.hpBar) e.hpBar.wrap.remove(); });
  state.enemies.length = 0;

  if (state.player._reisenLaser) {
    state.player._reisenLaser.el.remove();
    state.player._reisenLaser = null;
  }

  document.querySelectorAll('.cloud').forEach(c => c.remove());
  cleanupBombDOM();
  state.bombSequenceActive = false;
  state.hitStopMs = 0; state.timeScale = 1; state.timeScaleMs = 0;
  state._bossMusic = undefined;
  charEl.classList.remove('invuln');
  if (typeof FX !== 'undefined') FX.reset();
  if (typeof Endless !== 'undefined') Endless.resetMedia();

  const oldMsg = document.getElementById('endmsg');
  if (oldMsg) oldMsg.remove();

  if (bossBarEl) bossBarEl.style.display = 'none';
  charEl.style.display = 'none';
}

// Recovery helper for the safety dialog: respawn the current wave with full HP.
function restartCurrentWave() {
  if (!state.running) return;
  const p = state.player;
  [...state.playerBullets, ...state.enemyBullets].forEach(b => { removeTrail(b); b.el?.remove(); });
  state.playerBullets.length = 0;
  state.enemyBullets.length  = 0;
  state.dropItems.forEach(d => d.el?.remove());
  state.dropItems.length = 0;
  if (p._reisenLaser) { p._reisenLaser.el.remove(); p._reisenLaser = null; }
  cleanupBombDOM();
  state.bombSequenceActive = false;
  setBombUIHidden(false);
  GameClock.reset();
  p.hp = p.maxHp;
  p.x = p.targetX = 60; p.y = p.targetY = 180;
  grantInvuln(1500);
  spawnWave(state.currentWave);
  updateHUD();
  if (state.paused) resumeGame(); else startLoop();
}

// ─── INIT ─────────────────────────────────────────────────────────────────────
// startWave: optional wave index to begin on (used by the Continue flow in
// menu.js). mode: 'story' (default) or 'endless'.
function initGame(startWave, mode) {
  const old = document.getElementById('endmsg');
  if (old) old.remove();
  if (bossBarEl) bossBarEl.style.display = 'none';
  charEl.style.display = 'block';
  state._runGen++;
  state._loopToken++;
  state._cdToken++;
  state._ended = false;
  state._waveTransition = false;
  state._bossMusic = undefined;
  state.paused = false;
  state.mode = (mode === 'endless') ? 'endless' : 'story';
  state.score = 0;
  state.streak = 0;
  state.speed = 1;
  state.hitStopMs = 0; state.timeScale = 1; state.timeScaleMs = 0;
  GameClock.reset();
  cleanupBombDOM();
  if (typeof FX !== 'undefined') FX.reset();
  if (state.mode === 'endless') Endless.begin(); else Endless.resetMedia();
  charEl.classList.remove('invuln');

  if (state.player._reisenLaser) {
    state.player._reisenLaser.el.remove();
    state.player._reisenLaser = null;
  }

  [...state.playerBullets, ...state.enemyBullets].forEach(b => { removeTrail(b); b.el?.remove(); });
  state.playerBullets.length = 0;
  state.enemyBullets.length  = 0;

  state.dropItems.forEach(d => d.el?.remove());
  state.dropItems.length = 0;
  document.querySelectorAll('.cloud').forEach(c => c.remove());
  state.player.barriers = 3;
  state.player.goldenHearts = 0;
  state.player.bombs = BOMB_START_COUNT;
  state.player.bombCooldown = 0;
  state.player.invulnMs = 0;
  state.bombSequenceActive = false;
  state.runElapsedMs = 0;
  state.activeEffects.speedUp = 0;
  state.activeEffects.sizeUp  = 0;
  _dropTimer = 0;
  _hudLast.hearts = ''; _hudLast.wave = ''; _hudLast.bomb = '';

  // Reset Reimu upgrade state
  CHARACTERS.Reimu.upgraded = false;
  for (const k in killCounts) delete killCounts[k];

  state.player.x        = 60;
  state.player.y        = 180;
  state.player.targetX  = 60;
  state.player.targetY  = 180;
  state.player.hp       = state.player.maxHp;
  state.player.lastShot = 0;
  state.currentWave = (typeof startWave === 'number' && startWave >= 0 && startWave < WAVES.length)
    ? Math.floor(startWave)
    : 0;
  lastMouseX = null; lastMouseY = null;

  spawnWave(state.currentWave);

  vfx('stage_start', {
    characterId: state.player.characterId,
    wave: state.currentWave,
  });

  state.running  = true;
  state._simTs   = performance.now();   // keep enemy.lastShot = 0 semantics: they fire on the first step
  state.lastTime = state._simTs;
  startLoop();

  startCloudSpawner();
}

applyCharacterTexture();

// The glowing core marks the player's REAL hitbox (the sprite itself is harmless).
(function installHitboxCore() {
  const core = document.createElement('i');
  core.className = 'player-core';
  charEl.appendChild(core);
})();
