/* ============================================================
   LOCKEDIN — 3D hero scene
   A loaded Olympic barbell. On load the plates slide on one by
   one (one per phase) and the collar clamps shut — the "locked
   in" moment. The 20 kg plate doubles as a 180-day dial: one
   tick per day, lit as the days are completed. On scroll the bar
   turns to profile, centres and rolls behind the content.
   ============================================================ */
import * as THREE from "three";
import { RoomEnvironment } from "../vendor/three/addons/RoomEnvironment.js";

const CFG = window.LOCKEDIN || {};
const TOTAL = CFG.totalDays || 180;
const EMBER = new THREE.Color("#ff4d1a");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function currentDay() {
  const start = new Date(CFG.startDate || "2026-12-10T00:00:00+05:30").getTime();
  const d = Math.floor((Date.now() - start) / 86400000) + 1;
  return Math.max(0, Math.min(TOTAL, d));
}
const TODAY = currentDay();
const IG_HANDLE = (((CFG.socials || {}).instagram || {}).handle || "").toUpperCase();

const canvas = document.getElementById("scene");
function signalReady() {
  window.__sceneReady = true;
  window.dispatchEvent(new Event("scene:ready"));
}

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
} catch (e) {
  document.documentElement.classList.add("no-webgl");
  signalReady();
  throw e;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.setClearColor(0x0a0a0b, 1);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x0a0a0b, 0.04);

const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0.4, 11);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.6;

// ---------- Lights ----------
scene.add(new THREE.AmbientLight(0xffffff, 0.12));
const key = new THREE.DirectionalLight(0xffffff, 1.6);
key.position.set(-3, 6, 7);
scene.add(key);
const rim = new THREE.PointLight(0xff4d1a, 70, 22, 1.6);
rim.position.set(4, 2, -3);
scene.add(rim);
const rim2 = new THREE.PointLight(0xff8a3d, 30, 18, 1.8);
rim2.position.set(-4, -2.5, -1);
scene.add(rim2);

// ---------- Materials ----------
const chromeMat = new THREE.MeshPhysicalMaterial({ color: 0xdcd9d3, metalness: 1, roughness: 0.13, clearcoat: 1, clearcoatRoughness: 0.08 });
const steelMat = new THREE.MeshPhysicalMaterial({ color: 0x9c9ba0, metalness: 1, roughness: 0.38 });
const rubberMat = new THREE.MeshPhysicalMaterial({ color: 0x141417, metalness: 0.15, roughness: 0.72, clearcoat: 0.35, clearcoatRoughness: 0.6 });
const emberMat = new THREE.MeshStandardMaterial({ color: 0x220800, emissive: EMBER, emissiveIntensity: 2 });

// ---------- Barbell (units: metres × 4) ----------
const root = new THREE.Group();     // position / yaw in the page
scene.add(root);
const bar = new THREE.Group();      // rolls around its own (x) axis
root.add(bar);

const SHAFT_HALF = 2.62, SHOULDER_T = 0.12, SLEEVE_L = 1.66;
const SLEEVE_START = SHAFT_HALF + SHOULDER_T;            // 2.74
const BAR_END = SLEEVE_START + SLEEVE_L;                 // 4.40

function cylX(r, len, mat, x, seg = 48) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat);
  m.rotation.z = Math.PI / 2;
  m.position.x = x;
  return m;
}
bar.add(cylX(0.056, SHAFT_HALF * 2, steelMat, 0));
[-1.6, 1.6].forEach((x) => bar.add(cylX(0.06, 0.02, chromeMat, x))); // knurl marks
[-1, 1].forEach((s) => {
  bar.add(cylX(0.165, SHOULDER_T, chromeMat, s * (SHAFT_HALF + SHOULDER_T / 2)));
  bar.add(cylX(0.1, SLEEVE_L, chromeMat, s * (SLEEVE_START + SLEEVE_L / 2)));
  bar.add(cylX(0.104, 0.03, chromeMat, s * (BAR_END - 0.015))); // end cap
});

// ---------- Canvas helpers ----------
function makeCanvas(size = 1024) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  return c;
}
function textOnArc(c, str, cx, cy, r, centerAng, bottom = false) {
  const chars = [...str];
  const widths = chars.map((ch) => c.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0);
  let ang = centerAng + (bottom ? 1 : -1) * (total / r) / 2;
  c.textAlign = "center";
  c.textBaseline = "middle";
  chars.forEach((ch, i) => {
    const a = ang + (bottom ? -1 : 1) * (widths[i] / 2) / r;
    c.save();
    c.translate(cx + r * Math.cos(a), cy + r * Math.sin(a));
    c.rotate(bottom ? a - Math.PI / 2 : a + Math.PI / 2);
    c.fillText(ch, 0, 0);
    c.restore();
    ang += (bottom ? -1 : 1) * widths[i] / r;
  });
}
function textAround(c, str, cx, cy, r) {
  const chars = [...str];
  const widths = chars.map((ch) => c.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0);
  const extra = (Math.PI * 2 * r - total) / chars.length;
  let ang = -Math.PI / 2;
  c.textAlign = "center";
  c.textBaseline = "middle";
  chars.forEach((ch, i) => {
    const a = ang + (widths[i] / 2 + extra / 2) / r;
    c.save();
    c.translate(cx + r * Math.cos(a), cy + r * Math.sin(a));
    c.rotate(a + Math.PI / 2);
    c.fillText(ch, 0, 0);
    c.restore();
    ang += (widths[i] + extra) / r;
  });
}
const FONT_MONO = '"JetBrains Mono", ui-monospace, monospace';
const FONT_DISPLAY = '"Anton", Impact, "Arial Narrow", sans-serif';

// ---------- Plates ----------
// Inner → outer. One plate per phase: Reset, Burn, Forge, Peak.
const PLATES = [
  { kg: 25, r: 0.9, t: 0.22 },
  { kg: 20, r: 0.9, t: 0.19, dial: true },
  { kg: 10, r: 0.66, t: 0.14, label: ["LOCKED IN", "10 KG"] },
  { kg: 5, r: 0.5, t: 0.1, label: [IG_HANDLE || "LOCKED IN", "5 KG"] },
];
const GAP = 0.012;
const HUB_R = 0.105;

function plateGeometry(R, T) {
  const h = T / 2, rec = Math.min(0.016, T * 0.1);
  const pts = [
    [HUB_R, -h], [0.27, -h], [0.3, -h + rec], [R * 0.85, -h + rec], [R * 0.88, -h],
    [R * 0.965, -h], [R, -h + T * 0.18], [R, h - T * 0.18], [R * 0.965, h],
    [R * 0.88, h], [R * 0.85, h - rec], [0.3, h - rec], [0.27, h], [HUB_R, h], [HUB_R, -h],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(pts, 96);
}
function hubGeometry(T) {
  const h = T / 2 + 0.006;
  const pts = [[HUB_R, -h], [0.25, -h], [0.25, h], [HUB_R, h], [HUB_R, -h]].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(pts, 64);
}

// The 20 kg plate face: 180-day dial + arc text
const dialCanvas = makeCanvas(1024);
const dialTex = new THREE.CanvasTexture(dialCanvas);
dialTex.colorSpace = THREE.SRGBColorSpace;
dialTex.anisotropy = 8;
const DIAL_OUT = 0.885, DIAL_IN = 0.6;
function drawDial() {
  const c = dialCanvas.getContext("2d");
  const S = 512, k = S / DIAL_OUT;
  c.clearRect(0, 0, 1024, 1024);
  for (let i = 0; i < TOTAL; i++) {
    const day = i + 1;
    const a = -Math.PI / 2 + (i / TOTAL) * Math.PI * 2;
    const mile = day % 50 === 0 || day === 1;
    const r1 = (mile ? 0.765 : 0.8) * k, r2 = 0.868 * k;
    c.strokeStyle = day < TODAY ? "#ff4d1a" : day === TODAY ? "#fff3e6" : mile ? "#8b877f" : "#3a3a40";
    c.lineWidth = day === TODAY ? 5 : mile ? 4 : 3;
    c.shadowBlur = day <= TODAY ? 10 : 0;
    c.shadowColor = "rgba(255,77,26,0.8)";
    c.beginPath();
    c.moveTo(S + Math.cos(a) * r1, S + Math.sin(a) * r1);
    c.lineTo(S + Math.cos(a) * r2, S + Math.sin(a) * r2);
    c.stroke();
  }
  c.shadowBlur = 0;
  c.fillStyle = "rgba(243,239,232,0.72)";
  c.font = `600 27px ${FONT_MONO}`;
  textAround(c, `LOCKED IN ✦ ${TOTAL} DAYS ✦ ${IG_HANDLE ? IG_HANDLE + " ✦ " : ""}FAT → FIT → STAGE ✦ `, S, S, 0.69 * k);
  dialTex.needsUpdate = true;
}

function labelTexture(rIn, rOut, top, bottom) {
  const cv = makeCanvas(512);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const draw = () => {
    const c = cv.getContext("2d");
    const S = 256, k = S / rOut, rMid = ((rIn + rOut) / 2) * k;
    c.clearRect(0, 0, 512, 512);
    c.fillStyle = "#ff4d1a";
    let fs = Math.round((rOut - rIn) * k * 0.62);
    c.font = `${fs}px ${FONT_DISPLAY}`;
    const maxArc = Math.PI * rMid * 0.92; // keep the top text within the upper half
    const w = c.measureText(top).width;
    if (w > maxArc) { fs = Math.floor(fs * maxArc / w); c.font = `${fs}px ${FONT_DISPLAY}`; }
    textOnArc(c, top, S, S, rMid, -Math.PI / 2, false);
    c.font = `${Math.round((rOut - rIn) * k * 0.5)}px ${FONT_DISPLAY}`;
    c.fillStyle = "rgba(243,239,232,0.7)";
    textOnArc(c, bottom, S, S, rMid, Math.PI / 2, true);
    tex.needsUpdate = true;
  };
  draw();
  return { tex, draw };
}

const redraws = [drawDial];
const sides = { 1: [], [-1]: [] };   // animated parts per side
const sweeps = [];

[-1, 1].forEach((s) => {
  let x = SLEEVE_START;
  PLATES.forEach((p, idx) => {
    const g = new THREE.Group();
    const cx = x + p.t / 2;
    x += p.t + GAP;

    const body = new THREE.Mesh(plateGeometry(p.r, p.t), rubberMat);
    body.rotation.z = -Math.PI / 2; // lathe axis (y) → bar axis (x)
    g.add(body);
    const hub = new THREE.Mesh(hubGeometry(p.t), chromeMat);
    hub.rotation.z = -Math.PI / 2;
    g.add(hub);
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(p.r + 0.003, p.r + 0.003, p.t * 0.12, 96, 1, true), emberMat);
    stripe.rotation.z = Math.PI / 2;
    g.add(stripe);

    const faceX = s * (p.t / 2 + 0.004);
    if (p.dial) {
      const face = new THREE.Group();
      face.position.x = faceX;
      face.rotation.y = s * Math.PI / 2;
      face.add(new THREE.Mesh(
        new THREE.RingGeometry(DIAL_IN, DIAL_OUT, 160),
        new THREE.MeshBasicMaterial({ map: dialTex, transparent: true, depthWrite: false, toneMapped: false })
      ));
      const sweep = new THREE.Mesh(
        new THREE.RingGeometry(0.79, 0.875, 48, 1, 0, 0.5),
        new THREE.MeshBasicMaterial({ color: 0xff6a33, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
      );
      sweep.position.z = 0.002;
      face.add(sweep);
      sweeps.push(sweep);
      g.add(face);
    } else if (p.label) {
      const rIn = idx === 2 ? 0.5 : 0.27, rOut = p.r * 0.84;
      const { tex, draw } = labelTexture(rIn, rOut, p.label[0], p.label[1]);
      redraws.push(draw);
      const face = new THREE.Mesh(
        new THREE.RingGeometry(rIn, rOut, 96),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false })
      );
      face.position.x = faceX;
      face.rotation.y = s * Math.PI / 2;
      g.add(face);
    }

    g.position.x = s * cx;
    g.userData = { home: s * cx, side: s, delay: idx * 0.3, dur: 0.75 };
    bar.add(g);
    sides[s].push(g);
  });

  // Collar — the clamp that "locks in" the load
  const collar = new THREE.Group();
  const cBody = cylX(0.175, 0.15, chromeMat, 0, 48);
  const cRing = new THREE.Mesh(new THREE.TorusGeometry(0.178, 0.012, 12, 64), emberMat);
  cRing.rotation.y = Math.PI / 2;
  // Lever pivots on top of the collar: upright while sliding on, folds flat
  // along the bar (pointing outward) when it clamps.
  const lever = new THREE.Group();
  lever.position.set(0, 0.18, 0);
  const leverArm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.06), chromeMat);
  leverArm.geometry.translate(0, 0.15, 0);
  lever.add(leverArm);
  lever.userData.fold = -s * Math.PI / 2;
  collar.add(cBody, cRing, lever);
  const collarHome = s * (x + 0.075);
  collar.position.x = collarHome;
  collar.userData = { home: collarHome, side: s, delay: PLATES.length * 0.3 + 0.15, dur: 0.5, lever };
  bar.add(collar);
  sides[s].push(collar);
});

drawDial();
if (document.fonts) {
  Promise.all([document.fonts.load(`600 30px ${FONT_MONO}`), document.fonts.load(`40px ${FONT_DISPLAY}`)])
    .then(() => redraws.forEach((f) => f()))
    .catch(() => {});
}

// ---------- Glow halo ----------
function radialTexture(inner, outer) {
  const c = makeCanvas(256);
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grd.addColorStop(0, inner);
  grd.addColorStop(1, outer);
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const halo = new THREE.Sprite(new THREE.SpriteMaterial({
  map: radialTexture("rgba(255,77,26,0.55)", "rgba(255,77,26,0)"),
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.5,
}));
halo.scale.set(10, 10, 1);
scene.add(halo);

// ---------- Embers ----------
const EMBERS = window.innerWidth < 700 ? 500 : 1100;
const ePos = new Float32Array(EMBERS * 3);
const eSpeed = new Float32Array(EMBERS);
for (let i = 0; i < EMBERS; i++) {
  ePos[i * 3] = (Math.random() - 0.5) * 24;
  ePos[i * 3 + 1] = (Math.random() - 0.5) * 14;
  ePos[i * 3 + 2] = (Math.random() - 0.5) * 12 - 2;
  eSpeed[i] = 0.12 + Math.random() * 0.4;
}
const eGeo = new THREE.BufferGeometry();
eGeo.setAttribute("position", new THREE.BufferAttribute(ePos, 3));
const embers = new THREE.Points(eGeo, new THREE.PointsMaterial({
  size: 0.05, map: radialTexture("rgba(255,170,110,1)", "rgba(255,77,26,0)"), transparent: true,
  depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85, sizeAttenuation: true,
}));
scene.add(embers);

// ---------- Interaction ----------
const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
window.addEventListener("pointermove", (e) => {
  mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
  mouse.ty = (e.clientY / window.innerHeight) * 2 - 1;
}, { passive: true });

let scrollT = 0;
const readScroll = () => (scrollT = window.scrollY / window.innerHeight);
window.addEventListener("scroll", readScroll, { passive: true });
readScroll();

function layout() {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", layout);
layout();

// ---------- Loading sequence ----------
// Starts when the page loader finishes (or after a fallback delay).
const clock = new THREE.Clock();
let loadStart = -1;
function startLoad() { if (loadStart < 0) loadStart = clock.elapsedTime + 0.15; }
window.addEventListener("site:ready", startLoad);
setTimeout(startLoad, 5000);

const easeOutBack = (x) => { const c1 = 1.4, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);
const smooth = (a, b, x) => { const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

let clamped = false;
let clickFlash = 0;
let introE = 0;
const COLLAR_END = PLATES.length * 0.3 + 0.15 + 0.5;

function animateLoad(time) {
  const lt = reduceMotion ? 99 : loadStart < 0 ? -1 : time - loadStart;
  [-1, 1].forEach((s) => {
    sides[s].forEach((part) => {
      const { home, side, delay, dur, lever } = part.userData;
      const p = lt < 0 ? 0 : THREE.MathUtils.clamp((lt - delay) / dur, 0, 1);
      const e = lever ? easeOutCubic(p) : easeOutBack(p);
      part.position.x = home + side * (1 - e) * 3.2;
      part.visible = p > 0;
      if (lever) lever.rotation.z = lever.userData.fold * smooth(0.55, 1, p); // lever snaps flat
    });
  });
  if (lt > COLLAR_END && !clamped) {
    clamped = true;
    if (!reduceMotion) clickFlash = 1;
    window.dispatchEvent(new Event("lock:click"));
  }
}

// ---------- Render loop ----------
let running = true;
document.addEventListener("visibilitychange", () => {
  running = !document.hidden;
  if (running) { clock.getDelta(); loop(); }
});

const tmpV = new THREE.Vector3();

function loop() {
  if (!running) return;
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  introE = Math.min(1, introE + dt * (reduceMotion ? 10 : 0.6));
  const ie = easeOutCubic(introE);
  mouse.x += (mouse.tx - mouse.x) * 0.05;
  mouse.y += (mouse.ty - mouse.y) * 0.05;
  const mobile = camera.aspect < 0.85;

  animateLoad(t);

  // Hero: 3/4 view, near plates big on the right. Scroll: turn to profile, centre, recede.
  const p1 = smooth(0, 1.4, scrollT);
  const heroX = mobile ? 0.5 : 1.0;
  const heroY = mobile ? 0.95 : -0.45;
  root.position.x = THREE.MathUtils.lerp(heroX, 0, p1);
  root.position.y = THREE.MathUtils.lerp(heroY, 0.1, p1) + Math.sin(t * 0.8) * 0.05;
  root.position.z = THREE.MathUtils.lerp(0, -4, smooth(0.6, 2.5, scrollT)) + (1 - ie) * -5;
  root.scale.setScalar((mobile ? 0.62 : 1.25) * (0.7 + 0.3 * ie));

  const heroYaw = mobile ? -1.32 : -1.22;
  root.rotation.y = THREE.MathUtils.lerp(heroYaw, -0.12, p1) + mouse.x * 0.25 + Math.sin(t * 0.3) * 0.06;
  root.rotation.x = THREE.MathUtils.lerp(0.18, 0.08, p1) + mouse.y * 0.1;
  root.rotation.z = THREE.MathUtils.lerp(0.1, 0.04, p1);

  bar.rotation.x = reduceMotion ? 0 : Math.sin(t * 0.5) * 0.06 + scrollT * 1.1; // still in the hero so the engraving reads; rolls on scroll
  sweeps.forEach((s) => (s.rotation.z = reduceMotion ? 0 : -t * 0.9));

  clickFlash = Math.max(0, clickFlash - dt * 1.6);
  emberMat.emissiveIntensity = 2 + clickFlash * 9 + Math.sin(t * 3) * 0.25;
  rim.intensity = 70 + clickFlash * 180;

  tmpV.set(3.2, 0, 0);
  root.localToWorld(tmpV);
  halo.position.set(tmpV.x * 0.8, tmpV.y, root.position.z - 3);
  halo.material.opacity = 0.42 + clickFlash * 0.6;

  const shake = clickFlash * clickFlash * 0.05;
  camera.position.x = mouse.x * 0.35 + (Math.random() - 0.5) * shake;
  camera.position.y = 0.4 - mouse.y * 0.2 + (Math.random() - 0.5) * shake;
  camera.lookAt(0, 0, 0);

  if (!reduceMotion) {
    const arr = eGeo.attributes.position.array;
    for (let i = 0; i < EMBERS; i++) {
      arr[i * 3 + 1] += eSpeed[i] * dt;
      arr[i * 3] += Math.sin(t * 0.5 + i) * dt * 0.05;
      if (arr[i * 3 + 1] > 7) arr[i * 3 + 1] = -7;
    }
    eGeo.attributes.position.needsUpdate = true;
  }
  embers.position.y = -scrollT * 0.8;

  renderer.toneMappingExposure = 1.05 - smooth(1.5, 3.5, scrollT) * 0.35;
  renderer.render(scene, camera);
}

renderer.render(scene, camera);
signalReady();
loop();
