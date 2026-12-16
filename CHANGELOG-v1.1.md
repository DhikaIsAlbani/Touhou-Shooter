# v1.1 — Effects, Game Feel, Endless Mode, Engine & Safety

## New files
- `fx.js` — canvas particle engine, screen shake, hit-stop, slow-mo, banners, ultimate scenes
- `endless.js` — Endless Mode (wave generator, scoring, speed ramp, best/last record)
- `safety.js` — error guard, run-scoped timers, watchdogs, quality manager, auto-pause
- `preloader.js` + `preload-manifest.js` — download screen (regenerate manifest: `python3 tools/build-manifest.py`)

## Effects & feel
- Real hit sparks, enemy/boss death bursts, player-hit ring + red vignette, barrier shatter, revive pillar, pickups, graze sparks
- Ultimates: letterbox bars, speed lines, spell-card name banner, per-character detonation/slash/beam/lock-on impacts, bullet-field wipe
- Screen shake (respects the Screen Shake setting and OS reduced-motion), hit-stop, boss-kill slow-mo, low-HP heartbeat, WAVE / WARNING / CLEAR banners, 2-1 resume countdown, mobile vibration on hit

## Endless Mode
- Enemies only (no bosses), waves generated forever; speed ramps continuously with score (bullets, fire rate, background, music)
- Score: kills (x streak multiplier), graze, wave bonus. Best + Last score shown in menu and on the result card
- Never touches the Story save slot

## Technical
- Fixed 60 Hz simulation step: identical speed on 60/120/144 Hz screens; lag-spike clamp and step cap
- Hitbox: small circular core (visible dot, toggle in Settings) vs circular bullets, swept test (no tunnelling); sprites are now centred on their hitboxes
- Hit i-frames + bullet mercy-clear; graze system
- Performance: transform-based bullets, in-place bullet loops, cached HUD writes, audio settings cached (was JSON-parsing localStorage on every sound), SFX decoded into buffers, BGM no longer re-triggered every frame, adaptive quality (Auto/High/Medium/Low)

## Bugs fixed
- "Play Again" crashed (undefined `DEBUG_START_WAVE`)
- Several bullets in one frame could trigger multiple game-overs
- Pattern `setTimeout`s kept firing after pause / death / exit and leaked bullets into the next run
- Resuming from pause made every enemy fire instantly
- An exception in one frame froze the game forever; stuck ultimates could lock the game paused
- Wave could be cleared twice (skipping a wave); old wave-transition timer could spawn into a new run

## Safety
- Global error capture → toast, auto-sanitise (NaN positions), recovery dialog (Keep playing / Restart wave / Exit / Copy report)
- Watchdogs: dead game loop is restarted; ultimate stuck >30 s is force-ended
- Auto-pause on tab switch; Esc / P toggles pause
- Boot screen: byte-weighted progress, retry, "continue anyway" on slow links, device benchmark picks starting quality
