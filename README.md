# Sound Shield

A 2D HTML5 Canvas arcade game built with HTML, CSS, and JavaScript. Defend the central audio core by rotating your Sound Shield to block incoming noise waves.

## Project Structure

```
sound-/
├── index.html      # Main page, HUD, and canvas container
├── css/
│   └── style.css   # Layout, theme, and overlay styles
├── js/
│   ├── audio.js    # Web Audio API sound effects synthesizer
│   └── main.js     # Game loop, physics, collision, and rendering
└── README.md
```

## Controls

- **Mouse / Touch:** Aim the Sound Shield around the core
- **A / D** or **← / →:** Rotate the Sound Shield
- **P / Esc:** Pause / Resume
- **Space:** Start or Restart game

## Running Locally

Because `js/main.js` uses ES modules (`type="module"`), serve the folder over a local HTTP server (for example `npx serve .` or `python -m http.server 8000`) and open `http://localhost:8000` in your browser.
