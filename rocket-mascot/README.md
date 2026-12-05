# Rocket mascot

A 3D rocket mascot, made for [Hashir Asad's portfolio](https://github.com/hxsh0/portfolio) to replace a 2D sprite. It bobs, leans toward the cursor and blinks every few seconds. Click it (or press Enter or Space) and it crouches, blasts off out of frame, then drops back in and settles.

<!-- TODO(Zohair): add a GIF here -->

## How it's built

- [`src/rocket-scene.ts`](src/rocket-scene.ts) is the whole thing, framework-free: `mountRocket({ root, canvas, trigger, still })`. The portfolio imports the same file from an Astro component.
- Built entirely from primitives, no model files:
  - the body and nose cone are `LatheGeometry` profiles;
  - the fins are an extruded `Shape`;
  - the porthole is a torus rim around a disc.
- The face is drawn to a `CanvasTexture` in three moods (open, blink, happy) and swapped on the porthole's material.
- The flame is two additive cones and a glow sprite, flickering with layered sine waves. The launch is a small timeline: a crouch, an accelerating climb, then an eased fall back in from below.
- The rocket is a real `<button>`, so it's keyboard-reachable and has an accessible name.

The animation pauses when the canvas is off screen or the tab is hidden. With `prefers-reduced-motion` on, the rocket doesn't move; clicking it just makes it smile.

## Run it

```bash
npm install
npm run dev     # http://localhost:3007
```

Add `?embed` for a frameless version that fills an iframe.
