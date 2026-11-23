# KRONOS-VII — 3D Desert Mech

[English](./README.md) | [한국어](./README.ko.md)

An interactive **Three.js** 3D diorama of a colossal **64m** alien mech towering in a desert canyon, featuring a continuous 360-degree cinematic drone orbit, autonomous companion mech squadron, dynamic desert sand simulation, and full pilot/limb controls.

---

## Screenshots

### 1. 360° Drone Orbit — Apex (`에이펙스`) · Sunbreak
![360° Drone Orbit - Apex](docs/screenshots/01-drone-orbit-apex.png)

### 2. Cockpit Visor HUD (`조종관`) — Canyon Radar & Telemetry
![Cockpit HUD View](docs/screenshots/02-cockpit-hud.png)

### 3. Low-Angle Scale View (`Scale`) — Sovereign (`소버린`) · Dusk
![Scale View - Sovereign Dusk](docs/screenshots/03-scale-dusk-sovereign.png)

---

## Features

- **64m Scale Procedural Mech & Companion Squadron**
  - Detailed procedural 3D mech with articulated limbs, plasma wings, thrusters, and real-time bloom post-processing (`EffectComposer` + `UnrealBloomPass`).
  - Autonomous companion mech squadron patrolling the surrounding desert canyon.
- **3 Mech Armor & Plasma Styles**
  - **Apex (`에이펙스`)** — Tactical Titanium · Cyan Plasma
  - **Valkyrie / Stealth (`발키리`)** — Obsidian Carbon · Crimson Plasma
  - **Sovereign (`소버린`)** — Pearl Ceramic · Imperial Gold
- **6 Camera Modes**
  - `360° Drone` (`orbit360`) — Continuous circular drone orbit with adjustable speeds (`0.5×`, `1.0×`, `1.8×`, `2.8×`)
  - `Cockpit` (`조종관`) — First-person visor bridge with `KRONOS-VII // APEX LINK` HUD & Canyon Radar
  - `Pilot` (`파일럿`) — Third-person pilot follow camera
  - `Free` (`free`) — Free `OrbitControls` drag exploration
  - `Scale` (`lowScale`) — Low-angle monumental scale perspective
  - `Rear` (`rearSpine`) — Rear spine and thruster perspective
- **3 Desert Atmosphere Presets**
  - `Sunbreak`, `Dusk`, and `Storm` lighting, fog, and procedural sand particle simulation.
- **Interactive Mech & Limb Controls**
  - Real-time walking, turning, sprinting, jumping, crouching, arm raises, punches, and kicks via keyboard or the collapsible bottom control dock.

---

## Controls

| Key | Action |
| --- | --- |
| `W` / `S` or `↑` / `↓` | Walk Forward / Backward |
| `A` / `D` or `←` / `→` | Turn Left / Right |
| `Space` | Jump |
| `Shift` | Sprint / Booster |
| `X` / `Left Ctrl` | Crouch |
| `Q` / `E` | Raise Left / Right Arm |
| `Z` / `C` | Left / Right Punch |
| `1` / `2` | Left / Right Kick |
| `V` | Toggle Cockpit View |
| `P` | Play / Pause 360° Drone Orbit |
| `H` | Hide / Show Control Dock (Zen Mode) |

---

## Tech Stack

- **Framework**: Next.js 15, React 19, TypeScript
- **3D & Post-Processing**: Three.js (`OrbitControls`, `RoomEnvironment`, `EffectComposer`, `UnrealBloomPass`, `OutputPass`)
- **Styling & UI**: Tailwind CSS v4, Lucide React, Motion

---

## Getting Started

### Prerequisites

- Node.js 20+ (or Bun)

### Installation & Run

```bash
# Install dependencies
npm install

# Start the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Other Scripts

```bash
npm run build   # Production build
npm run start   # Start production server
npm run lint    # Run ESLint
```
