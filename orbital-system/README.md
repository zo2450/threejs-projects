# Orbital system

A small 3D orbital system, made as the hero for [Hashir Asad's portfolio](https://github.com/hxsh0/portfolio). Each orbit is one focus area and each planet is a link. Hover a planet (or tab to its label) to light up its orbit, click it to follow the link, and move the cursor to tilt the whole system.

<!-- TODO(Zohair): add a GIF here -->

## How it's built

- [`src/orbit-scene.ts`](src/orbit-scene.ts) is the whole scene, framework-free: `mountOrbit({ root, canvas, links, still })` takes plain DOM elements. The portfolio imports the same file from an Astro component.
- A white star with two glow sprites, four orbits on slightly different inclined planes, and a planet on each with a fading trail. The outer planet has rings. An asteroid belt and loose dust are `Points`.
- Orbit speeds are roughly Keplerian (outer planets move slower).
- **The labels are real links**, positioned over the canvas each frame by projecting each planet's position to the screen. Overlapping labels are pushed apart. Without WebGL they show as a plain legend, so the page still works.
- Glows use normal blending, not additive: additive blending adds no alpha on a transparent canvas, so it vanishes against the page.

The animation pauses when the canvas is off screen or the tab is hidden. With `prefers-reduced-motion` on, nothing moves; hovering still highlights orbits.

## Run it

```bash
npm install
npm run dev     # http://localhost:3006
```

Add `?embed` for a frameless version that fills an iframe.
