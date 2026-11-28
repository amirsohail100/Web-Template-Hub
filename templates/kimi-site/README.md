# Kimi Antonelli — GRIDO1 Racing Systems (one-page site)

## Run it
Modules and the WebGL assets need an HTTP server (opening index.html from disk
blocks ES modules in most browsers):

    cd kimi-site
    python3 -m http.server 8000
    # open http://localhost:8000

Needs internet access: three.js, Lenis and the Oswald / Space Grotesk fonts come
from CDNs, and all images and 3D assets come from https://storage.getlayers.ai.

## Files
- index.html        markup for all five blocks, the veil and the menu sheet
- css/site.css      design tokens, root font-size bands, layout, CTA shapes
- js/ticker.js      one shared rAF loop (subscribers with framerate gating)
- js/motion.js      damped spring solver, named configs, word/letter reveals,
                    rise/fade, in-view triggers, scroll scrub (progressOf/watch), tweens
- js/main.js        boot: Lenis, sticky-stack recede, menu, loading veil and handover
- js/hero-scene.js  three.js scene: depth-parallax portrait, Draco helmet,
                    cursor reveal mask, burn-in, wireframe wave, contour backdrop
- js/season.js      chequered seam, circuit lap canvas (with braking pace),
                    halftone + chequer reticle, standings plate, globe, grid/ping
- js/circuit.js     circuit path and markers (see "Stand-in data" below)
- js/timeline.js    seven photo plates, parallax layers, year settle, rail, hover dim
- js/paddock.js     marching-squares contour canvas, panels, calendar strip, live pulse
- js/footer.js      footer contours, figure ride-in, nav and foot reveals

## Stand-in data (not transcribed from the spec)
These two datasets were long numeric tables. The code that uses them is complete,
but the data is generated, so the season map shape will not match the design:
- js/circuit.js: the 900-point circuit centreline and the four turn markers.
  Replace CIRCUIT_PATH and CIRCUIT_MARKERS with the spec's arrays.
- js/season.js buildDots(): the 8,004-dot halftone landmass is a generated mask
  on the same lattice. Replace it with the packed dot data from the spec.
The track ribbon (filled path) and flag diamonds are also left out of the map SVG.

## Known gaps
- The hero's sweep ("autoSweep") is omitted, since the spec sets it to 0 by default.
- The mobile reveal/tier logic is simplified (one trail, one tier by width).
- fitSubjectToBox is included, but the hero box is not measured on resize.
- The footer logo uses the logo-mask.png asset as a CSS mask.
- Nothing has been run in a real browser yet. Check the console on first load.
