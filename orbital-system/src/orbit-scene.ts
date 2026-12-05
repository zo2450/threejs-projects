// Three.js scene for the hero's orbital system. Loaded on demand by OrbitSystem.astro,
// so three.js is a separate chunk that only the home page downloads.
import {
  AdditiveBlending,
  AmbientLight,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Line,
  LineBasicMaterial,
  LineLoop,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PointLight,
  Points,
  PointsMaterial,
  Raycaster,
  RingGeometry,
  Scene,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";

export interface OrbitOptions {
  root: HTMLElement;
  canvas: HTMLCanvasElement;
  links: HTMLAnchorElement[];
  still: boolean;
}

const RADII = [1.45, 2.15, 2.95, 3.65];
const SIZES = [0.13, 0.11, 0.15, 0.12];
const START = [0.6, 2.4, 4.1, 5.5];

/** Soft radial glow drawn once to a canvas and reused by every sprite. */
function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.2, "rgba(255,255,255,0.45)");
  grad.addColorStop(0.5, "rgba(255,255,255,0.1)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
}

function circle(radius: number, segments = 256) {
  const pts: number[] = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    pts.push(Math.cos(a) * radius, 0, Math.sin(a) * radius);
  }
  return new BufferGeometry().setAttribute("position", new Float32BufferAttribute(pts, 3));
}

/** A fading arc that trails behind a planet (additive blending: black = invisible). */
function trail(radius: number, color: Color, length = 1.1, segments = 48) {
  const pts: number[] = [];
  const cols: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const a = -t * length;
    pts.push(Math.cos(a) * radius, 0, Math.sin(a) * radius);
    const k = (1 - t) ** 2 * 0.9;
    cols.push(color.r * k, color.g * k, color.b * k);
  }
  const geo = new BufferGeometry()
    .setAttribute("position", new Float32BufferAttribute(pts, 3))
    .setAttribute("color", new Float32BufferAttribute(cols, 3));
  return new Line(geo, new LineBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false }));
}

function dust(count: number, inner: number, outer: number, thickness: number, size: number, color: string, opacity: number) {
  const pts: number[] = [];
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = inner + Math.random() * (outer - inner);
    pts.push(Math.cos(a) * r, (Math.random() - 0.5) * thickness, Math.sin(a) * r);
  }
  const geo = new BufferGeometry().setAttribute("position", new Float32BufferAttribute(pts, 3));
  return new Points(geo, new PointsMaterial({ color, size, transparent: true, opacity, depthWrite: false, sizeAttenuation: true }));
}

export function mountOrbit({ root, canvas, links, still }: OrbitOptions) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const camera = new PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(0, 8.4, 10.6);
  camera.lookAt(0, 0, 0);

  const glow = glowTexture();
  const system = new Group();
  system.rotation.z = -0.22;
  scene.add(system);

  // The star at the centre.
  const accent = new Color("#8ea6ff");
  // Glows use normal blending: additive blending adds no alpha on a transparent canvas, so it vanishes.
  const halo = new Sprite(new SpriteMaterial({ map: glow, color: accent, transparent: true, opacity: 0.55, depthWrite: false }));
  halo.scale.setScalar(4.2);
  system.add(halo);
  const core = new Sprite(new SpriteMaterial({ map: glow, color: "#dfe6ff", transparent: true, opacity: 0.9, depthWrite: false }));
  core.scale.setScalar(1.7);
  system.add(core);
  system.add(new Mesh(new SphereGeometry(0.24, 48, 48), new MeshBasicMaterial({ color: "#ffffff" })));

  scene.add(new AmbientLight(0xffffff, 0.12));
  const sun = new PointLight(0xdfe6ff, 2.4, 0, 0);
  system.add(sun);

  // An asteroid belt between the 2nd and 3rd orbits, plus loose dust for depth.
  const belt = dust(700, 2.42, 2.7, 0.08, 0.022, "#9aa6d6", 0.55);
  system.add(belt);
  const field = dust(260, 0.8, 5.2, 1.6, 0.018, "#c9d2ff", 0.35);
  system.add(field);

  type Body = { pivot: Group; arm: Group; planet: Mesh; hit: Mesh; ring: LineLoop; speed: number; angle: number; link: HTMLAnchorElement; scale: number };
  const bodies: Body[] = links.map((link, i) => {
    const color = new Color(getComputedStyle(link).getPropertyValue("--c").trim() || "#8ea6ff");
    const r = RADII[i % RADII.length];

    // Each orbit sits on its own, slightly inclined plane.
    const pivot = new Group();
    pivot.rotation.x = (i % 2 ? 1 : -1) * 0.05 * (i + 1);
    system.add(pivot);

    const ring = new LineLoop(circle(r), new LineBasicMaterial({ color, transparent: true, opacity: 0.2, depthWrite: false }));
    pivot.add(ring);

    // The arm rotates; the planet and its trail ride on it.
    const arm = new Group();
    pivot.add(arm);
    arm.add(trail(r, color));

    const planet = new Mesh(
      new SphereGeometry(SIZES[i % SIZES.length], 32, 32),
      new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.35, roughness: 0.55, metalness: 0.1 }),
    );
    planet.position.set(r, 0, 0);
    arm.add(planet);

    const shine = new Sprite(new SpriteMaterial({ map: glow, color, transparent: true, opacity: 0.5, depthWrite: false }));
    shine.scale.setScalar(0.9);
    planet.add(shine);

    if (i === RADII.length - 1) {
      const rings = new Mesh(
        new RingGeometry(SIZES[i] * 1.6, SIZES[i] * 2.4, 64),
        new MeshBasicMaterial({ color, transparent: true, opacity: 0.45, side: DoubleSide, depthWrite: false }),
      );
      rings.rotation.x = Math.PI / 2.4;
      planet.add(rings);
    }

    // Planets are tiny: a bigger invisible sphere makes them easy to hover.
    const hit = new Mesh(new SphereGeometry(0.42, 8, 8), new MeshBasicMaterial({ visible: false }));
    planet.add(hit);

    const angle = START[i % START.length];
    arm.rotation.y = -angle;
    // Roughly Keplerian: outer orbits move slower.
    return { pivot, arm, planet, hit, ring, speed: 0.42 / Math.pow(r, 1.5), angle, link, scale: 1 };
  });

  // ── Labels follow their planets ─────────────────────────
  const items = links.map((a) => a.parentElement as HTMLElement);
  let width = 1;
  let height = 1;
  const v = new Vector3();
  const placeLabels = () => {
    const boxes = bodies.map((b, i) => {
      b.planet.getWorldPosition(v).project(camera);
      const x = ((v.x + 1) / 2) * width;
      const y = ((1 - v.y) / 2) * height;
      const li = items[i];
      const w = li.offsetWidth;
      const h = li.offsetHeight || 26;
      // Labels sit to the right of their planet, flipping left near the right edge.
      const left = x + 16 + w > width ? x - 16 - w : x + 16;
      return { i, left, top: y - h / 2, w, h };
    });
    // Push overlapping labels apart vertically (a few relaxation passes is plenty for four).
    for (let pass = 0; pass < 4; pass++) {
      boxes.sort((a, b) => a.top - b.top);
      for (let k = 1; k < boxes.length; k++) {
        for (let j = 0; j < k; j++) {
          const a = boxes[j];
          const b = boxes[k];
          const overlapX = a.left < b.left + b.w + 6 && b.left < a.left + a.w + 6;
          const overlapY = b.top < a.top + a.h + 4;
          if (overlapX && overlapY) {
            const push = (a.top + a.h + 4 - b.top) / 2;
            a.top -= push;
            b.top += push;
          }
        }
      }
    }
    for (const box of boxes) {
      const top = Math.max(0, Math.min(height - box.h, box.top));
      items[box.i].style.transform = `translate(${Math.round(box.left)}px, ${Math.round(top)}px)`;
    }
  };

  // ── Hover / focus highlighting ──────────────────────────
  let active = -1;
  const setActive = (i: number) => {
    if (i === active) return;
    active = i;
    bodies.forEach((b, j) => b.link.classList.toggle("hot", j === i));
    canvas.style.cursor = i >= 0 ? "pointer" : "";
    if (still) frame(performance.now());
  };
  links.forEach((a, i) => {
    a.addEventListener("pointerenter", () => setActive(i));
    a.addEventListener("pointerleave", () => setActive(-1));
    a.addEventListener("focus", () => setActive(i));
    a.addEventListener("blur", () => setActive(-1));
  });

  const ray = new Raycaster();
  const ndc = new Vector2();
  const target = { x: 0, y: 0 };
  canvas.addEventListener("pointermove", (e) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    target.x = ndc.x;
    target.y = ndc.y;
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(bodies.map((b) => b.hit), false);
    setActive(hits.length ? bodies.findIndex((b) => b.hit === hits[0].object) : -1);
  });
  canvas.addEventListener("pointerleave", () => {
    target.x = target.y = 0;
    setActive(-1);
  });
  canvas.addEventListener("click", () => {
    if (active >= 0) bodies[active].link.click();
  });

  // ── Size ────────────────────────────────────────────────
  const resize = () => {
    width = root.clientWidth || 1;
    height = root.clientHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (still) frame(performance.now());
  };
  new ResizeObserver(resize).observe(root);

  // ── Loop ────────────────────────────────────────────────
  let last = performance.now();
  let visible = true;
  function frame(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!still) {
      for (const b of bodies) {
        b.angle += b.speed * dt;
        b.arm.rotation.y = -b.angle;
      }
      belt.rotation.y -= 0.02 * dt;
      field.rotation.y -= 0.006 * dt;
      // Gentle parallax toward the pointer.
      system.rotation.x += (target.y * -0.08 - system.rotation.x) * 0.04;
      system.rotation.y += (target.x * 0.18 - system.rotation.y) * 0.04;
    }
    bodies.forEach((b, i) => {
      const on = i === active;
      const mat = b.ring.material as LineBasicMaterial;
      mat.opacity += ((on ? 0.75 : 0.2) - mat.opacity) * (still ? 1 : 0.15);
      b.scale += ((on ? 1.6 : 1) - b.scale) * (still ? 1 : 0.15);
      b.planet.scale.setScalar(b.scale);
    });
    renderer.render(scene, camera);
    placeLabels();
  }

  const loop = (now: number) => {
    if (visible && !document.hidden) frame(now);
    else last = now;
    requestAnimationFrame(loop);
  };

  new IntersectionObserver(([entry]) => (visible = entry.isIntersecting)).observe(root);

  resize();
  frame(performance.now());
  root.classList.add("ready");
  if (!still) requestAnimationFrame(loop);
}
