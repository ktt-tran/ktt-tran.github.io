# ktt-tran.github.io

Kiet Tran's portfolio (expressive branch: a thermal-camera take, where everything you touch heats up). Plain HTML, CSS and JavaScript modules: no build step, GitHub Pages serves it as-is.

## What's on it
- **Home**: a 3D chip (three.js) that drops in, powers on and comes apart as you scroll; a binaural sound field that uses real interaural time differences; a lab badge on a lanyard you can throw.
- **Experience**: an oscilloscope that changes its trace for each role.
- **Projects**: packages that lift out of their sockets; each opens a datasheet, four with live demos (Dijkstra routing, BM25 search, an audio-key cipher, an obstacle-avoiding OTV).
- **Stack**: a matter.js parts bin. Drag, throw, shake, or tilt your phone.
- **Everywhere**: a terminal (press `~` or Ctrl+K), spatial sound (toggle in the nav, headphones help), and the Konami code.

## Editing
- Words and projects: `js/data.js` (datasheets, terminal answers, search demo, stack list) and the HTML pages. Look for `EDIT` comments.
- Colors and fonts: the tokens at the top of `css/styles.css`.
- Photo: `assets/images/headshot-480.jpg` (badge).

## Run locally
Modules need a server: `python3 -m http.server` in this folder, then open http://localhost:8000.

Third-party: three.js (MIT), matter.js (MIT), Geist (OFL), Courier Prime (OFL). All vendored under `assets/`.
