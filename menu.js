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
  }
};

const AudioManager = {
  bgmTrack: null,
  bgmAudio: null,
  ctx: null,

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

  getVolume(type = 'sfx') {
    let value = 70;

    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        const settings = JSON.parse(raw);
        if (typeof settings[type] === 'number') {
          value = settings[type];
        }
      }
    } catch (e) {}

    return Math.max(0, Math.min(100, value)) / 100;
  },

  isMuted() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      const s = raw ? JSON.parse(raw) : null;
      return !!(s && s.muteAll);
    } catch (e) { return false; }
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
    if (this.bgmAudio) {
      this.bgmAudio.volume = this.getVolume('bgm');
      this.bgmAudio.muted = this.isMuted();
    }
  },

  setMuted(muted) {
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
    const ctx = this.ensureContext();
    if (!ctx) return;

    switch (name) {

      // ───────────── UI ─────────────

      case 'ui_click':
        this.tone(420, 0.045, 'square', 0.045);
        break;

      case 'ui_confirm':
        this.tone(520, 0.055, 'square', 0.05);
        setTimeout(() => this.tone(760, 0.07, 'square', 0.045), 45);
        break;

      case 'ui_back':
        this.tone(520, 0.06, 'square', 0.04, 300);
        break;

      case 'pause':
        this.tone(500, 0.08, 'triangle', 0.045);
        break;


      // ───────────── PLAYER ─────────────

      case 'player_shoot':
        this.tone(720, 0.045, 'square', 0.035, 980);
        break;

      case 'player_hit':
        this.tone(150, 0.10, 'sawtooth', 0.07, 90);
        break;

      case 'player_death':
        this.tone(420, 0.18, 'triangle', 0.06, 180);
        setTimeout(() => {
          this.tone(180, 0.28, 'triangle', 0.055, 70);
        }, 100);
        break;

      case 'player_revive':
        this.tone(330, 0.08, 'triangle', 0.045, 500);
        setTimeout(() => this.tone(500, 0.08, 'triangle', 0.045, 750), 70);
        setTimeout(() => this.tone(750, 0.12, 'triangle', 0.04), 140);
        break;


      // ───────────── ENEMY ─────────────

      case 'enemy_shoot':
        this.tone(250, 0.055, 'square', 0.025, 180);
        break;

      case 'enemy_hit':
        this.tone(260, 0.035, 'square', 0.035, 190);
        break;

      case 'enemy_death':
        this.tone(360, 0.07, 'square', 0.045, 170);
        setTimeout(() => this.tone(170, 0.08, 'square', 0.035, 90), 45);
        break;


      // ───────────── ITEMS ─────────────

      case 'pickup':
        this.tone(550, 0.055, 'square', 0.04);
        setTimeout(() => this.tone(760, 0.075, 'square', 0.04), 50);
        break;

      case 'golden_heart':
        this.tone(620, 0.07, 'triangle', 0.045);
        setTimeout(() => this.tone(820, 0.08, 'triangle', 0.045), 65);
        setTimeout(() => this.tone(1040, 0.11, 'triangle', 0.04), 135);
        break;

      case 'barrier_break':
        this.tone(850, 0.08, 'sawtooth', 0.045, 280);
        setTimeout(() => this.tone(280, 0.12, 'square', 0.035, 100), 55);
        break;


      // ───────────── BOMB ─────────────

      case 'bomb':
        this.tone(100, 0.35, 'sawtooth', 0.09, 40);
        setTimeout(() => {
          this.tone(900, 0.16, 'square', 0.07, 160);
        }, 80);
        break;


      // ───────────── BOSS ─────────────

      case 'boss_warning':
        this.tone(180, 0.16, 'sawtooth', 0.055, 90);
        setTimeout(() => this.tone(120, 0.22, 'sawtooth', 0.06, 60), 140);
        break;

      case 'boss_phase':
        this.tone(300, 0.08, 'square', 0.045, 500);
        setTimeout(() => this.tone(500, 0.08, 'square', 0.045, 800), 70);
        setTimeout(() => this.tone(800, 0.16, 'square', 0.05), 140);
        break;

      case 'boss_hit':
        this.tone(110, 0.09, 'sawtooth', 0.06, 75);
        break;

      case 'boss_death':
        this.tone(500, 0.12, 'sawtooth', 0.06, 250);
        setTimeout(() => this.tone(300, 0.15, 'sawtooth', 0.055, 120), 100);
        setTimeout(() => this.tone(120, 0.30, 'triangle', 0.06, 50), 220);
        break;


      // ───────────── STAGE ─────────────

      case 'wave_clear':
        this.tone(500, 0.07, 'square', 0.04);
        setTimeout(() => this.tone(700, 0.08, 'square', 0.04), 70);
        break;

      case 'victory':
        this.tone(520, 0.10, 'triangle', 0.045);
        setTimeout(() => this.tone(660, 0.10, 'triangle', 0.045), 100);
        setTimeout(() => this.tone(780, 0.16, 'triangle', 0.05), 200);
        break;


      // ───────────── COMPATIBILITY ─────────────

      // Old names already used by the current game.
      case 'shoot':
        this.playSFX('player_shoot');
        break;

      case 'hit':
        this.playSFX('enemy_hit');
        break;

      case 'death':
        this.playSFX('enemy_death');
        break;

      case 'drop':
        this.playSFX('pickup');
        break;

      case 'goldenHeart':
        this.playSFX('golden_heart');
        break;

      case 'barrier':
        this.playSFX('barrier_break');
        break;

      case 'revive':
        this.playSFX('player_revive');
        break;

      default:
        // Unknown sound = harmless tiny click.
        this.tone(300, 0.025, 'square', 0.02);
        break;
    }
  },

  playVoice(characterId, context) {
    // Voice remains a placeholder until actual voice assets exist.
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
  updatePerfOverlayVisibility();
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
  resumeGame();
  updateShortcutVisibility();
}

function exitToLobbyFromPause() {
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
  document.getElementById('btn-mode-endless').addEventListener('click', () => pushScreen('endless'));
  document.getElementById('btn-endless-return').addEventListener('click', () => popScreen());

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
  wireNavButtons();
  updateContinueButtonState();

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