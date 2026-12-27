# Timberline Plow

A cozy 3D isometric snow-plowing game built with React, TypeScript, and Three.js. Drive a vintage alpine utility plow through golden-hour village roads, chain combo multipliers, uncover buried gifts, and upgrade your truck in the workshop.

## Features

- **Deformable 3D Snowfield**: Real-time heightfield snow clearing with a curling snow wave inside the concave plow blade, snow spray bursts, and recessed cobblestone roads.
- **3 Alpine Routes**:
  - **Pinebrook Lane** — Village lane & bakery square
  - **Frostmarket Square** — Alpine market plaza & crossroads
  - **Summit Chalet Loop** — Deep powder drifts & lodge courtyard
- **Workshop Upgrades** (auto-saved via `localStorage`):
  - **Blade Width** — Wider steel plow blade (up to Lv 5, unlocks side wings)
  - **Engine Torque** — Higher top speed & stronger push through deep snow
  - **Turbo Auger** — Stronger boost surge & faster recharge
  - **Combo Hold** — Longer combo timer & higher multipliers (up to **12x**)
  - **Warmth Value** — Bonus coins per drift cleared & treat found
  - **Tire Chains** — Sharper steering grip & tighter cornering
- **Procedural Audio & Visuals**: Synthesized Web Audio sound effects (engine hum, snow scrape, boost burst, chimes), chimney & exhaust smoke, twinkling ice crystals, and warm golden-hour lighting.
- **Title Screen Toggle**: Switch between **Key Art** and the live orbiting **3D Village** view.

## Controls

| Key | Action |
| --- | --- |
| `W A S D` / Arrow Keys | Drive |
| `Space` / `Shift` | Turbo Boost |
| `U` | Open / Close Upgrades |
| `R` | Reset Truck Position |
| `P` / `Esc` | Pause / Resume |
| `M` | Mute / Unmute Audio |
| Mouse Wheel | Zoom In / Out |

## Tech Stack

- React 19 & TypeScript
- Vite 8
- Three.js (WebGL)
- Tailwind CSS v4
- Web Audio API (procedural synth SFX)

## Getting Started

```bash
# Install dependencies
npm install

# Run local development server (http://localhost:3000)
npm run dev

# Build for production
npm run build

# Type-check
npm run lint


src/
├── assets/images/   # Key art & route showcase renders
├── components/      # TitleOverlay, HudOverlay, UpgradePanel
├── game/            # Three.js engine, models, snowfield, audio, textures, config
├── App.tsx          # Game shell & modals
└── main.tsx         # Entry point

\\
