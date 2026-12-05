// A small 3D rocket mascot. It bobs, leans toward the cursor, blinks, and launches when
// clicked. Framework-agnostic: mountRocket() takes plain DOM elements, so the same file
// runs in the portfolio (Rocket3D.astro) and as a standalone demo.
import {
  AdditiveBlending,
  AmbientLight,
  CanvasTexture,
  CircleGeometry,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  HemisphereLight,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  PerspectiveCamera,
  PointLight,
  SRGBColorSpace,
  Scene,
  Shape,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
  Vector2,
  WebGLRenderer,
} from "three";

export interface RocketOptions {
  /** Element the canvas fills; its size drives the renderer. */
  root: HTMLElement;
  canvas: HTMLCanvasElement;
  /** Clicking (or pressing Enter/Space on) this launches the rocket. */
  trigger: HTMLElement;
  still: boolean;
}

const CREAM = "#f3ece0";
const RED = "#e5484d";
const STEEL = "#8b90a3";

type Mood = "open" | "blink" | "happy";

/** The face in the porthole, drawn to a canvas for each mood. */
function faceTexture(mood: Mood) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  const sky = g.createRadialGradient(128, 100, 20, 128, 128, 140);
  sky.addColorStop(0, "#d9e6ff");
  sky.addColorStop(1, "#8ea6ff");
  g.fillStyle = sky;
  g.fillRect(0, 0, 256, 256);

  g.fillStyle = "#14162a";
  g.strokeStyle = "#14162a";
  g.lineCap = "round";
  g.lineWidth = 12;
  for (const x of [92, 164]) {
    g.beginPath();
    if (mood === "open") {
      g.ellipse(x, 112, 15, 21, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#ffffff";
      g.beginPath();
      g.arc(x + 5, 104, 6, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#14162a";
    } else if (mood === "blink") {
      g.moveTo(x - 15, 114);
      g.lineTo(x + 15, 114);
      g.stroke();
    } else {
      // Happy: upside-down U eyes.
      g.arc(x, 120, 15, Math.PI * 1.1, Math.PI * 1.9);
      g.stroke();
    }
  }
  // Smile.
  g.lineWidth = 9;
  g.beginPath();
  g.arc(128, 142, mood === "happy" ? 30 : 22, Math.PI * 0.18, Math.PI * 0.82);
  g.stroke();
  // Blush.
  g.fillStyle = "rgba(229,72,77,0.35)";
  for (const x of [66, 190]) {
    g.beginPath();
    g.ellipse(x, 150, 16, 9, 0, 0, Math.PI * 2);
    g.fill();
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.3, "rgba(255,255,255,0.4)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
}

function buildRocket() {
  const rocket = new Group();
  const cream = new MeshStandardMaterial({ color: CREAM, roughness: 0.45, metalness: 0.05 });
  const red = new MeshStandardMaterial({ color: RED, roughness: 0.4, metalness: 0.05 });
  const steel = new MeshStandardMaterial({ color: STEEL, roughness: 0.3, metalness: 0.7 });

  // Body: a lathed, slightly bulging capsule.
  const body = [
    [0.0, -0.92], [0.36, -0.92], [0.47, -0.7], [0.54, -0.35], [0.55, 0.0],
    [0.52, 0.4], [0.44, 0.72], [0.36, 0.86], [0.0, 0.86],
  ].map(([x, y]) => new Vector2(x, y));
  rocket.add(new Mesh(new LatheGeometry(body, 64), cream));

  // Nose cone.
  const nose = [[0.0, 0.8], [0.38, 0.8], [0.32, 1.06], [0.18, 1.3], [0.0, 1.42]].map(([x, y]) => new Vector2(x, y));
  rocket.add(new Mesh(new LatheGeometry(nose, 64), red));

  // Red band near the base.
  const band = new Mesh(new TorusGeometry(0.5, 0.045, 16, 64), red);
  band.rotation.x = Math.PI / 2;
  band.position.y = -0.62;
  rocket.add(band);

  // Three fins.
  const fin = new Shape();
  fin.moveTo(0, 0.35);
  fin.quadraticCurveTo(0.42, 0.05, 0.46, -0.42);
  fin.lineTo(0.3, -0.42);
  fin.quadraticCurveTo(0.2, -0.2, 0, -0.18);
  fin.lineTo(0, 0.35);
  const finGeo = new ExtrudeGeometry(fin, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 });
  finGeo.translate(0, 0, -0.035);
  for (let i = 0; i < 3; i++) {
    const f = new Mesh(finGeo, red);
    // One fin at the back, two at the front sides, so none covers the face.
    const a = (i / 3) * Math.PI * 2 - Math.PI / 2;
    f.position.set(Math.cos(a) * 0.38, -0.62, Math.sin(a) * 0.38);
    f.rotation.y = -a;
    rocket.add(f);
  }

  // Nozzle.
  const nozzle = new Mesh(new CylinderGeometry(0.22, 0.3, 0.2, 32, 1, true), steel);
  nozzle.position.y = -1.0;
  rocket.add(nozzle);

  // Porthole with a face.
  const faces = { open: faceTexture("open"), blink: faceTexture("blink"), happy: faceTexture("happy") };
  const faceMat = new MeshBasicMaterial({ map: faces.open });
  const face = new Mesh(new CircleGeometry(0.25, 48), faceMat);
  face.position.set(0, 0.24, 0.552);
  rocket.add(face);
  const rim = new Mesh(new TorusGeometry(0.265, 0.05, 16, 48), steel);
  rim.position.copy(face.position);
  rim.position.z -= 0.01;
  rocket.add(rim);

  // Flame: an outer and inner cone plus a glow, all additive.
  const flame = new Group();
  flame.position.y = -1.1;
  const outer = new Mesh(new ConeGeometry(0.2, 0.7, 24, 1, true), new MeshBasicMaterial({ color: "#ff8a3d", transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }));
  outer.rotation.x = Math.PI;
  outer.position.y = -0.35;
  const inner = new Mesh(new ConeGeometry(0.11, 0.42, 24, 1, true), new MeshBasicMaterial({ color: "#fff2c2", transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }));
  inner.rotation.x = Math.PI;
  inner.position.y = -0.21;
  const glow = new Sprite(new SpriteMaterial({ map: glowTexture(), color: "#ffb547", transparent: true, opacity: 0.7, depthWrite: false }));
  glow.scale.setScalar(1.1);
  glow.position.y = -0.3;
  flame.add(outer, inner, glow);
  rocket.add(flame);

  return { rocket, flame, faceMat, faces };
}

export function mountRocket({ root, canvas, trigger, still }: RocketOptions) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = NeutralToneMapping;
  renderer.outputColorSpace = SRGBColorSpace;

  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0.2, 6.2);

  scene.add(new HemisphereLight("#dfe6ff", "#1a1c2e", 1.1));
  scene.add(new AmbientLight("#ffffff", 0.2));
  const key = new DirectionalLight("#ffffff", 2.2);
  key.position.set(2, 3, 4);
  scene.add(key);
  const rimLight = new PointLight("#8ea6ff", 18, 12);
  rimLight.position.set(-3, 1, -1.5);
  scene.add(rimLight);

  const { rocket, flame, faceMat, faces } = buildRocket();
  const holder = new Group();
  holder.add(rocket);
  holder.rotation.z = -0.18;
  scene.add(holder);

  // ── State ─────────────────────────────────────────────
  const pointer = { x: 0, y: 0 };
  let mood: Mood = "open";
  let nextBlink = performance.now() + 2500;
  let blinkUntil = 0;
  let happyUntil = 0;
  // Launch: 0 = idle; otherwise seconds since launch started.
  let launch = 0;
  const LAUNCH_UP = 1.1;
  const LAUNCH_BACK = 1.3;

  const setMood = (m: Mood) => {
    if (m === mood) return;
    mood = m;
    faceMat.map = faces[m];
    faceMat.needsUpdate = true;
  };

  addEventListener(
    "pointermove",
    (e) => {
      pointer.x = (e.clientX / innerWidth) * 2 - 1;
      pointer.y = (e.clientY / innerHeight) * 2 - 1;
    },
    { passive: true },
  );

  const go = () => {
    happyUntil = performance.now() + (still ? 900 : (LAUNCH_UP + LAUNCH_BACK) * 1000 + 600);
    if (still) {
      frame(performance.now());
      setTimeout(() => frame(performance.now()), 950);
    } else if (!launch) {
      launch = 0.0001;
    }
  };
  trigger.addEventListener("click", go);

  // ── Size ──────────────────────────────────────────────
  const resize = () => {
    const w = root.clientWidth || 1;
    const h = root.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (still) frame(performance.now());
  };
  new ResizeObserver(resize).observe(root);

  // ── Loop ──────────────────────────────────────────────
  let last = performance.now();
  let visible = true;
  function frame(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = now / 1000;

    // Face.
    if (now < happyUntil) setMood("happy");
    else if (now < blinkUntil) setMood("blink");
    else {
      setMood("open");
      if (!still && now > nextBlink) {
        blinkUntil = now + 130;
        nextBlink = now + 2500 + Math.random() * 3000;
      }
    }

    if (still) {
      flame.scale.setScalar(0.8);
      renderer.render(scene, camera);
      return;
    }

    // Lean toward the cursor.
    holder.rotation.y += (pointer.x * 0.55 - holder.rotation.y) * 0.06;
    holder.rotation.x += (pointer.y * 0.25 - holder.rotation.x) * 0.06;
    holder.rotation.z += (-0.18 - pointer.x * 0.12 - holder.rotation.z) * 0.06;

    let y = Math.sin(t * 1.6) * 0.08;
    let thrust = 0.8 + Math.sin(t * 30) * 0.08 + Math.sin(t * 47) * 0.05;

    if (launch) {
      launch += dt;
      if (launch < LAUNCH_UP) {
        // Crouch, then blast up and out of frame.
        const p = launch / LAUNCH_UP;
        y += p < 0.18 ? -0.12 * (p / 0.18) : -0.12 + Math.pow((p - 0.18) / 0.82, 2.2) * 6;
        thrust = 1.2 + p * 1.4 + Math.sin(t * 40) * 0.15;
      } else if (launch < LAUNCH_UP + LAUNCH_BACK) {
        // Drop back in from below and settle.
        const p = (launch - LAUNCH_UP) / LAUNCH_BACK;
        const ease = 1 - Math.pow(1 - p, 3);
        y += -5 + ease * 5;
        thrust = 1.1 - ease * 0.3;
      } else {
        launch = 0;
      }
    }
    rocket.position.y = y;
    flame.scale.set(1, thrust, 1);
    renderer.render(scene, camera);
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
