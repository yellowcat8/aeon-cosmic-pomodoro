# 🪐 AEON // Cosmic Pomodoro & Tasks

AEON is a premium, glassmorphic space-themed Pomodoro Focus Timer and Task Planner. Built completely with vanilla HTML, CSS, and modern Javascript, it integrates high-fidelity Web Audio API synth focus noise and responsive UI controls to guide you into deep flow states.

![AEON Space Pomodoro Theme](https://images.unsplash.com/photo-1462331940025-496dfbfc7564?auto=format&fit=crop&w=1200&q=80)

## ✨ Core Features

*   **Glassmorphic Space Timer**: Beautiful HUD visualizer showing current progress via stroke-dashoffset SVG rings.
*   **Atmospheric Audio Synthesis**: Utilizes the **Web Audio API** to dynamically synthesize real-time low-frequency cosmic focus noise (space hum) modulated by slow LFOs, and rich carrier-modulation (FM) celestial chime sound effects. No external audio assets required.
*   **Dynamic Theme Selector**: Switch seamlessly between Space Dark (deep velvet & violet), Nebula Pink (vibrant magenta & star dust), and Aurora Cyan (electric teal).
*   **Focus Orbit (Task Manager)**: Create tasks, set estimated pomodoros, designate priority categories (High/Medium/Low), and visually track completed focus units.
*   **Analytics Dashboard**: Keep track of total focused hours, sessions completed, total tasks finished, and daily streak persistence.
*   **Robust Local State Syncing**: All tasks, dashboard statistics, and theme preferences automatically persist in the browser via LocalStorage.

## 🛠️ Technology Stack

*   **Markup**: Semantic HTML5 with ARIA accessibility roles and metadata tags.
*   **Styling**: High-fidelity modern CSS3 leveraging custom properties (variables), backdrop-filters, custom keyframe animations, HSL color palettes, and responsive flex/grid layouts.
*   **Scripting**: Modern Vanilla ES6 Javascript.
*   **Icons**: Lucide Icons.
*   **Audio**: Web Audio API oscillator synthesis.

## 🚀 Running Locally

Simply open the `index.html` file in any modern web browser or run an HTTP server:

```bash
# Using Python
python -m http.server 8000

# Using Node (npx)
npx serve .
```

Then visit `http://localhost:8000` (or the port specified) in your browser.

## 🤝 Author
Created with 💜 by [yellowcat8](https://github.com/yellowcat8).
