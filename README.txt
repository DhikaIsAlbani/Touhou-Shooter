Touhou Shooter — Voice Integration V1

This package wires the 10 ultimate voice clips from neefix.zip into the supplied game source. It includes the five cut-in MP4s needed by the current index.html paths and the five project source files.

Install/test: unzip to a separate folder and run it from a local web server (not file://). Confirm assets/bgms/ and other existing game assets are copied from your project, because this package is a voice integration patch, not a complete game asset snapshot. Merge these files with your project only after backing up the current versions.

Behavior:
- Long cut-in voice starts when its cut-in MP4 begins playing.
- Short attack voice starts at each character's actual attack-release cue after the cut-in and post-cut-in flash.
- Voice playback uses the existing Voice volume slider and global mute.
- A new ultimate voice stops any previous voice clip to avoid overlap.
- Idle/combat voices are not wired yet, per current scope.

Validation performed: JavaScript syntax checks and referenced voice/video file checks. Browser gameplay testing has not been performed in this environment.
