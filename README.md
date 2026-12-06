# Luthier Chronograph (G1047)

**Luthier Chronograph (G1047)** is a 2D action-puzzle game set inside a handcrafted acoustic instrument workshop. As an apprentice chronograph technician, you operate soundboard-fret chronograph rigs, coordinate split left/right lap-hands to synchronize staggered relays with a central Master Beat, manage a dual-battery energy gauge during high-speed dashes, and release dissonant musical string barriers blocking the workshop routes.

---

## How to Run

1. Open `LuthierChronograph/index.html` directly in any modern desktop web browser (Chrome, Edge, Firefox, or Safari).
2. No external dependencies, build steps, server setup, or accounts are required.

---

## Controls

### Keyboard
- **`A` / `Left Arrow`** — Move left
- **`D` / `Right Arrow`** — Move right
- **`SHIFT`** — High-speed Horizontal Dash (drains Cell 1 & Cell 2)
- **`W` / `S` or `Up` / `Down`** — Move between Upper & Lower lanes at Resonance Lifts (Level 2)
- **`SHIFT + W / S`** — Harmonic Phase Vault between lanes (Level 2, higher Cell 2 cost)
- **`Q`** — Lock **Left Lap-Hand (Cyan)** on its target beat
- **`E`** — Lock **Right Lap-Hand (Amber)** on its staggered target beat
- **`SPACE`** — Commit Harmonic Sync on the Master Beat (or re-pulse a solved rig's Timed Relay Gate)
- **`ENTER` / `SPACE`** — Begin workshop immediately from the Intro Story Briefing
- **`ESC`** — Pause / Resume, or return from Settings / sub-menus
- **`R`** — Quick Restart current level

### Mouse
- Click any nearby **Chronograph Rig** to focus/sync.
- Click the interactive **`L [Q]`**, **`R [E]`**, or **`Center SYNC`** buttons directly on the open Chronograph Dial or top HUD (`SYNC [SPACE]`).
- Navigate all menus, settings sliders, and level selection cards with mouse clicks.

---

## Core Gameplay Mechanics

1. **Soundboard-Fret Chronograph & Split Lap-Hands**:
   - Each unit displays a central **Master Beat** ring (`1 · 2 · 3 · 4`) and two independently rotating lap-hands (`Left` in Cyan, `Right` in Amber).
   - Each **Staggered Relay** designates a beat for the Left Hand (`Q`), a staggered beat for the Right Hand (`E`), and a final Master Sync beat (`SPACE`).
   - The dial highlights both the outer **GOOD** tolerance arc and a bright inner **PERFECT** sweet spot, while ordered relays display a `WAIT L` cue on the Right pad until the Left Hand locks.
   - Accurate timing earns **PERFECT** or **GOOD** (`EARLY`/`LATE`) feedback, builds timing streaks, and restores workshop resonance stability; early, late, or out-of-order inputs trigger a dissonance penalty.
2. **Dual-Battery Energy System**:
   - **Cell 1 (Kinetic)** and **Cell 2 (Capacitor)** drain independently during horizontal dashes and Level 2 phase vaults.
   - Dashing is blocked when energy is insufficient and highlights the depleted cell(s) on the HUD; stand on golden **Charging Coils** to recover both cells up to `100%`.
3. **Dissonant String Tension & Timed Relay Gates**:
   - Vibrating dissonant strings block workshop benches until their linked chronograph(s) are harmonized.
   - Timed Relay Gates open for a limited window when linked relays synchronize and flash an urgent closing telegraph during the final 2 seconds, encouraging strategic high-speed dashes.

---

## Automated Tests

A zero-dependency Node.js unit and integration test suite validates rhythm timing windows, lap-hand rotation, dual-battery rules, collision resolution, scoring, save sanitization, chronograph synchronization, player physics, and Level 1 & Level 2 entity graphs:

```bash
node tests/runTests.js
```

---

## Levels

- **Level 1 – The First Measure** (`84 BPM`): Guided acoustic tutorial introducing movement, split lap-hands, staggered relays, dual-battery recovery, timed dash gates, and string barriers.
- **Level 2 – The Split-Lane Symphony** (`108 BPM`): Dual-lane workshop featuring upper and lower puzzle benches, faster tempos, tighter timing windows, counter-rotating and double-speed lap-hands, ordered relays, phase vaults, and a 3-relay Grand Symphonic finale.

---

## Project Structure

```
LuthierChronograph/
├── index.html
├── style.css
├── README.md
├── assets/
│   ├── animations/
│   ├── audio/
│   ├── backgrounds/
│   ├── effects/
│   ├── fonts/
│   └── sprites/
│       ├── chronograph/
│       ├── obstacles/
│       ├── player/
│       └── relays/
└── scripts/
    ├── core/
    ├── environment/
    ├── levels/
    ├── mechanics/
    ├── player/
    ├── systems/
    └── ui/
└── tests/
    └── runTests.js
```
