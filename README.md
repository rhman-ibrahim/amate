# Amate — Sight-Reading Studio

A fast, distraction-free web application for practicing musical sight-reading, built with React, Tailwind CSS, and the Web Audio API. Designed with string players and violinists in mind, **Amate** defaults to Treble Clef, Solfège naming (`Do Ré Mi Fa Sol La Si`), and the violin range (`Sol 3` – `La 5`).

---

## Features

- **Crisp SVG Staff Engraving:** Dynamic treble, bass, alto, tenor, and grand staff rendering with automatic ledger lines and stem direction.
- **Three Practice Modes:**
  - **Untimed Practice:** Read and identify notes at your own pace.
  - **Timed Sprint (60s):** Manual Start, Pause, and Reset controls with a blurred staff overlay when paused so you can't read ahead.
  - **Weak-Note Focus:** Automatically weights and prioritizes the pitches you miss most often.
- **Flexible Note Input:**
  - On-screen note buttons (Solfège `Do–Si` or English `C–B`, with optional sharps & flats).
  - Physical keyboard shortcuts (`A–G` keys, `Shift` for sharps, `Space` to replay the reference pitch).
- **Built-in Metronome Modal:** Web Audio lookahead metronome with adjustable BPM (`30–240`), `2/4`, `3/4`, `4/4`, and `6/8` time signatures, optional downbeat accent, and visual beat indicators.
- **Live Telemetry & Mastery Breakdown:** Tracks accuracy, current/best streak, notes per minute (NPM), and per-note accuracy bars.
- **Persistent Dark & Light Themes:** Toggleable theme in the navigation bar saved via `localStorage`.
- **Zero-Asset Web Audio Synthesis:** Generates reference pitches and metronome clicks natively in the browser with no external audio files required.

---

## Tech Stack

- **React** (Hooks & modular component architecture)
- **Vite** (Development server & bundler)
- **Tailwind CSS** (Responsive UI & class-based dark mode)
- **Lucide React** (Icons)
- **Web Audio API** (Reference pitch synthesis & lookahead metronome)

---

## Getting Started

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Start the development server:**
   ```bash
   npm run dev
   ```

3. **Build for production:**
   ```bash
   npm run build
   ```

---

## Project Structure

```text
src/
├── App.jsx             # Core state, pitch engine, keyboard shortcuts & Web Audio
├── NavBar.jsx          # Mode switcher, sprint timer controls, theme & modal triggers
├── StaffDisplay.jsx    # Vector SVG musical staff, clefs, ledger lines & overlays
├── InputControls.jsx   # Solfège / English note input buttons
├── StatsDashboard.jsx  # Accuracy, streak, NPM & per-note mastery breakdown
├── SettingsModal.jsx   # Clef, difficulty, custom range, naming & accidental settings
├── MetronomeModal.jsx  # Lookahead Web Audio metronome modal
├── config.js           # Clef metadata, note library & constants
└── helper.js           # Solfège / English note label formatting
```