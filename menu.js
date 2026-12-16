// ═══════════════════════════════════════════════════════════════════════════════
// menu.js  —  Startup / Lobby / Mode / Character / Settings / Pause menu system
// Load AFTER layout.js and script.js in index.html.
//
// IMPORTANT: #menu-overlay lives OUTSIDE .Gameframe in the DOM and is a fixed,
// full-viewport layer with its own simple responsive CSS. It never touches
// LAYOUT/applyLayout() or .Gameframe's own positioning — the two systems are
// completely decoupled so menu state can never corrupt game rendering (and
// vice versa).
//
// This file talks directly to globals defined in the other two files (all three
// are classic, non-module scripts sharing one global scope):
//   from script.js  → state, CHARACTERS, CHARACTER_TEXTURES, charEl,
//                      initGame, stopGame, pauseGame, resumeGame,
//                      applyCharacterTexture, getSaveData, clearSaveData
// ═══════════════════════════════════════════════════════════════════════════════

const CHAR_LIST = ['Reimu', 'Marisa', 'Yukari', 'Youmu', 'Reisen'];

// Used as a placeholder background + initial letter whenever a character's
// artwork fails to load (e.g. the asset file doesn't exist yet).
const CHAR_FALLBACK_COLOR = {
  Reimu:  '#ff4444',
  Marisa: '#ffcc33',
  Yukari: '#bb66ff',
  Youmu:  '#88ffee',
  Reisen: '#ff88cc',
};

const CHAR_SAVE_KEY = 'dg_selected_character';
const SETTINGS_KEY  = 'dg_settings';

// ─── AUDIO MANAGER ─────────────────────────────────────────────────────────────
// Centralized BGM/SFX routing. BGM files are supplied by the project assets;
// gameplay currently uses fire.mp3 while the menu uses lsnd.mp3.
const AUDIO_DEBUG_LOG = false; // flip to true to see hook calls while wiring up real audio
const AUDIO_ASSETS = {
  bgm: {
    menu: 'assets/bgms/lsnd.mp3',
    game: 'assets/bgms/fire.mp3',
  },
  // SFX Expansion V2 asset map; existing BGM and voice configuration preserved.
  sfx: {
    // Pools rotate variants so repeated combat events do not sound identical.
    ui_click: ['assets/sfx/ui_click_1.ogg','assets/sfx/ui_click_2.ogg','assets/sfx/ui_click_3.ogg','assets/sfx/ui_click_4.ogg','assets/sfx/ui_click_5.ogg'],
    ui_confirm: ['assets/sfx/ui_confirm_1.ogg','assets/sfx/ui_confirm_2.ogg','assets/sfx/ui_confirm_3.ogg','assets/sfx/ui_confirm_4.ogg'],
    ui_back: ['assets/sfx/ui_back_1.ogg','assets/sfx/ui_back_2.ogg','assets/sfx/ui_back_3.ogg','assets/sfx/ui_back_4.ogg'],
    pause: ['assets/sfx/pause_1.ogg','assets/sfx/pause_2.ogg','assets/sfx/pause_3.ogg','assets/sfx/pause_4.ogg'],
    ui_error: ['assets/sfx/ui_error_1.ogg','assets/sfx/ui_error_2.ogg','assets/sfx/ui_error_3.ogg','assets/sfx/ui_error_4.ogg'],
    player_shoot: ['assets/sfx/player_shoot_1.mp3','assets/sfx/player_shoot_2.mp3','assets/sfx/player_shoot_3.mp3'],
    enemy_shoot: ['assets/sfx/enemy_shoot_1.ogg','assets/sfx/enemy_shoot_2.ogg','assets/sfx/enemy_shoot_3.ogg','assets/sfx/enemy_shoot_4.ogg','assets/sfx/enemy_shoot_5.ogg'],
    bullet_hit: ['assets/sfx/bullet_hit_1.ogg','assets/sfx/bullet_hit_2.ogg','assets/sfx/bullet_hit_3.ogg','assets/sfx/bullet_hit_4.ogg','assets/sfx/bullet_hit_5.ogg'],
    player_hit: ['assets/sfx/player_hit_1.ogg','assets/sfx/player_hit_2.ogg','assets/sfx/player_hit_3.ogg','assets/sfx/player_hit_4.ogg','assets/sfx/player_hit_5.ogg'],
    player_death: ['assets/sfx/player_death_1.ogg','assets/sfx/player_death_2.ogg'],
    player_revive: ['assets/sfx/player_revive.mp3'],
    enemy_hit: ['assets/sfx/enemy_hit_1.ogg','assets/sfx/enemy_hit_2.ogg','assets/sfx/enemy_hit_3.ogg','assets/sfx/enemy_hit_4.ogg','assets/sfx/enemy_hit_5.ogg'],
    enemy_death: ['assets/sfx/enemy_death_1.ogg','assets/sfx/enemy_death_2.ogg','assets/sfx/enemy_death_3.ogg','assets/sfx/enemy_death_4.ogg','assets/sfx/enemy_death_5.ogg'],
    enemy_spawn: ['assets/sfx/enemy_spawn_1.ogg','assets/sfx/enemy_spawn_2.ogg','assets/sfx/enemy_spawn_3.ogg','assets/sfx/enemy_spawn_4.ogg'],
    pickup: ['assets/sfx/pickup_1.mp3','assets/sfx/pickup_2.mp3','assets/sfx/pickup_3.mp3','assets/sfx/pickup_4.mp3','assets/sfx/pickup_5.mp3','assets/sfx/pickup_6.mp3'],
    golden_heart: ['assets/sfx/golden_heart_1.mp3','assets/sfx/golden_heart_2.mp3','assets/sfx/golden_heart_3.mp3','assets/sfx/golden_heart_4.mp3','assets/sfx/golden_heart_5.mp3','assets/sfx/golden_heart_6.mp3'],
    barrier_break: ['assets/sfx/barrier_break_1.ogg','assets/sfx/barrier_break_2.ogg','assets/sfx/barrier_break_3.ogg','assets/sfx/barrier_break_4.ogg'],
    bomb: ['assets/sfx/bomb_1.ogg','assets/sfx/bomb_2.ogg'],
    boss_warning: ['assets/sfx/boss_warning_1.ogg','assets/sfx/boss_warning_2.ogg','assets/sfx/boss_warning_3.ogg'],
    boss_enter: ['assets/sfx/boss_enter_1.ogg','assets/sfx/boss_enter_2.ogg','assets/sfx/boss_enter_3.ogg','assets/sfx/boss_enter_4.ogg','assets/sfx/boss_enter_5.ogg'],
    boss_phase: ['assets/sfx/boss_phase_1.mp3','assets/sfx/boss_phase_2.mp3','assets/sfx/boss_phase_3.mp3','assets/sfx/boss_phase_4.mp3','assets/sfx/boss_phase_5.mp3','assets/sfx/boss_phase_6.mp3','assets/sfx/boss_phase_7.mp3'],
    boss_hit: ['assets/sfx/boss_hit_1.ogg','assets/sfx/boss_hit_2.ogg','assets/sfx/boss_hit_3.ogg','assets/sfx/boss_hit_4.ogg','assets/sfx/boss_hit_5.ogg'],
    boss_death: ['assets/sfx/boss_death_1.ogg','assets/sfx/boss_death_2.ogg','assets/sfx/boss_death_3.ogg','assets/sfx/boss_death_4.ogg','assets/sfx/boss_death_5.ogg'],
    wave_clear: ['assets/sfx/wave_clear.ogg'],
    stage_start: ['assets/sfx/stage_start_1.mp3','assets/sfx/stage_start_2.mp3','assets/sfx/stage_start_3.mp3'],
    game_over: ['assets/sfx/game_over_1.mp3','assets/sfx/game_over_2.mp3'],
    victory: ['assets/sfx/victory.ogg'],
    // Character-specific signature pools.
    yukari_bomb_start: ['assets/sfx/yukari_eye_appear_1.ogg','assets/sfx/yukari_eye_appear_2.ogg','assets/sfx/yukari_eye_appear_3.ogg'],
    yukari_bomb_hit: ['assets/sfx/boss_hit_1.ogg','assets/sfx/boss_hit_2.ogg','assets/sfx/boss_hit_3.ogg'],
    yukari_bomb_end: ['assets/sfx/bomb_1.ogg','assets/sfx/bomb_2.ogg'],
    yukari_eye_appear: ['assets/sfx/yukari_eye_appear_1.ogg','assets/sfx/yukari_eye_appear_2.ogg','assets/sfx/yukari_eye_appear_3.ogg'],
    yukari_eye_open: ['assets/sfx/yukari_eye_open_1.mp3','assets/sfx/yukari_eye_open_2.mp3','assets/sfx/yukari_eye_open_3.mp3'],
    youmu_bomb_start: ['assets/sfx/youmu_slash_barrage_1.ogg','assets/sfx/youmu_slash_barrage_2.ogg','assets/sfx/youmu_slash_barrage_3.ogg'],
    youmu_bomb_hit: ['assets/sfx/boss_hit_1.ogg','assets/sfx/boss_hit_2.ogg','assets/sfx/boss_hit_3.ogg'],
    youmu_bomb_end: ['assets/sfx/youmu_final_slash_1.mp3','assets/sfx/youmu_final_slash_2.mp3','assets/sfx/youmu_final_slash_3.mp3'],
    youmu_slash_barrage: ['assets/sfx/youmu_slash_barrage_1.ogg','assets/sfx/youmu_slash_barrage_2.ogg','assets/sfx/youmu_slash_barrage_3.ogg'],
    youmu_final_slash: ['assets/sfx/youmu_final_slash_1.mp3','assets/sfx/youmu_final_slash_2.mp3','assets/sfx/youmu_final_slash_3.mp3'],
    reisen_bomb_start: ['assets/sfx/reisen_lockon_1.mp3','assets/sfx/reisen_lockon_2.mp3','assets/sfx/reisen_lockon_3.mp3'],
    reisen_lockon: ['assets/sfx/reisen_lockon_1.mp3','assets/sfx/reisen_lockon_2.mp3','assets/sfx/reisen_lockon_3.mp3'],
    reisen_launch: ['assets/sfx/reisen_launch_1.mp3','assets/sfx/reisen_launch_2.mp3','assets/sfx/reisen_launch_3.mp3'],
    reisen_bomb_hit: ['assets/sfx/boss_hit_1.ogg','assets/sfx/boss_hit_2.ogg','assets/sfx/boss_hit_3.ogg'],
    reisen_bomb_end: ['assets/sfx/bomb_1.ogg','assets/sfx/bomb_2.ogg']
  }
};

const AudioManager = {
  bgmTrack: null,
  bgmAudio: null,
  ctx: null,
  activeVoice: null,
  voiceAudioCache: new Map(),
  voicePriority: 0,

  initBGM() {
    this.bgmAudio = document.getElementById('lobby-bgm');

    if (!this.bgmAudio) return;

    this.bgmAudio.loop = true;
    this.bgmAudio.volume = this.getVolume('bgm');
  },

  // ─────────────────────────────────────────────────────────────
  // Web Audio SFX engine
  // ─────────────────────────────────────────────────────────────

  ensureContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  },

  _s: null,
  readSettings() {
    if (!this._s) {
      try { const raw = localStorage.getItem(SETTINGS_KEY); this._s = raw ? JSON.parse(raw) : {}; }
      catch (e) { this._s = {}; }
    }
    return this._s;
  },
  invalidateSettings() { this._s = null; },

  getVolume(type = 'sfx') {
    const v = this.readSettings()[type];
    const value = (typeof v === 'number') ? v : 70;
    return Math.max(0, Math.min(100, value)) / 100;
  },

  isMuted() { return !!this.readSettings().muteAll; },

  // ── Buffered SFX: decode once, play with zero allocation (falls back to <audio> on file://) ──
  sfxBuffers: new Map(),
  sfxLoading: new Map(),
  loadSfxBuffer(src) {
    if (this.sfxBuffers.has(src)) return Promise.resolve(this.sfxBuffers.get(src));
    if (this.sfxLoading.has(src)) return this.sfxLoading.get(src);
    const ctx = this.ensureContextQuiet();
    if (!ctx || location.protocol === 'file:') return Promise.resolve(null);
    const p = fetch(src)
      .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
      .then(buf => new Promise((res, rej) => ctx.decodeAudioData(buf, res, rej)))
      .then(decoded => { this.sfxBuffers.set(src, decoded); return decoded; })
      .catch(() => null)
      .finally(() => this.sfxLoading.delete(src));
    this.sfxLoading.set(src, p);
    return p;
  },
  ensureContextQuiet() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { this.ctx = new AC(); } catch (e) { return null; }
    }
    return this.ctx;
  },
  preloadAllSfx(onProgress) {
    const list = [];
    Object.values(AUDIO_ASSETS.sfx).forEach(v => (Array.isArray(v) ? v : [v]).forEach(x => x && list.push(x)));
    let done = 0;
    return Promise.all(list.map(src => this.loadSfxBuffer(src).then(() => { done++; if (onProgress) onProgress(done, list.length); })));
  },

  tone(freq, duration, type = 'square', volume = 0.08, slideTo = null) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);

    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, slideTo),
        ctx.currentTime + duration
      );
    }

    const finalVolume = volume * this.getVolume('sfx');

    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(
      Math.max(0.0001, finalVolume),
      ctx.currentTime + 0.005
    );
    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      ctx.currentTime + duration
    );

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + duration + 0.01);
  },

  applyVolumes() {
    this.invalidateSettings();
    if (this.activeVoice) {
      this.activeVoice.volume = this.getVolume('voice');
      this.activeVoice.muted = this.isMuted();
    }
    if (this.bgmAudio) {
      this.bgmAudio.volume = this.getVolume('bgm');
      this.bgmAudio.muted = this.isMuted();
    }
  },

  setMuted(muted) {
    if (this.activeVoice) this.activeVoice.muted = !!muted;
    if (this.bgmAudio) {
      // Do NOT pause or reset currentTime. This is a true output mute.
      this.bgmAudio.muted = !!muted;
    }
  },

  playBGM(track) {
    const src = AUDIO_ASSETS.bgm[track];
    if (!src) return;

    if (!this.bgmAudio) {
      this.initBGM();
    }

    if (!this.bgmAudio) return;

    if (!this.bgmAudio.src.endsWith(src)) {
      this.bgmAudio.src = src;
      this.bgmAudio.currentTime = 0;
    }

    this.bgmAudio.loop = true;
    this.bgmAudio.volume = this.getVolume('bgm');
    this.bgmAudio.muted = this.isMuted();

    // Keep the track playing while muted so unmuting continues from the
    // current position instead of restarting the song.
    this.bgmAudio.play().catch(() => {});

    this.bgmTrack = track;
  },

  stopBGM() {
    if (!this.bgmAudio) return;

    this.bgmAudio.pause();
    this.bgmAudio.currentTime = 0;
    this.bgmTrack = null;
  },

  playSFX(name) {
    if (this.isMuted()) return;

    const aliases = {
      shoot: 'player_shoot', hit: 'enemy_hit', death: 'enemy_death',
      drop: 'pickup', goldenHeart: 'golden_heart', barrier: 'barrier_break',
      revive: 'player_revive'
    };
    const key = aliases[name] || name;
    let src = AUDIO_ASSETS.sfx[key];
    if (!src) return;
    if (Array.isArray(src)) {
      // Avoid immediate repeats when possible, while keeping pools randomized.
      const previous = this.sfxLastVariant && this.sfxLastVariant[key];
      if (src.length > 1 && previous) {
        const choices = src.filter(item => item !== previous);
        src = choices[Math.floor(Math.random() * choices.length)];
      } else {
        src = src[Math.floor(Math.random() * src.length)];
      }
      if (!this.sfxLastVariant) this.sfxLastVariant = Object.create(null);
      this.sfxLastVariant[key] = src;
    }

    const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    // Initialize per-effect cooldown state lazily; older AudioManager instances
    // may not have this property yet.
    if (!this.sfxLastPlayed) this.sfxLastPlayed = Object.create(null);
    const cooldowns = {
      player_shoot: 45, enemy_shoot: 70, bullet_hit: 35, enemy_hit: 35,
      boss_hit: 55, enemy_death: 35, enemy_spawn: 80, pickup: 55, golden_heart: 100,
      player_revive: 100, barrier_break: 70, ui_click: 30,
      ui_confirm: 50, ui_back: 50, pause: 100, boss_warning: 300,
      boss_enter: 180, boss_phase: 180, bomb: 120,
      yukari_eye_appear: 70, yukari_eye_open: 70, yukari_bomb_start: 90,
      yukari_bomb_hit: 45, yukari_bomb_end: 120, youmu_bomb_start: 90,
      youmu_slash_barrage: 45, youmu_final_slash: 100, youmu_bomb_hit: 45,
      youmu_bomb_end: 120, reisen_bomb_start: 90, reisen_lockon: 60,
      reisen_launch: 70, reisen_bomb_hit: 45, reisen_bomb_end: 120
    };
    const cooldown = cooldowns[key] ?? 32;
    if (cooldown && now - (this.sfxLastPlayed[key] || 0) < cooldown) return;
    this.sfxLastPlayed[key] = now;

    try {
      const buf = this.sfxBuffers.get(src);
      const ctx = buf && this.ensureContext();
      if (buf && ctx) {
        const node = ctx.createBufferSource();
        const gain = ctx.createGain();
        node.buffer = buf;
        gain.gain.value = this.getVolume('sfx');
        node.connect(gain); gain.connect(ctx.destination);
        node.start(0);
        return;
      }
      if (!this.sfxBuffers.has(src)) this.loadSfxBuffer(src);    // warm for next time
      const audio = new Audio(src);
      audio.preload = 'auto';
      audio.volume = this.getVolume('sfx');
      audio.muted = this.isMuted();
      const playback = audio.play();
      if (playback && typeof playback.catch === 'function') playback.catch(() => {});
    } catch (e) {
      // Missing or unsupported audio must never interrupt gameplay.
    }
  },

  playVoice(characterId, context) {
    // Cutscene and attack callouts are separate files so each can be timed to
    // the actual visual event. All voice playback respects the Voice slider.
    const id = String(characterId || '').toLowerCase();
    const files = {
      reimu:  { ult_cutin: 'reimu_ult_cutin.wav',  ult_attack: 'reimu_ult_attack.wav' },
      marisa: { ult_cutin: 'marisa_ult_cutin.wav', ult_attack: 'marisa_ult_attack.wav' },
      reisen: { ult_cutin: 'reisen_ult_cutin.wav', ult_attack: 'reisen_ult_attack.wav' },
      youmu:  { ult_cutin: 'youmu_ult_cutin.wav',  ult_attack: 'youmu_ult_attack.wav' },
      yukari: { ult_cutin: 'yukari_ult_cutin.wav', ult_attack: 'yukari_ult_attack.wav' },
    };
    const filename = files[id] && files[id][context];
    if (!filename || this.isMuted() || this.getVolume('voice') <= 0) return null;

    // A newly triggered ultimate voice takes priority over any previous bark.
    this.stopVoice();
    const src = `./assets/voices/${filename}`;
    let audio = this.voiceAudioCache.get(src);
    if (!audio) {
      audio = new Audio(src);
      audio.preload = 'auto';
      this.voiceAudioCache.set(src, audio);
    }
    audio.pause();
    audio.currentTime = 0;
    audio.volume = this.getVolume('voice');
    audio.muted = this.isMuted();
    this.activeVoice = audio;
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') playPromise.catch(() => {});
    return audio;
  },

  stopVoice() {
    if (!this.activeVoice) return;
    this.activeVoice.pause();
    try { this.activeVoice.currentTime = 0; } catch (e) {}
    this.activeVoice = null;
  },
};

const ALL_SCREENS = ['startup', 'lobby', 'modes', 'story', 'endless', 'characters', 'settings', 'about'];

// ─── NAVIGATION STATE ──────────────────────────────────────────────────────────
let screenStack       = ['startup'];   // pre-game menu navigation history
let uiMode             = 'menu';        // 'menu' (browsing menus) | 'game' (playing)
let settingsOpenedFrom = 'lobby';       // 'lobby' | 'pause' — where Settings' Return goes
let pauseOpen          = false;
let aboutOpenedFrom    = null;          // remembers the UI context that opened About/Credits

// ─── OVERLAY VISIBILITY ─────────────────────────────────────────────────────────
function setOverlayVisible(visible) {
  const overlay = document.getElementById('menu-overlay');
  if (overlay) overlay.classList.toggle('active', visible);
}

// ─── SCREEN NAVIGATION (pre-game flow) ──────────────────────────────────────────
function showScreenOnly(name) {
  ALL_SCREENS.forEach(s => {
    const el = document.getElementById('screen-' + s);
    if (el) el.classList.toggle('active', s === name);
  });
  setOverlayVisible(name !== null);
  updateShortcutVisibility();
  if (name === 'startup') AudioManager.playVoice(state.player.characterId, 'start');
}

function pushScreen(name) {
  vfx('ui_click', {
    screen: name,
  });

  screenStack.push(name);
  showScreenOnly(name);
}

function popScreen() {
  vfx('ui_back', {
    screen: screenStack[screenStack.length - 1],
  });

  if (screenStack.length > 1) screenStack.pop();
  showScreenOnly(screenStack[screenStack.length - 1]);
}

function openAboutCredits() {
  // About/Credits can be opened while the game is paused. In that case it must
  // not use the old pre-game screenStack, or closing it can resurrect the lobby.
  aboutOpenedFrom = {
    uiMode,
    settingsOpenedFrom,
  };

  vfx('ui_click', {
    screen: 'about',
  });

  document.getElementById('screen-settings').classList.remove('active');
  document.getElementById('screen-about').classList.add('active');
  setOverlayVisible(true);
}

function closeAboutCredits() {
  vfx('ui_back', {
    screen: 'about',
  });

  document.getElementById('screen-about').classList.remove('active');

  if (aboutOpenedFrom && aboutOpenedFrom.uiMode === 'game') {
    // Restore the in-game pause/settings context instead of touching the
    // pre-game screenStack. Gameplay remains paused exactly where it was.
    document.getElementById('screen-settings').classList.add('active');
    setOverlayVisible(true);
    updateShortcutVisibility();
  } else {
    // Normal lobby/settings navigation still uses the regular menu stack.
    showScreenOnly(screenStack[screenStack.length - 1]);
  }

  aboutOpenedFrom = null;
}

function jumpToScreen(name) {
  // Always keep 'startup' as the floor of the stack so the title screen
  // is never permanently unreachable — e.g. after playing a run and hitting
  // "Exit to Lobby", the stack used to become just ['lobby'], and Lobby's
  // Return button had nothing left to pop to.
  screenStack = (name === 'startup') ? ['startup'] : ['startup', name];
  showScreenOnly(name);
}

// ─── UI MODE (menu vs live gameplay) ────────────────────────────────────────────
// Purely a UI-visibility concept now — it no longer touches layout.js or
// .Gameframe's own scale/position in any way.
function setUIMode(mode) {
  uiMode = mode;
  document.body.classList.toggle('dg-menu-mode', mode === 'menu');
  updateShortcutVisibility();

  AudioManager.playBGM(
    mode === 'menu' ? 'menu' : 'game'
  );
}

// The persistent bottom-right gear: visible on the Lobby (opens Settings) and
// during live gameplay (opens the Pause overlay). Hidden everywhere else.
// The bottom-left bomb button mirrors it: visible only during live,
// unpaused gameplay.
function updateShortcutVisibility() {
  const shortcut = document.getElementById('btn-settings-shortcut');
  const bombBtn  = document.getElementById('btn-bomb');
  const top = screenStack[screenStack.length - 1];
  const showOnLobby = uiMode === 'menu' && top === 'lobby';
  const showInGame  = uiMode === 'game' && !pauseOpen;
  if (shortcut) shortcut.style.display = (showOnLobby || showInGame) ? 'flex' : 'none';
  if (bombBtn)  bombBtn.style.display  = showInGame ? 'flex' : 'none';
}

// ─── CHARACTER PREVIEW HELPERS ──────────────────────────────────────────────────
function setCharPreview(wrapId, id) {
  const wrap = document.getElementById(wrapId);
  if (!wrap) return;
  wrap.innerHTML = '';
  wrap.style.background = 'transparent';

  const tex = CHARACTER_TEXTURES[id];
  const img = document.createElement('img');
  img.alt = id;
  img.onerror = () => {
    wrap.innerHTML = '';
    wrap.style.background = CHAR_FALLBACK_COLOR[id] || '#444';
    wrap.textContent = id.charAt(0);
  };
  wrap.appendChild(img);
  if (tex) { img.src = tex; } else { img.onerror(); }
}

function buildCharacterThumbs() {
  const row = document.getElementById('charThumbRow');
  if (!row) return;
  row.innerHTML = '';

  CHAR_LIST.forEach(id => {
    const thumb = document.createElement('button');
    thumb.type = 'button';
    thumb.className = 'char-thumb';
    thumb.dataset.charId = id;

    const imgWrap = document.createElement('div');
    imgWrap.className = 'char-thumb-imgwrap';
    const img = document.createElement('img');
    img.alt = id;
    img.onerror = () => {
      imgWrap.innerHTML = '';
      imgWrap.style.background = CHAR_FALLBACK_COLOR[id] || '#444';
      imgWrap.textContent = id.charAt(0);
    };
    const tex = CHARACTER_TEXTURES[id];
    imgWrap.appendChild(img);
    if (tex) { img.src = tex; } else { img.onerror(); }

    const label = document.createElement('span');
    label.className = 'char-thumb-label';
    label.textContent = id;

    thumb.appendChild(imgWrap);
    thumb.appendChild(label);
    thumb.addEventListener('click', () => selectCharacter(id));
    row.appendChild(thumb);
  });
}

function refreshCharacterScreen() {
  const id = state.player.characterId;
  setCharPreview('charSelectImgWrap', id);
  const nameEl = document.getElementById('charSelectName');
  if (nameEl) nameEl.textContent = id;
  document.querySelectorAll('.char-thumb').forEach(t => {
    t.classList.toggle('char-thumb--selected', t.dataset.charId === id);
  });
}

// Selecting a character immediately updates script.js's live game state so
// it's the character used the next time gameplay starts.
function selectCharacter(id) {
  state.player.characterId = id;
  applyCharacterTexture();
  try { localStorage.setItem(CHAR_SAVE_KEY, id); } catch (e) { /* ignore */ }
  refreshCharacterScreen();
  setCharPreview('startupPreviewWrap', id);
  AudioManager.playVoice(id, 'select');
}

// Shows/hides the FPS and run-timer readouts based on their settings toggles.
// The readouts themselves are updated from script.js's gameLoop; this only
// controls whether they're visible at all.
function updatePerfOverlayVisibility() {
  let s = { showFps: false, showTimer: true };
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) s = Object.assign(s, JSON.parse(raw));
  } catch (e) { /* ignore */ }

  const fpsEl   = document.getElementById('fps-readout');
  const timerEl = document.getElementById('timer-readout');
  if (fpsEl)   fpsEl.style.display   = s.showFps   ? '' : 'none';
  if (timerEl) timerEl.style.display = s.showTimer ? '' : 'none';
}

// ─── SETTINGS ───────────────────────────────────────────────────────────────
function loadSettingsUI() {
  let s = {
    sfx: 70, bgm: 70, voice: 70,
    mousepad: true,
    muteAll: false,
    vfxEnabled: true,
    screenShake: true,
    showFps: false,
    showTimer: true,
  };
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) s = Object.assign(s, JSON.parse(raw));
  } catch (e) { /* ignore */ }

  const sfxEl   = document.getElementById('vol-sfx');
  const bgmEl   = document.getElementById('vol-bgm');
  const voiceEl = document.getElementById('vol-voice');
  const mousepadEl    = document.getElementById('toggle-mousepad');
  const muteAllEl     = document.getElementById('toggle-mute-all');
  const vfxEl         = document.getElementById('toggle-vfx');
  const shakeEl       = document.getElementById('toggle-shake');
  const fpsEl         = document.getElementById('toggle-fps');
  const timerEl       = document.getElementById('toggle-timer');

if (mousepadEl) {
  mousepadEl.checked = s.mousepad;

  if (typeof SETTINGS !== 'undefined') {
    SETTINGS.TRACKPAD_ENABLED = s.mousepad;
    applyLayout();
  }
}
  if (sfxEl)   sfxEl.value   = s.sfx;
  if (bgmEl)   bgmEl.value   = s.bgm;
  if (voiceEl) voiceEl.value = s.voice;
  if (muteAllEl) muteAllEl.checked = s.muteAll;
  if (vfxEl)     vfxEl.checked     = s.vfxEnabled;
  if (shakeEl)   shakeEl.checked   = s.screenShake;
  if (fpsEl)     fpsEl.checked     = s.showFps;
  if (timerEl)   timerEl.checked   = s.showTimer;

  AudioManager.applyVolumes();
  if (typeof VFXManager !== 'undefined') VFXManager.enabled = s.vfxEnabled;
  updatePerfOverlayVisibility();
}

function saveSettings() {
  const s = {
    sfx: Number(document.getElementById('vol-sfx').value),
    bgm: Number(document.getElementById('vol-bgm').value),
    voice: Number(document.getElementById('vol-voice').value),
    mousepad: document.getElementById('toggle-mousepad').checked,
    muteAll: document.getElementById('toggle-mute-all').checked,
    vfxEnabled: document.getElementById('toggle-vfx').checked,
    screenShake: document.getElementById('toggle-shake').checked,
    showFps: document.getElementById('toggle-fps').checked,
    showTimer: document.getElementById('toggle-timer').checked,
  };

  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch (e) {}

  // Apply audio settings immediately without restarting BGM.
  AudioManager.applyVolumes();
  if (typeof VFXManager !== 'undefined') VFXManager.enabled = s.vfxEnabled;
  if (typeof FX !== 'undefined') FX.refreshSettings();
  Safe.set('dg_show_core', document.getElementById('toggle-core').checked ? '1' : '0');
  applyCoreSetting();
  updatePerfOverlayVisibility();
}

function applyCoreSetting() {
  document.body.classList.toggle('no-core', Safe.get('dg_show_core', '1') === '0');
}

function initQualitySetting() {
  const sel = document.getElementById('select-quality');
  if (sel) {
    sel.value = Perf.mode;
    sel.addEventListener('change', () => { Perf.setMode(sel.value); if (typeof FX !== 'undefined') FX.resize(); });
  }
  const core = document.getElementById('toggle-core');
  if (core) core.checked = Safe.get('dg_show_core', '1') !== '0';
  applyCoreSetting();
}

// ─── STORY MODE FLOW ────────────────────────────────────────────────────────────
function updateContinueButtonState() {
  const btn = document.getElementById('btn-story-continue');
  if (!btn) return;
  const save = getSaveData();
  if (save) {
    btn.disabled = false;
    btn.classList.remove('menu-btn--disabled');
    btn.textContent = `CONTINUE (Wave ${save.wave + 1})`;
  } else {
    btn.disabled = true;
    btn.classList.add('menu-btn--disabled');
    btn.textContent = 'CONTINUE';
  }
}

function enterGameplay() {
  setUIMode('game');
  showScreenOnly(null);

  vfx('stage_start', {
    characterId: state.player.characterId,
  });

  AudioManager.playVoice(
    state.player.characterId,
    'ingame'
  );
}

function startNewGame() {
  vfx('ui_confirm', {
    action: 'new_game',
  });

  clearSaveData();
  initGame(0);
  enterGameplay();
}

// ─── ENDLESS MODE FLOW ──────────────────────────────────────────────────────────
function refreshScoreLines() {
  const txt = 'BEST ' + Endless.getBest().toLocaleString() + '   ·   LAST ' + Endless.getLast().toLocaleString();
  document.querySelectorAll('.menu-scoreline').forEach(el => { el.textContent = txt; });
}

function startEndless() {
  vfx('ui_confirm', { action: 'endless_game' });
  initGame(0, 'endless');
  enterGameplay();
}

function continueGameFromSave() {
  const save = getSaveData();
  if (!save) return;

  vfx('ui_confirm', {
    action: 'continue_game',
  });

  if (save.characterId && CHARACTER_TEXTURES[save.characterId]) {
    state.player.characterId = save.characterId;
    applyCharacterTexture();
  }
  initGame(save.wave || 0);
  if (save.reimuUpgraded) CHARACTERS.Reimu.upgraded = true;
  if (typeof save.goldenHearts === 'number') {
    state.player.goldenHearts = Math.max(0, Math.min(GOLDEN_HEARTS_MAX, save.goldenHearts));
  }
  enterGameplay();
}

const mousepadEl = document.getElementById('toggle-mousepad');

if (mousepadEl) {
  mousepadEl.addEventListener('change', () => {

    saveSettings();

    if (typeof SETTINGS !== 'undefined') {
      SETTINGS.TRACKPAD_ENABLED = mousepadEl.checked;
      applyLayout();
    }

  });
}

const muteAllEl = document.getElementById('toggle-mute-all');
if (muteAllEl) {
  muteAllEl.addEventListener('change', () => {
    saveSettings();
    AudioManager.setMuted(muteAllEl.checked);
  });
}

const vfxToggleEl = document.getElementById('toggle-vfx');
if (vfxToggleEl) {
  vfxToggleEl.addEventListener('change', () => {
    saveSettings();
    if (typeof VFXManager !== 'undefined') VFXManager.enabled = vfxToggleEl.checked;
  });
}

// Screen shake has no implementation to hook into yet — the setting is
// stored and ready for whenever a shake system exists.
const shakeToggleEl = document.getElementById('toggle-shake');
if (shakeToggleEl) shakeToggleEl.addEventListener('change', saveSettings);

const fpsToggleEl = document.getElementById('toggle-fps');
if (fpsToggleEl) fpsToggleEl.addEventListener('change', () => { saveSettings(); updatePerfOverlayVisibility(); });

const timerToggleEl = document.getElementById('toggle-timer');
if (timerToggleEl) timerToggleEl.addEventListener('change', () => { saveSettings(); updatePerfOverlayVisibility(); });

// ─── PAUSE FLOW (in-game) ───────────────────────────────────────────────────────
function openPause() {
  if (uiMode !== 'game') return;

  vfx('pause', {
    action: 'open',
  });

  pauseOpen = true;
  cancelResumeCountdown();
  pauseGame();
  document.getElementById('screen-pause').classList.add('active');
  setOverlayVisible(true);
  updateShortcutVisibility();
}

function closePauseAndResume() {
  vfx('pause', {
    action: 'resume',
  });

  pauseOpen = false;
  document.getElementById('screen-pause').classList.remove('active');
  setOverlayVisible(false);
  resumeWithCountdown();
  updateShortcutVisibility();
}

function exitToLobbyFromPause() {
  if (typeof Guard !== 'undefined') Guard.closeDialog();
  refreshScoreLines();
  pauseOpen = false;
  document.getElementById('screen-pause').classList.remove('active');
  document.getElementById('screen-settings').classList.remove('active');
  stopGame();
  setUIMode('menu');
  jumpToScreen('lobby');
}

// Called from script.js's endGame() when the player taps "Main Menu" after a
// win or loss.
function returnToLobbyFromGameOver() {
  refreshScoreLines();
  const msg = document.getElementById('endmsg');
  if (msg) msg.remove();
  stopGame();
  setUIMode('menu');
  jumpToScreen('lobby');
}

// ─── WIRE UP ALL BUTTONS ────────────────────────────────────────────────────────
// Browsers only allow a page to close its own tab/window if that tab was
// opened by script (window.open()) — a tab the player navigated to directly
// can't be force-closed for security reasons. This still tries, then shows
// an honest fallback message rather than pretending it always works.
function attemptExit() {
  vfx('ui_confirm', { action: 'exit' });
  window.close();

  setTimeout(() => {
    const hint = document.getElementById('exit-hint');
    if (hint) hint.classList.add('active');
  }, 150);
}

function wireNavButtons() {
  document.getElementById('btn-start').addEventListener('click', () => pushScreen('lobby'));
  document.getElementById('btn-lobby-return').addEventListener('click', () => popScreen());

  const exitBtn = document.getElementById('btn-exit');
  if (exitBtn) exitBtn.addEventListener('click', attemptExit);

  const aboutBtn = document.getElementById('btn-settings-about');
  if (aboutBtn) aboutBtn.addEventListener('click', openAboutCredits);
  const aboutReturnBtn = document.getElementById('btn-about-return');
  if (aboutReturnBtn) aboutReturnBtn.addEventListener('click', closeAboutCredits);

  document.getElementById('btn-modes').addEventListener('click', () => pushScreen('modes'));
  document.getElementById('btn-modes-return').addEventListener('click', () => popScreen());

  document.getElementById('btn-mode-story').addEventListener('click', () => {
    updateContinueButtonState();
    pushScreen('story');
  });
  document.getElementById('btn-mode-endless').addEventListener('click', () => { refreshScoreLines(); pushScreen('endless'); });
  document.getElementById('btn-endless-return').addEventListener('click', () => popScreen());
  document.getElementById('btn-endless-start').addEventListener('click', startEndless);

  document.getElementById('btn-story-return').addEventListener('click', () => popScreen());
  document.getElementById('btn-story-new').addEventListener('click', startNewGame);
  document.getElementById('btn-story-continue').addEventListener('click', continueGameFromSave);

  document.getElementById('btn-characters').addEventListener('click', () => {
    refreshCharacterScreen();
    pushScreen('characters');
  });
  document.getElementById('btn-characters-return').addEventListener('click', () => popScreen());

  document.getElementById('btn-settings-lobby').addEventListener('click', () => {
    settingsOpenedFrom = 'lobby';
    pushScreen('settings');
  });
  document.getElementById('btn-settings-return').addEventListener('click', () => {
    document.getElementById('screen-settings').classList.remove('active');
    if (settingsOpenedFrom === 'pause') {
      document.getElementById('screen-pause').classList.add('active');
      // overlay stays visible throughout — still paused, still on top of the game
    } else {
      popScreen();
    }
  });

  document.getElementById('btn-settings-shortcut').addEventListener('click', () => {
    if (uiMode === 'game') {
      openPause();
    } else {
      settingsOpenedFrom = 'lobby';
      pushScreen('settings');
    }
  });

  document.getElementById('btn-pause-resume').addEventListener('click', closePauseAndResume);
  document.getElementById('btn-pause-settings').addEventListener('click', () => {
    settingsOpenedFrom = 'pause';
    document.getElementById('screen-pause').classList.remove('active');
    document.getElementById('screen-settings').classList.add('active');
  });
  document.getElementById('btn-pause-exit').addEventListener('click', exitToLobbyFromPause);

  // GitHub link is a placeholder for now — prevent the "#" href from jumping the page.
  const githubLink = document.getElementById('github-link');
  if (githubLink) githubLink.addEventListener('click', (e) => e.preventDefault());

  ['sfx', 'bgm', 'voice'].forEach(key => {
    const el = document.getElementById('vol-' + key);
    if (el) el.addEventListener('input', saveSettings);
  });
}

// ─── INIT ────────────────────────────────────────────────────────────────────────
function initMenu() {
  // Restore the previously selected character (defaults to Reimu — see script.js state).
  let savedChar = null;
  try { savedChar = localStorage.getItem(CHAR_SAVE_KEY); } catch (e) { /* ignore */ }
  if (savedChar && CHARACTER_TEXTURES[savedChar]) {
    state.player.characterId = savedChar;
  }
  applyCharacterTexture();

  buildCharacterThumbs();
  refreshCharacterScreen();
  setCharPreview('startupPreviewWrap', state.player.characterId);

  loadSettingsUI();
  initQualitySetting();
  wireNavButtons();
  updateContinueButtonState();
  refreshScoreLines();

  setUIMode('menu');
  showScreenOnly('startup');
}

AudioManager.initBGM();
initMenu();

document.addEventListener('pointerdown', () => {
  AudioManager.ensureContext();

  const audio = document.getElementById('lobby-bgm');

  if (audio) {
    // First user interaction may start/resume BGM, but must respect Mute All.
    audio.volume = AudioManager.getVolume('bgm');
    audio.muted = AudioManager.isMuted();
    audio.play().catch(() => {});
  }
}, { once: true });