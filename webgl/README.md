# webgl — brand vectors as 3D web scenes, plus a frame-exact film

Turns the brand's own SVGs into extruded "paper-cut" 3D with Three.js. On screen it reads as the flat
artwork, in the spec colours, but it moves like objects in space. Every scene is a pure function of time,
so the same code drives the live web page and a video rendered frame by frame (no screen recording).

| File | What |
|---|---|
| `src/svgshapes.js` | `loadSVG(url)`, `buildMotif(svg, {depth, override, wall, keepSide})`: SVG → extruded group, 1 unit wide, unlit spec colours, darker side walls |
| `src/scenes.js` | `layeredLoop(layers, opts)`: motifs on near / middle / far layers, seamless loop · `sliceReveal(svg, opts)`: the mark cut into bands at scattered depths that line up into the exact mark as the camera arrives |
| `src/runtime.js` | `mount(canvas, scene)` for the page (pointer parallax, pauses off-screen, honours reduced motion) · `filmHarness(...)` for `film.mjs` |
| `film.mjs` | Headless Chrome renders t = i / fps and pipes PNGs into ffmpeg (H.264, bt709). Also writes the first and last frame as PNG |
| `example/` | Placeholder mark + two ornaments, `index.html` (live) and `film.html` (film page) |

```bash
cd webgl && npm install && npm run build          # -> example/dist/brandgl.js (one IIFE file)
python3 -m http.server -d example 8000            # open http://localhost:8000

node film.mjs --root example --scene reveal --theme dark --size 1920x1080 --out reveal.mp4
node film.mjs --root example --scene loop --size 1920x1080 --out frames.png --at 0 2.5 5
python3 ../scripts/gif_for_upload.py reveal.mp4 reveal.gif --max-mb 8
```

To use it for a real brand: replace `example/assets/*.svg` with the final vectors (exported from the
logo package, never redrawn), set the backgrounds in `main.js`, and lay out the layers.

Checks before calling it done:
- First frame of a loop equals its last + 1 frame (compare the PNGs): every period must divide `dur`.
- The last frame of the reveal lines up into the mark with no seam; zoom in at the band edges.
- Colour-pick the front faces: they must equal the spec hex (unlit material, no tone mapping, sRGB output).
- The live page on a phone, and with "reduce motion" switched on.

Needs Node 22+ (global `fetch` and `WebSocket`), Chrome (`CHROME=/path` if not at the macOS default) and ffmpeg.
