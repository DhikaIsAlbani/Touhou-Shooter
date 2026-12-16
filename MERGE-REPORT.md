# Touhou Shooter — SFX V2 + Voice Integration Merge

## Merge policy
- Started from the uploaded `Touhou Shooter.zip` project as the authoritative base.
- Preserved its `index.html`, `layout.js`, `style.css`, existing `script.js` gameplay systems, `menu.js` navigation/settings, existing BGM files, cutscene MP4s, and voice WAVs.
- Integrated only the SFX V2 asset mapping and playback method into the existing audio manager.
- Connected the existing VFX event stream to SFX playback.
- Copied only new SFX files. Identical files with existing names were reused rather than copied or replaced.
- Kept the existing ultimate voice events and voice assets unchanged.
- Preserved SFX expansion license notes under `licenses/sfx-expansion-v2/`.

## Asset merge results
- New SFX assets copied: 121
- Identical existing SFX assets reused: 3
- Different-name conflicts left unresolved: 0
- Existing BGM files replaced: 0
- Existing voice files replaced: 0
- Existing non-audio project files replaced wholesale: 0

## Important testing note
The JavaScript source was syntax-checked after the merge, and all SFX paths referenced by the integrated audio map were checked against files in this package. Browser runtime, perceived loudness, and gameplay synchronization still require in-game testing.

## Install
Use this merged project as a full project ZIP, or compare the changed `script.js`, `menu.js`, `sfx-manifest.json`, `assets/sfx/`, and `licenses/sfx-expansion-v2/` with your current working copy before deployment. Keep your existing BGM directory intact.
