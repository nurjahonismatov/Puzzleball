# Ball Sort — Premium 2D Color-Sorting Puzzle Game

A polished, responsive, offline-ready 2D **Ball Sort** puzzle game built with **pure HTML5, CSS3, and Vanilla ES6+ JavaScript** — zero frontend frameworks.

## Features

- **Core Gameplay**: Sort vibrant glossy balls into glass tubes so each tube holds only one color. Standard levels always start with two empty buffer tubes.
- **100 Progressive Levels**:
  - Levels 1–10: Very Easy
  - Levels 11–25: Easy
  - Levels 26–50: Medium
  - Levels 51–75: Hard
  - Levels 76–100: Expert
- **Game Modes**: Classic (100 levels with star ratings), Endless Mode (continuously generated puzzles), and Daily Challenge (unique daily seeded puzzle with streak calendar).
- **Guaranteed Solvable Generator & Real Hint Solver**: Reverse-walk puzzle generation from solved states paired with an A* solver for solvability checks and smart next-move hints.
- **Controls**: Tap/click selection, optional smooth drag-and-drop, and full keyboard navigation (`U` Undo, `R` Restart, `H` Hint, `Esc` Pause/Back, `1–9` Tube selection, Arrow keys).
- **Audio & Haptics**: Procedural Web Audio API sound effects, independent ambient background music toggle, and vibration feedback on supported mobile devices.
- **Themes & Accessibility**: 5 themes (Midnight dark default, Daylight light, Aurora, Twilight, and High Contrast), color-blind geometric symbols, reduced-motion support, visible focus rings, and ARIA labels.
- **Save System**: Corruption-safe LocalStorage persistence for levels, stars, Continue snapshot, statistics, achievements, daily streak, and settings.
- **PWA Support**: Web App Manifest, Service Worker with offline caching, maskable + iOS PNG icons, in-app install prompt, and offline connectivity notice.

## Project Structure

```
/
├── index.html
├── manifest.json
├── sw.js
├── README.md
├── css/
│   ├── themes.css
│   ├── style.css
│   ├── components.css
│   ├── animations.css
│   └── responsive.css
├── js/
│   ├── main.js
│   ├── game.js
│   ├── game-engine.js
│   ├── level-manager.js
│   ├── puzzle-generator.js
│   ├── move-validator.js
│   ├── tube.js
│   ├── ball.js
│   ├── animations.js
│   ├── sound-manager.js
│   ├── storage.js
│   ├── settings.js
│   ├── achievements.js
│   ├── daily-challenge.js
│   ├── ui.js
│   └── pwa.js
└── assets/
    ├── icons/
    └── sounds/
```

## Running Locally

### Option 1: Static HTTP Server
Because the app uses native ES6 modules (`type="module"`), serve it over HTTP rather than opening `index.html` via `file://`:

```bash
# Python 3
python3 -m http.server 3000

# or Node.js
npx serve -l 3000 .
```

Then open `http://localhost:3000`.

### Option 2: Vite Dev / Production Build

```bash
npm install
npm run dev
# Build for production:
npm run build
```

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `U` | Undo last move |
| `R` | Restart current level |
| `H` | Show hint |
| `Esc` | Pause / close modal / go back |
| `1`–`9` | Select or move to tube 1–9 |
| `←` / `→` | Move focus between tubes |
