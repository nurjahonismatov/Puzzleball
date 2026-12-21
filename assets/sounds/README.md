# Audio Assets

Ball Sort synthesizes all sound effects and gentle ambient background music in real time using the browser's built-in **Web Audio API** (`js/sound-manager.js`).

Benefits:
- Zero external audio downloads (instant load and 100% offline PWA playback)
- Crisp glass marimba tones, multi-ball pitch escalation, harmonic tube completion chimes, and victory arpeggios
- Independent Sound Effects and Music toggles with clean graceful fallback when audio is disabled or restricted by the browser

If you ever wish to replace synthesized FX with custom MP3/OGG recordings, place them in this directory and wire them into `js/sound-manager.js`.
