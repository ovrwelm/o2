# o2

**What it is:** a phone breathing app (box, 4-7-8, Wim Hof and more). You follow a picture, or just the sounds with your eyes closed. Live at https://ovrwelm.github.io/o2/

**Where things live** (plain HTML, CSS and JavaScript, nothing to build)
- `techniques.js`: the thirteen techniques in six categories, and the Wim Hof levels
- `looks.js`: the two styles, Grid and Signal
- `sounds.js`: the two sounds, Chord and Tide
- `app.js`: menu, session clock, audio player, vocal guide
- `voice/`: the recorded vocal guide lines
- `icon-*.png`, `manifest.json`: the home-screen app

**How to pick up:** run `python -m http.server 8124` in this folder and open http://localhost:8124 at phone size. To publish, commit and push to `main`; GitHub Pages updates in a minute or two.

**Rules**
- The Grid style and its square opening boxes are locked in. Do not redesign them unless asked. Signal keeps the round opening capsule.
- Grid is all lowercase. The first screen is six words with no numbers; timings show once a word is open.
- Every sound has two layers: a signal on each second, and a calm tone that swells on the inhale and fades on the exhale. No whooshes, no fast ticking.
- The vocal guide is called "Vocal guide" and is off the first time the app opens.
- Motion glides with a soft spring and no bounce. No emojis, glow or blur.
- All six words must fit on an iPhone with its top and bottom bars. Look at 390x845 and 375x667 before calling a change done.
- Wim Hof, Bellows breath and Hold ladder always show the safety line.

**Next up:** check sounds, vocal guide and the home-screen app on a real iPhone.
