# Dhika's Touhou Shooter

**Current development revision — v1.1**

A Touhou-inspired 2D bullet hell / danmaku game and modular gameplay framework built with HTML, CSS, and Vanilla JavaScript.

> This project is both a playable browser game and an ongoing exploration of game-system architecture, reusable gameplay logic, and direct experimentation.

---

## Overview

The project began as a small programming experiment and has grown into a structured bullet hell framework with a playable campaign, multiple characters, custom enemy encounters, character-specific bomb ultimates, persistent Story Mode saves, responsive input handling, menus, settings, audio, visual-effect hooks, and a growing asset pipeline.

The architecture is separated into:

- `index.html` — game shell, menu screens, HUD, gameplay overlays, and asset references.
- `layout.js` — responsive scaling, viewport adaptation, and trackpad layout.
- `script.js` — gameplay engine, characters, enemies, bullets, waves, items, bosses, bombs, save data, and game loop.
- `menu.js` — startup/lobby flow, Story Mode, character selection, settings, pause flow, audio manager, and credits.
- `endless.js` — generated Endless Mode waves, scoring, difficulty ramp, and records.
- `fx.js` — gameplay particles, impact effects, screen shake, hit-stop, slow motion, and banners.
- `safety.js` — runtime error recovery, run-scoped timers, watchdogs, auto-pause, and quality management.
- `preloader.js` and `preload-manifest.js` — asset loading screen and weighted loading progress.
- `sfx-manifest.json` and `voice-manifest.json` — sound-effect and voice asset maps.
- `style.css` — gameplay presentation, responsive UI, menu styling, bomb effects, HUD, and visual-effect animation.

> **Build reusable systems first, then expand the content around them.**

---

## Current Gameplay

### Story Campaign

The current campaign contains **26 structured wave entries**, progressing from tutorial-level encounters through increasingly dense danmaku patterns.

The progression includes:

- Regular enemy waves
- Escalating HP and firing frequency
- Multiple enemy combinations
- Five Youkai mini-boss encounters
- A final Yuyuko encounter
- Automatic progression after wave clears
- Persistent progress saving between waves
- Story Mode `New Game` and `Continue`

The campaign is currently the main playable mode.

### Endless Mode

Endless Mode is playable and generates enemy waves continuously. Its difficulty ramps with the run, and its score combines enemy defeats, graze, and wave bonuses. The mode records best and most recent scores separately and does not use or overwrite Story Mode progress. Endless runs currently do not include bosses.

---

## Playable Characters

Five characters currently have independent gameplay implementations:

| Character | Current Shot Identity |
|---|---|
| **Reimu Hakurei** | Fast talisman/needle shot with an unlockable Yin-Yang orb upgrade |
| **Marisa Kirisame** | Three-orb spread with angled side shots and rotating color variation |
| **Yukari Yakumo** | Large tracking cubes that continuously steer toward enemies |
| **Youmu Konpaku** | Short-lived sword-slash projectiles with randomized placement |
| **Reisen Udongein Inaba** | Persistent long-range laser weapon |

Character selection is available from the main menu and the selected character is persisted locally.

### Reimu Upgrade

Reimu can unlock an additional Yin-Yang orb shot through enemy defeat rewards. The HUD distinguishes `[Base]` and `[Yin-Yang]`, and the upgrade state is stored by the Story Mode save system.

---

## Bomb / Ultimate System

Each of the five playable characters has a dedicated bomb sequence. The player begins a run with **3 bombs**, with a cooldown after use.

- **Reimu — Fantasy Seal:** freeze, cut-in, lead talisman, continuous talisman formation, charge, simultaneous detonation, area damage, cleanup.
- **Marisa — Master Spark:** cut-in, charge spark, large dedicated beam, sustained damage band, fade-out.
- **Yukari — Eye Manifestation:** one-time enemy snapshot, rear/open eye, stare, front/closed eye, opening attack, one controlled hit per captured enemy.
- **Youmu — Swordmaster:** cinematic cut-in, rapid varied slash barrage, first damage event, dominant finishing slash, flash, final damage event.
- **Reisen — Execution:** lock-on reticles, animated target locks, execution bullets, rapid launches, guaranteed defeat of captured normal mobs, controlled boss damage.

Bomb effects are deliberately separated from normal projectile movement where appropriate, allowing the main game loop to remain paused while cinematic sequences play.

---

## Enemy System

Enemies are data-driven through `ENEMY_VARIANTS`.

### Regular Enemies

- **10 Fairy variants:** Ice, Fire, Green, Human, Ash, Shadow, Crystal, Toxic, Celestial, Mechanical.
- **10 Spirit variants:** Haunted, Skull, Fire, Lightning, Shadow, Crystal, Plague, Cosmic, and Clockwork-themed variants.

### Youkai Mini-Bosses

1. **Kasa Obake**
2. **Chōchin Obake**
3. **Karasu Tengu**
4. **Nue Houjuu**
5. **Kogasa Tatara**

### Final Boss

**Yuyuko Saigyouji** has a dedicated boss layer, HP bar, warning/entry events, phase display support, and specialized projectile behavior.

---

## Bullet Pattern System

Core enemy patterns currently include:

- Straight
- Spread
- Wave
- Burst
- Auto-tracking
- Ring
- Zigzag
- Spiral

Dedicated encounter patterns include:

- `kasaRound`
- `choRapid`
- `tenguCorridor`
- `nueDistraction`
- `kogasaChain`
- `yuyukoSakura`

Patterns are assigned through enemy data rather than requiring every encounter to be manually hardcoded.

---

## Projectile Architecture

Player and enemy projectiles are created through reusable factory systems:

- `makePlayerBullet()`
- `makeEnemyBullet()`
- `makeLaser()`

Projectile definitions support texture, size, render scale, rotation, damage, velocity, tracking, wave movement, lifetime, trails, and laser dimensions.

The framework also supports persistent lasers; Reisen currently uses a dedicated long-range laser weapon.

---

## Trail System

`TRAIL_DEFS` provides configurable projectile trails with particle count, spacing, color gradients, fading, size, and per-projectile trail keys.

Current implementations include Reimu's needle and Yin-Yang orb trails.

## Effects, Simulation, and Runtime Safety

The v1.1 effects system adds hit sparks, enemy and boss defeat bursts, pickup effects, graze sparks, barrier breaks, revive effects, bomb impacts, and on-screen wave and boss-warning banners. Screen shake follows the in-game setting and reduced-motion preference. Hit-stop and short slow-motion effects add impact to combat events.

Gameplay uses a fixed 60 Hz simulation step with a frame-lag clamp. Circular hitboxes use swept collision checks to reduce missed collisions at high speeds. Player hit invulnerability, bullet clearing after a hit, and graze detection are part of the combat loop.

The runtime safety layer catches errors and offers recovery options, scopes timers to the active run, pauses when the page is hidden, and watches for stalled loops or bomb sequences. The preloader reports asset-loading progress and includes retry and continue options. Adaptive quality settings help reduce effects on slower devices.

## Audio

The game includes mapped sound effects and character ultimate voice cues. `sfx-manifest.json` and `voice-manifest.json` map the audio assets, and the audio manager follows the in-game volume and mute settings. The voice package includes ultimate cut-in and attack cues; idle and combat voice playback is not wired yet.

---

## Items and Rewards

Enemy defeats can generate randomized drops:

- **Barrier** — defensive protection
- **Speed Up** — temporary movement-speed increase
- **Size Up** — temporary shot-size increase
- **Golden Heart** — revival charge

The player starts with **3 barriers** and Golden Hearts are capped at **3 charges**. A Golden Heart revives the player at full HP instead of immediately ending the run.

---

## HUD and Performance

The gameplay HUD displays:

- Selected character
- HP
- Reimu upgrade state
- Golden Hearts
- Barrier count
- Temporary effect timers
- Current wave
- Bomb count/cooldown

Bosses receive a dedicated name, HP bar, and phase indicator.

An optional performance overlay provides:

- FPS
- Run timer

Both can be independently enabled or disabled from Settings, and the timer naturally stops while paused.

---

## Visual Effects Architecture

A centralized `VFXManager` provides named events for combat, enemies, bosses, items, bombs, stages, game state, UI, and pause actions.

This event layer is intentionally decoupled from the actual visual implementation so effects can be expanded without rewriting gameplay systems.

---

## Background and Presentation

The logical gameplay frame is **600 × 400 pixels**.

Current presentation includes:

- Animated Hakugyokurou background video
- Random drifting cloud layers
- Pixel-art character rendering
- Pixel-art enemy rendering
- Character-specific bullet textures
- Boss and bomb overlays
- CSS-driven combat effects

---

## Responsive Layout and Input

`layout.js` separates logical gameplay coordinates from rendered screen size.

Supported systems include:

- Automatic viewport scaling
- Desktop and mobile layouts
- Touch input
- Responsive trackpad sizing
- Optional trackpad-inside mode
- Trackpad enable/disable
- Orientation changes
- Logical coordinate normalization
- Responsive HUD and boss-bar positioning

### Desktop

Default movement uses the trackpad/mousepad. When Mousepad is disabled, movement can use:

- `Arrow Keys`
- `WASD`

Bomb:

- `Space`
- `X`

Pause/Settings use the persistent in-game shortcut.

### Mobile

- Touch movement through the trackpad area
- On-screen Bomb button
- On-screen Settings/Pause shortcut

---

## Menu and UI System

The menu is a full-screen overlay independent from the gameplay frame.

Current screens:

- Startup
- Main Menu / Lobby
- Mode Select
- Story Mode
- Endless Mode placeholder
- Character Selection
- Settings
- About & Credits
- Pause

The pause system can resume, open Settings, or exit to the Lobby.

---

## Save System

Story progress uses browser `localStorage`.

Saved data includes:

- Current wave
- Selected character
- Reimu upgrade state
- Golden Heart count
- Save timestamp

The Continue button detects whether a valid save exists and shows the corresponding wave. Completed or failed runs clear the Story save. Character selection and settings are also stored locally.

---

## Audio System

The current audio manager provides functional BGM routing and Web Audio API-generated SFX.

### Background Music

- Menu BGM
- Gameplay BGM

### Sound Effects

The SFX layer covers UI actions, player shooting/hits/death/revive, enemy hits/death, pickups, Golden Hearts, barriers, bombs, boss events, wave clear, and victory.

### Voice

Character voice routing exists architecturally, but actual voice playback remains a placeholder until voice assets are supplied.

---

## Settings

### Audio

- SFX volume
- BGM volume
- Voice volume
- Mute All

### Display

- Screen shake
- VFX
- FPS overlay
- Run timer

### Controls

- Mousepad / trackpad enable or disable

Settings persist locally in the browser.

---

## About & Credits

The game includes an About & Credits screen with a Touhou fan-project disclaimer, creator/direction credit, AI-assisted development credit, contributor acknowledgement, and license information.

**License note:** the repository's existing `LICENSE` file is MIT, while the incoming game UI currently displays Apache License 2.0 text. Those declarations should be aligned later if the Apache wording is intentional.

---

## Project Structure

```text
index.html
layout.js
script.js
menu.js
endless.js
fx.js
safety.js
preloader.js
preload-manifest.js
sfx-manifest.json
voice-manifest.json
style.css
assets/
├── background/
├── bosses/
├── bullets/
├── characters/
├── enemies/
│   ├── fairies/
│   ├── spirits/
│   └── youkai/
├── bgms/
├── sfx/
├── voices/
└── vfx/
licenses/
tools/
```

The codebase keeps layout, gameplay, menu/audio, presentation, and DOM structure in their respective files instead of combining everything into one script.

---

## Development Direction

The project has moved beyond basic shooting experiments toward:

- Deliberate enemy encounter design
- Character-specific combat identities
- Cinematic bomb sequences
- Modular visual effects
- UI/state separation
- Responsive browser gameplay
- Persistent progression
- More complete audio integration

The framework is intended to allow additional characters, attacks, enemies, stages, effects, and modes without replacing the underlying architecture.

---

## Roadmap

Planned or unfinished areas include:

- Additional stages/campaign content
- Difficulty selection
- Replay system
- Achievement system
- Additional music/audio assets
- More playable characters
- More enemy and boss encounters
- Further visual-effect polish

---

## Development Philosophy

This project is built by directly experimenting with:

- JavaScript
- DOM-based rendering
- CSS animation
- Browser APIs
- Data-driven gameplay structures
- Incremental system design

The goal is not only to make a game, but to understand how individual game systems can be constructed, separated, reused, and expanded.

> **Using available tools.  
> Building with available understanding.  
> Learning through creation itself.**

---

## License

The repository currently includes the **MIT License** for the original project code. See `LICENSE` for the authoritative terms.

Touhou Project and its original characters belong to their respective rights holders. This project is an unofficial, non-commercial fan project and does not claim ownership of Touhou Project.

---

**Made with ❤️ by Dhika**
