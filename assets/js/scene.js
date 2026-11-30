/* ============================================================
   LOCKEDIN — 3D hero scene
   A steel padlock that locks shut as you scroll, orbited by a
   200-tick "day ring" (one tick per day of the challenge) and
   drifting embers.
   ============================================================ */
import * as THREE from "three";
import { RoundedBoxGeometry } from "../vendor/three/addons/RoundedBoxGeometry.js";
import { RoomEnvironment } from "../vendor/three/addons/RoomEnvironment.js";

const CFG = window.LOCKEDIN || {};
const TOTAL = CFG.totalDays || 200;
const EMBER = new THREE.Color("#ff4d1a");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function currentDay() {
  const start = new Date(CFG.startDate || "2026-12-01T00:00:00+05:30").getTime();
  const d = Math.floor((Date.now() - start) / 86400000) + 1;
  return Math.max(0, Math.min(TOTAL, d));
}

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
scene.fog = new THREE.FogExp2(0x0a0a0b, 0.045);

const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0.4, 11);

// Environment reflections for the metal
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;

// ---------- Lights ----------
scene.add(new THREE.AmbientLight(0xffffff, 0.15));
const key = new THREE.DirectionalLight(0xffffff, 1.4);
key.position.set(-4, 5, 6);
scene.add(key);
const rim = new THREE.PointLight(0xff4d1a, 60, 20, 1.6);
rim.position.set(3.5, 1.5, -2.5);
scene.add(rim);
const rim2 = new THREE.PointLight(0xff8a3d, 25, 16, 1.8);
rim2.position.set(-3.5, -2, -1.5);
scene.add(rim2);

// ---------- Root ----------
const root = new THREE.Group();
scene.add(root);
const lock = new THREE.Group();
root.add(lock);

// ---------- Materials ----------
const bodyMat = new THREE.MeshPhysicalMaterial({
  color: 0x18181b, metalness: 0.85, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25,
});
const chromeMat = new THREE.MeshPhysicalMaterial({
  color: 0xd9d6d0, metalness: 1, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.08,
});
const emberMat = new THREE.MeshStandardMaterial({ color: 0x220800, emissive: EMBER, emissiveIntensity: 2.2 });

// ---------- Lock body ----------
const BODY_W = 2.4, BODY_H = 2.0, BODY_D = 1.0;
const body = new THREE.Mesh(new RoundedBoxGeometry(BODY_W, BODY_H, BODY_D, 6, 0.24), bodyMat);
lock.add(body);

// Chrome band around the body
const band = new THREE.Mesh(new RoundedBoxGeometry(BODY_W + 0.04, 0.16, BODY_D + 0.04, 4, 0.06), chromeMat);
band.position.y = BODY_H / 2 - 0.32;
lock.add(band);

// Keyhole (glowing)
const keyhole = new THREE.Group();
const khTop = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 32), emberMat);
khTop.rotation.x = Math.PI / 2;
const khSlot = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.3, 0.06), emberMat);
khSlot.position.y = -0.17;
keyhole.add(khTop, khSlot);
keyhole.position.set(0, -0.5, BODY_D / 2 + 0.005);
lock.add(keyhole);

// Engraved face text ("200" + "LOCKED IN") — drawn once fonts are ready
const faceCanvas = document.createElement("canvas");
faceCanvas.width = 1024; faceCanvas.height = 512;
const faceTex = new THREE.CanvasTexture(faceCanvas);
faceTex.colorSpace = THREE.SRGBColorSpace;
faceTex.anisotropy = 8;
const face = new THREE.Mesh(
  new THREE.PlaneGeometry(1.9, 0.95),
  new THREE.MeshBasicMaterial({ map: faceTex, transparent: true, depthWrite: false, toneMapped: false })
);
face.position.set(0, 0.22, BODY_D / 2 + 0.006);
lock.add(face);

function drawFace() {
  const c = faceCanvas.getContext("2d");
  c.clearRect(0, 0, 1024, 512);
  c.textAlign = "center";
  c.fillStyle = "#ff4d1a";
  c.font = '330px "Anton", Impact, "Arial Narrow", sans-serif';
  c.textBaseline = "alphabetic";
  c.shadowColor = "rgba(255,77,26,0.65)";
  c.shadowBlur = 28;
  c.fillText("200", 512, 360);
  c.shadowBlur = 0;
  c.fillStyle = "rgba(243,239,232,0.75)";
  c.font = '600 54px "JetBrains Mono", ui-monospace, monospace';
  c.fillText("L O C K E D   I N", 512, 460);
  faceTex.needsUpdate = true;
}
drawFace();
if (document.fonts) {
  Promise.all([
    document.fonts.load('330px "Anton"'),
    document.fonts.load('600 54px "JetBrains Mono"'),
  ]).then(drawFace).catch(() => {});
}

// ---------- Shackle ----------
// Pivot sits on the left leg so the open shackle can swing around it.
const SH_R = 0.72, SH_T = 0.17, LEG_LEN = 1.05;
const shacklePivot = new THREE.Group();
shacklePivot.position.set(-SH_R, 0, 0);
lock.add(shacklePivot);
const shackle = new THREE.Group();
shackle.position.x = SH_R;
shacklePivot.add(shackle);

const arch = new THREE.Mesh(new THREE.TorusGeometry(SH_R, SH_T, 32, 96, Math.PI), chromeMat);
arch.position.y = BODY_H / 2 + LEG_LEN - 0.35;
shackle.add(arch);
const legGeo = new THREE.CylinderGeometry(SH_T, SH_T, LEG_LEN, 32);
const legL = new THREE.Mesh(legGeo, chromeMat);
const legR = new THREE.Mesh(legGeo, chromeMat);
legL.position.set(-SH_R, BODY_H / 2 + LEG_LEN / 2 - 0.35, 0);
legR.position.set(SH_R, BODY_H / 2 + LEG_LEN / 2 - 0.35, 0);
shackle.add(legL, legR);

const SHACKLE_OPEN_LIFT = 0.62;
const SHACKLE_OPEN_ROT = -0.85;

// ---------- Day ring (200 ticks) ----------
const RING_R = 3.25;
const tickGeo = new THREE.BoxGeometry(0.035, 0.22, 0.035);
const tickMat = new THREE.MeshBasicMaterial({ toneMapped: false });
const ticks = new THREE.InstancedMesh(tickGeo, tickMat, TOTAL);
const ring = new THREE.Group();
ring.add(ticks);
const RING_TILT = 1.0;
ring.rotation.x = RING_TILT;
root.add(ring);

const dummy = new THREE.Object3D();
const tickBase = [];
const COL_AHEAD = new THREE.Color(0x3a3a40);
const COL_MILE = new THREE.Color(0x8b877f);
const COL_DONE = EMBER.clone().multiplyScalar(1.6);
const COL_TODAY = new THREE.Color(1.6, 1.2, 1.0);
const tmpCol = new THREE.Color();

for (let i = 0; i < TOTAL; i++) {
  const a = (i / TOTAL) * Math.PI * 2 + Math.PI / 2;
  const milestone = (i + 1) % 50 === 0 || i === 0;
  tickBase.push({ a, milestone });
}

const Y_AXIS = new THREE.Vector3(0, 1, 0);
const radial = new THREE.Vector3();
function layoutTicks(intro = 1, sweep = -1, today = 0) {
  for (let i = 0; i < TOTAL; i++) {
    const { a, milestone } = tickBase[i];
    const appear = THREE.MathUtils.clamp((intro * 1.5 - (i / TOTAL) * 0.5) * 2 - 1, 0, 1);
    const r = RING_R + (1 - appear) * 1.5;
    radial.set(Math.cos(a), 0, -Math.sin(a));
    dummy.position.copy(radial).multiplyScalar(r);
    dummy.quaternion.setFromUnitVectors(Y_AXIS, radial);
    let s = milestone ? 2.1 : 1;
    // travelling sweep highlight
    let glow = 0;
    if (sweep >= 0) {
      const d = ((sweep - i) % TOTAL + TOTAL) % TOTAL;
      glow = Math.max(0, 1 - d / 14);
    }
    if (i + 1 === today) s *= 2.4;
    dummy.scale.set(1, Math.max(0.001, s * appear + glow * 0.8), 1);
    dummy.updateMatrix();
    ticks.setMatrixAt(i, dummy.matrix);

    if (i + 1 < today) tmpCol.copy(COL_DONE);
    else if (i + 1 === today) tmpCol.copy(COL_TODAY);
    else tmpCol.copy(milestone ? COL_MILE : COL_AHEAD);
    if (glow > 0 && i + 1 > today) tmpCol.lerp(COL_DONE, glow * 0.9);
    ticks.setColorAt(i, tmpCol);
  }
  ticks.instanceMatrix.needsUpdate = true;
  if (ticks.instanceColor) ticks.instanceColor.needsUpdate = true;
}

// Thin guide circle
const guide = new THREE.Mesh(
  new THREE.TorusGeometry(RING_R, 0.006, 8, 256),
  new THREE.MeshBasicMaterial({ color: 0xff4d1a, transparent: true, opacity: 0.25, toneMapped: false })
);
guide.rotation.x = Math.PI / 2;
ring.add(guide);

// ---------- Glow halo ----------
function radialTexture(inner = "rgba(255,77,26,0.55)", outer = "rgba(255,77,26,0)") {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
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
  map: radialTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55,
}));
halo.scale.set(9, 9, 1);
halo.position.z = -2.5;
root.add(halo);

// ---------- Embers ----------
const EMBERS = window.innerWidth < 700 ? 500 : 1100;
const ePos = new Float32Array(EMBERS * 3);
const eSpeed = new Float32Array(EMBERS);
for (let i = 0; i < EMBERS; i++) {
  ePos[i * 3] = (Math.random() - 0.5) * 22;
  ePos[i * 3 + 1] = (Math.random() - 0.5) * 14;
  ePos[i * 3 + 2] = (Math.random() - 0.5) * 12 - 2;
  eSpeed[i] = 0.12 + Math.random() * 0.4;
}
const eGeo = new THREE.BufferGeometry();
eGeo.setAttribute("position", new THREE.BufferAttribute(ePos, 3));
const embers = new THREE.Points(eGeo, new THREE.PointsMaterial({
  size: 0.05, map: radialTexture("rgba(255,170,110,1)", "rgba(255,77,26,0)"), transparent: true,
  depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffffff, opacity: 0.85, sizeAttenuation: true,
}));
scene.add(embers);

// ---------- Interaction state ----------
const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
window.addEventListener("pointermove", (e) => {
  mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
  mouse.ty = (e.clientY / window.innerHeight) * 2 - 1;
}, { passive: true });

let scrollT = 0;
function readScroll() {
  scrollT = window.scrollY / window.innerHeight;
}
window.addEventListener("scroll", readScroll, { passive: true });
readScroll();

function layout() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", layout);
layout();

// ---------- Animation ----------
const clock = new THREE.Clock();
let introT = 0;
let locked = false;
let clickFlash = 0;
const today = currentDay();
let lockAmt = 0;

const smooth = (a, b, x) => {
  const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

let running = true;
document.addEventListener("visibilitychange", () => {
  running = !document.hidden;
  if (running) { clock.getDelta(); loop(); }
});

function loop() {
  if (!running) return;
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  introT = Math.min(1, introT + dt * (reduceMotion ? 10 : 0.55));
  const introE = 1 - Math.pow(1 - introT, 3);

  mouse.x += (mouse.tx - mouse.x) * 0.05;
  mouse.y += (mouse.ty - mouse.y) * 0.05;

  const mobile = camera.aspect < 0.85;

  // Lock closes during the first screen of scrolling
  const targetLock = smooth(0.12, 0.8, scrollT);
  lockAmt += (targetLock - lockAmt) * 0.14;
  if (!locked && lockAmt > 0.96) { locked = true; clickFlash = 1; window.dispatchEvent(new Event("lock:click")); }
  if (locked && lockAmt < 0.6) locked = false;

  shackle.position.y = SHACKLE_OPEN_LIFT * (1 - lockAmt);
  shacklePivot.rotation.y = SHACKLE_OPEN_ROT * (1 - smooth(0.0, 0.55, lockAmt));

  // Position: hero → right side, later → centred & receding
  const heroX = mobile ? 1.15 : 2.7;
  const heroY = mobile ? 0.75 : -0.35;
  const p1 = smooth(0, 1.4, scrollT);
  root.position.x = THREE.MathUtils.lerp(heroX, 0, p1);
  root.position.y = THREE.MathUtils.lerp(heroY, 0.2, p1) + Math.sin(t * 0.8) * 0.06;
  root.position.z = THREE.MathUtils.lerp(0, -3.5, smooth(0.6, 2.5, scrollT)) + (1 - introE) * -6;
  const baseScale = mobile ? 0.55 : 0.9;
  root.scale.setScalar(baseScale * (0.6 + 0.4 * introE));

  // Rotation: slow idle + mouse + scroll spin
  const spin = reduceMotion ? 0 : scrollT * 0.9;
  lock.rotation.y = -0.45 + Math.sin(t * 0.35) * 0.18 + mouse.x * 0.35 + spin + (1 - introE) * -2.2;
  lock.rotation.x = 0.06 + mouse.y * 0.12;
  ring.rotation.y = reduceMotion ? 0 : -(t * 0.05 + scrollT * 0.4);
  ring.rotation.x = RING_TILT + mouse.y * 0.08;

  // Ring ticks: intro + travelling sweep
  const sweep = reduceMotion ? -1 : (t * 32) % TOTAL;
  layoutTicks(introE, sweep, today);

  // Click flash
  clickFlash = Math.max(0, clickFlash - dt * 1.8);
  emberMat.emissiveIntensity = 2.2 + clickFlash * 8 + Math.sin(t * 3) * 0.3;
  halo.material.opacity = 0.45 + clickFlash * 0.6;
  rim.intensity = 60 + clickFlash * 160;
  const shake = clickFlash * clickFlash * 0.05;
  camera.position.x = mouse.x * 0.35 + (Math.random() - 0.5) * shake;
  camera.position.y = 0.4 - mouse.y * 0.2 + (Math.random() - 0.5) * shake;
  camera.lookAt(0, 0, 0);

  // Embers drift upward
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

  // Fade the whole scene slightly once you're deep in content
  renderer.toneMappingExposure = 1.05 - smooth(1.5, 3.5, scrollT) * 0.35;

  renderer.render(scene, camera);
}

layoutTicks(0, -1, today);
renderer.render(scene, camera);
signalReady();
loop();
