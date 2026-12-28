// Warung Nusantara Live — overlay game 3D (Three.js)
import * as THREE from 'three';
import { sfx, onAudioState, unlockAudio } from './sfx.js';

const socket = io();
const params = new URLSearchParams(location.search);
const TTS = params.get('tts') !== '0';
let idVoice = null;
const VOICE_PREF = (params.get('voice') || '').toLowerCase();
function loadIdVoice() {
  if (!('speechSynthesis' in window)) return;
  const vs = speechSynthesis.getVoices();
  const idList = vs.filter((v) => v.lang.toLowerCase().startsWith('id') || /indonesia|ardi|gadis|andika|damayanti/i.test(v.name));
  idVoice = (VOICE_PREF && idList.find((v) => v.name.toLowerCase().includes(VOICE_PREF)))
    || idList.find((v) => /ardi/i.test(v.name))
    || idList.find((v) => /andika/i.test(v.name))
    || idList.find((v) => /google bahasa indonesia/i.test(v.name))
    || idList.find((v) => /gadis|damayanti/i.test(v.name))
    || idList[0]
    || null;
}
loadIdVoice();
if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = loadIdVoice;
const DEMO = params.get('demo') === '1';
const $ = (id) => document.getElementById(id);
const rp = (n) => 'Rp' + Math.round(n).toLocaleString('id-ID');
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

try { await Promise.race([document.fonts.load('800 48px "Baloo 2"'), new Promise((r) => setTimeout(r, 1500))]); } catch {}

// ============================== RENDERER & SCENE ==============================
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
$('scene').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = gradientTexture(['#140a33', '#3d1a5c', '#b8466b', '#ff9a5a']);
scene.fog = new THREE.Fog(0x3d1f55, 16, 42);
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 120);

function layout() {
  const w = innerWidth, h = innerHeight, a = w / h;
  renderer.setSize(w, h);
  camera.aspect = a;
  if (a < 0.8) { camera.fov = 56; camera.position.set(0, 5.4, 13.8); camera.lookAt(0, 0.95, 0.6); }
  else { camera.fov = 38; camera.position.set(0, 3.4, 10); camera.lookAt(0, 1.6, 0); }
  camera.updateProjectionMatrix();
}
addEventListener('resize', layout);
layout();

function gradientTexture(stops) {
  const c = document.createElement('canvas'); c.width = 2; c.height = 256;
  const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 256);
  stops.forEach((s, i) => gr.addColorStop(i / (stops.length - 1), s));
  g.fillStyle = gr; g.fillRect(0, 0, 2, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------- helpers ----------
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o });
function mesh(geo, material, x = 0, y = 0, z = 0, parent = scene) {
  const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
function canvasTex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }

const avatarCache = new Map();
function makeAvatarSprite(url) {
  if (!url) return null;
  let tex = avatarCache.get(url);
  if (!tex) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    tex = canvasTex(c);
    avatarCache.set(url, tex);
    const img = new Image(); img.crossOrigin = 'anonymous';
    img.onload = () => {
      g.clearRect(0, 0, 128, 128);
      g.save(); g.beginPath(); g.arc(64, 64, 58, 0, Math.PI * 2); g.clip();
      g.drawImage(img, 6, 6, 116, 116); g.restore();
      g.lineWidth = 8; g.strokeStyle = '#ffd166'; g.beginPath(); g.arc(64, 64, 58, 0, Math.PI * 2); g.stroke();
      tex.needsUpdate = true;
    };
    img.src = url;
  }
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.setScalar(0.42); sp.renderOrder = 12;
  return sp;
}
/** Sprite teks (nama penonton, angka melayang, dll). */
function makeLabel(text, { size = 46, color = '#fff', bg = 'rgba(20,10,5,.72)', height = 0.3, stroke = null } = {}) {
  const c = document.createElement('canvas'); const g = c.getContext('2d');
  const font = `800 ${size}px "Baloo 2", system-ui, sans-serif`;
  g.font = font; const pad = size * 0.45;
  const w = Math.ceil(g.measureText(text).width + pad * 2), h = Math.ceil(size * 1.35);
  c.width = w; c.height = h; g.font = font;
  if (bg) { g.fillStyle = bg; roundRect(g, 0, 0, w, h, h / 2); g.fill(); }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (stroke) { g.lineWidth = size * 0.18; g.strokeStyle = stroke; g.strokeText(text, w / 2, h / 2 + 2); }
  g.fillStyle = color; g.fillText(text, w / 2, h / 2 + 2);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(c), transparent: true, depthWrite: false }));
  sp.scale.set((height * w) / h, height, 1); sp.renderOrder = 10;
  return sp;
}

// ============================== LIGHTING ==============================
scene.add(new THREE.HemisphereLight(0x9a7cff, 0x3a2418, 1.1));
const moonLight = new THREE.DirectionalLight(0xffd2a8, 1.4);
moonLight.position.set(-6, 10, 8); moonLight.castShadow = true;
moonLight.shadow.mapSize.set(1024, 1024);
Object.assign(moonLight.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 });
scene.add(moonLight);
const lampLight = new THREE.PointLight(0xffb45e, 18, 9, 1.6); lampLight.position.set(0, 3.0, 0.4); scene.add(lampLight);
const fireLight = new THREE.PointLight(0xff6a00, 6, 4, 2); fireLight.position.set(0.8, 1.9, 0.1); scene.add(fireLight);

// ============================== WORLD ==============================
mesh(new THREE.PlaneGeometry(80, 60), mat(0x3a3142, { roughness: 0.95 }), 0, 0, 0).rotation.x = -Math.PI / 2;
mesh(new THREE.BoxGeometry(80, 0.2, 4), mat(0x6d6275), 0, 0.1, -5.5); // trotoar
for (let i = -10; i <= 10; i++) mesh(new THREE.BoxGeometry(1.4, 0.02, 0.18), mat(0xf1e6c8), i * 3.2, 0.01, 5.2); // marka jalan

// Gedung latar dengan jendela menyala
function windowTexture(cols, rows) {
  const c = document.createElement('canvas'); c.width = cols * 16; c.height = rows * 20;
  const g = c.getContext('2d'); g.fillStyle = '#1b1430'; g.fillRect(0, 0, c.width, c.height);
  for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) {
    if (Math.random() < 0.45) { g.fillStyle = pick(['#ffd27a', '#ffb347', '#fff1c1', '#9ad0ff']); g.fillRect(x * 16 + 4, y * 20 + 5, 8, 10); }
  }
  return canvasTex(c);
}
for (let i = 0; i < 16; i++) {
  const w = rand(2.5, 4.5), h = rand(5, 12), x = -22 + i * 3 + rand(-0.5, 0.5);
  const tex = windowTexture(Math.round(w * 2), Math.round(h * 1.5));
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 3), new THREE.MeshStandardMaterial({ color: 0x2a2140, map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.9 }));
  b.position.set(x, h / 2, rand(-14, -11)); scene.add(b);
}
// bintang & bulan
{
  const g = new THREE.BufferGeometry(); const p = [];
  for (let i = 0; i < 300; i++) p.push(rand(-50, 50), rand(12, 40), rand(-40, -25));
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.15, fog: false })));
  const moon = new THREE.Mesh(new THREE.SphereGeometry(1.6, 24, 16), new THREE.MeshBasicMaterial({ color: 0xfff3c4, fog: false }));
  moon.position.set(-11, 15, -30); scene.add(moon);
}
// pohon
for (const x of [-6.5, 6.8]) {
  mesh(new THREE.CylinderGeometry(0.18, 0.25, 2.2), mat(0x5b3a1e), x, 1.1, -3.2);
  for (let k = 0; k < 3; k++) mesh(new THREE.SphereGeometry(1.1 - k * 0.2, 10, 8), mat(0x2f6b3a), x + rand(-0.3, 0.3), 2.6 + k * 0.7, -3.2);
}
// lampu gantung warna-warni (string lights)
const bulbs = [];
function stringLights(x1, x2, y, z, sag, n) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = x1 + (x2 - x1) * t, yy = y - sag * 4 * t * (1 - t);
    pts.push(new THREE.Vector3(x, yy, z));
    if (i % 2 === 0) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), new THREE.MeshBasicMaterial({ color: pick([0xffd166, 0xff6b6b, 0x06d6a0, 0x4cc9f0, 0xf72585]) }));
      b.position.set(x, yy - 0.08, z); scene.add(b); bulbs.push(b);
    }
  }
  scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x222222 })));
}
mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.6), mat(0x444444), -5.5, 2.3, -1.8);
mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.6), mat(0x444444), 5.5, 2.3, -1.8);
stringLights(-5.5, 5.5, 4.5, -1.8, 0.7, 40);

// lapak lain di kejauhan
function smallStall(x, z, color) {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  mesh(new THREE.BoxGeometry(2, 1, 1), mat(color), 0, 0.5, 0, g);
  for (const sx of [-0.9, 0.9]) mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.4), mat(0x888888), sx, 1.7, 0.3, g);
  mesh(new THREE.BoxGeometry(2.3, 0.08, 1.4), mat(pick([0xffbe0b, 0x3a86ff, 0x8338ec])), 0, 2.4, 0.2, g).rotation.x = 0.2;
  const l = new THREE.Mesh(new THREE.SphereGeometry(0.1), new THREE.MeshBasicMaterial({ color: 0xfff1c1 })); l.position.set(0, 2.2, 0.3); g.add(l);
}
smallStall(-4.6, -4, 0x6a4c93); smallStall(4.8, -4.2, 0x1982c4);

// ============================== WARUNG BESAR NUSANTARA ==============================
const cart = new THREE.Group(); scene.add(cart);
const teal = mat(0x1f8a7a), wood = mat(0x9c6b3c), woodLight = mat(0xd4a373), red = mat(0xe63946), white = mat(0xfff7e6);
mesh(new THREE.BoxGeometry(4.8, 1.05, 1.4), teal, 0, 0.95, 0, cart);
for (const y of [0.45, 1.45]) mesh(new THREE.BoxGeometry(4.95, 0.1, 1.48), wood, 0, y, 0, cart);
mesh(new THREE.BoxGeometry(5.1, 0.08, 1.68), woodLight, 0, 1.53, 0.05, cart);
for (const x of [-1.7, 1.7]) {
  const wheel = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 24), mat(0x3d2b1f), x, 0.42, 0.77, cart); wheel.rotation.x = Math.PI / 2;
  mesh(new THREE.TorusGeometry(0.4, 0.05, 8, 24), mat(0xe9c46a, { metalness: 0.4 }), x, 0.42, 0.83, cart);
  for (let k = 0; k < 4; k++) { const sp = mesh(new THREE.BoxGeometry(0.06, 0.78, 0.04), mat(0xe9c46a), x, 0.42, 0.84, cart); sp.rotation.z = (k * Math.PI) / 4; }
}
// papan nama besar
{
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#fff1d0'; roundRect(g, 8, 8, 1008, 240, 40); g.fill();
  g.lineWidth = 12; g.strokeStyle = '#e63946'; g.stroke();
  g.font = '800 98px "Baloo 2", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#e63946'; g.fillText('WARUNG NUSANTARA', 512, 108, 940);
  g.font = '700 50px "Baloo 2", sans-serif'; g.fillStyle = '#1f8a7a'; g.fillText('Kuliner 34 Provinsi • Live!', 512, 198);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.72), new THREE.MeshStandardMaterial({ map: canvasTex(c), roughness: 0.6 }));
  sign.position.set(0, 0.95, 0.71); cart.add(sign);
}
// etalase kaca besar berisi gorengan & lauk
mesh(new THREE.BoxGeometry(1.55, 0.68, 0.8), new THREE.MeshStandardMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0.25, roughness: 0.05 }), -1.45, 1.9, 0.1, cart).castShadow = false;
for (let i = 0; i < 12; i++) mesh(new THREE.SphereGeometry(0.09, 8, 6), mat(pick([0xe0a339, 0xc9822e, 0xf2c14e])), -1.95 + (i % 6) * 0.2, 1.66, -0.05 + Math.floor(i / 6) * 0.28, cart).scale.y = 0.6;
// kompor ganda + wajan utama + wajan kedua
mesh(new THREE.BoxGeometry(1.45, 0.22, 0.78), mat(0x2b2b2b, { metalness: 0.5 }), 0.75, 1.68, 0, cart);
const wok = new THREE.Group(); wok.position.set(0.45, 1.98, 0); cart.add(wok);
mesh(new THREE.SphereGeometry(0.38, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.8, roughness: 0.35, side: THREE.DoubleSide }), 0, 0.12, 0, wok);
mesh(new THREE.BoxGeometry(0.4, 0.05, 0.06), mat(0x5b3a1e), 0.55, 0.12, 0, wok);
const wokFood = mesh(new THREE.SphereGeometry(0.26, 16, 8), mat(0xc8792b), 0, -0.08, 0, wok); wokFood.scale.y = 0.35; wokFood.visible = false;
const flames = [];
for (let i = 0; i < 6; i++) {
  const f = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.25, 8), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffa200 : 0xff4d00, transparent: true, opacity: 0.9 }));
  const a = (i / 6) * Math.PI * 2; f.position.set(0.45 + Math.cos(a) * 0.15, 1.86, Math.sin(a) * 0.15); cart.add(f); flames.push(f);
}
// panci kuah besar + panci kedua
mesh(new THREE.CylinderGeometry(0.34, 0.3, 0.48, 20), mat(0xc0c0c0, { metalness: 0.8, roughness: 0.3 }), 1.32, 1.8, -0.08, cart);
mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.02, 20), mat(0xa0522d), 1.32, 2.02, -0.08, cart);
mesh(new THREE.CylinderGeometry(0.28, 0.25, 0.4, 20), mat(0xd0d0d0, { metalness: 0.8, roughness: 0.3 }), 1.98, 1.76, -0.08, cart);
mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.02, 20), mat(0xf0c419), 1.98, 1.94, -0.08, cart);
// tiang & atap belang lebar (14 bilah)
for (const [x, z] of [[-2.35, 0.65], [2.35, 0.65], [-2.35, -0.65], [2.35, -0.65], [0, -0.65]]) mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.1), wood, x, 2.58, z, cart);
const roof = new THREE.Group(); roof.position.set(0, 3.68, 0.05); roof.rotation.x = 0.22; cart.add(roof);
for (let i = 0; i < 14; i++) mesh(new THREE.BoxGeometry(0.38, 0.07, 2.1), i % 2 ? white : red, -2.47 + i * 0.38, 0, 0, roof);
for (let i = 0; i < 14; i++) {
  const sc = mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.06, 16, 1, false, 0, Math.PI), i % 2 ? white : red, -2.47 + i * 0.38, -0.02, 1.05, roof);
  sc.rotation.set(Math.PI / 2, 0, Math.PI / 2);
}
for (const lx of [-1.4, 0, 1.4]) {
  const l = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff1c1 }));
  l.position.set(lx, 3.35, 0.35); cart.add(l);
}
// 3 Kursi Khusus Top 3 Pemberi Gift (sejajar, jenis kursi berbeda, tanpa meja kecil)
const VIP_CHAIR_CFG = [
  { rank: 1, medal: '🥇', x: -2.55, z: 2.35, rot: 0.35, color: 0xffd166, bg: 'rgba(180,120,0,.94)', type: 'throne' },
  { rank: 2, medal: '🥈', x: 2.55, z: 2.35, rot: -0.35, color: 0x90caf9, bg: 'rgba(70,95,130,.92)', type: 'sofa' },
  { rank: 3, medal: '🥉', x: 2.7, z: 1.0, rot: -0.55, color: 0xcd7f32, bg: 'rgba(120,65,25,.92)', type: 'wood' },
];
const vipChairs = VIP_CHAIR_CFG.map((cfg) => {
  const g = new THREE.Group(); g.position.set(cfg.x, 0, cfg.z); g.rotation.y = cfg.rot; scene.add(g);
  if (cfg.type === 'throne') {
    // Juara 1: Kursi Kerajaan Megah (panggung 2 tingkat, karpet beludru, pilar emas, mahkota permata)
    const gold = mat(0xffd166, { metalness: 0.78, roughness: 0.2 }), velvet = mat(0xa80e24, { roughness: 0.55 }), gem = mat(0x00d4ff, { emissive: 0x0055aa, metalness: 0.3 });
    mesh(new THREE.CylinderGeometry(0.68, 0.72, 0.06, 28), mat(0x6e0a18), 0, 0.03, 0, g); // panggung bawah
    mesh(new THREE.CylinderGeometry(0.56, 0.58, 0.06, 28), gold, 0, 0.08, 0, g); // list emas
    mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.02, 24), velvet, 0, 0.115, 0, g); // karpet tahta
    mesh(new THREE.BoxGeometry(0.76, 0.12, 0.62), gold, 0, 0.38, 0, g); // alas tahta
    mesh(new THREE.BoxGeometry(0.68, 0.14, 0.56), velvet, 0, 0.49, 0.01, g); // bantalan empuk beludru
    mesh(new THREE.BoxGeometry(0.74, 1.08, 0.1), gold, 0, 0.98, -0.27, g); // sandaran utama emas
    mesh(new THREE.BoxGeometry(0.58, 0.92, 0.06), velvet, 0, 0.98, -0.23, g); // beludru punggung
    // Pilar kiri-kanan sandaran dengan bola emas di puncak
    for (const sx of [-0.39, 0.39]) {
      mesh(new THREE.CylinderGeometry(0.055, 0.065, 1.18, 12), gold, sx, 1.0, -0.26, g);
      mesh(new THREE.SphereGeometry(0.08, 12, 10), gold, sx, 1.62, -0.26, g);
      mesh(new THREE.BoxGeometry(0.1, 0.28, 0.54), gold, sx * 0.92, 0.58, 0, g); // sandaran tangan
      mesh(new THREE.SphereGeometry(0.065, 10, 8), gold, sx * 0.92, 0.72, 0.25, g); // ujung sandaran tangan
      mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.32), gold, sx * 0.85, 0.22, 0.22, g);
      mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.32), gold, sx * 0.85, 0.22, -0.22, g);
    }
    // Mahkota kerajaan besar + permata di puncak tahta
    mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.22, 7), gold, 0, 1.62, -0.26, g);
    mesh(new THREE.SphereGeometry(0.06, 10, 8), gem, 0, 1.63, -0.13, g);
    mesh(new THREE.SphereGeometry(0.05, 10, 8), mat(0xff2a6d, { emissive: 0x880022 }), -0.13, 1.61, -0.16, g);
    mesh(new THREE.SphereGeometry(0.05, 10, 8), mat(0xff2a6d, { emissive: 0x880022 }), 0.13, 1.61, -0.16, g);
  } else if (cfg.type === 'sofa') {
    const fabric = mat(0x3b6ea5, { roughness: 0.85 }), silver = mat(0xdbe4ee, { metalness: 0.4 });
    mesh(new THREE.BoxGeometry(0.9, 0.03, 0.8), mat(0x28384d), 0, 0.015, 0, g);
    mesh(new THREE.BoxGeometry(0.72, 0.22, 0.58), fabric, 0, 0.32, 0, g);
    mesh(new THREE.BoxGeometry(0.72, 0.46, 0.15), fabric, 0, 0.6, -0.22, g);
    for (const sx of [-0.36, 0.36]) mesh(new THREE.CapsuleGeometry(0.08, 0.42, 4, 8), silver, sx, 0.46, 0, g).rotation.x = Math.PI / 2;
    for (const [lx, lz] of [[-0.28, -0.2], [0.28, -0.2], [-0.28, 0.2], [0.28, 0.2]]) mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.22), mat(0x4a321f), lx, 0.11, lz, g);
  } else {
    const dkWood = mat(0x7f4f24, { roughness: 0.7 }), bronze = mat(0xcd7f32, { metalness: 0.35 });
    mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.03, 20), mat(0x5c3a21), 0, 0.015, 0, g);
    mesh(new THREE.BoxGeometry(0.48, 0.06, 0.46), dkWood, 0, 0.44, 0, g);
    mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.05, 16), bronze, 0, 0.49, 0, g);
    for (const sx of [-0.2, 0.2]) mesh(new THREE.BoxGeometry(0.055, 0.54, 0.055), dkWood, sx, 0.72, -0.2, g);
    mesh(new THREE.BoxGeometry(0.46, 0.11, 0.05), dkWood, 0, 0.92, -0.2, g);
    mesh(new THREE.BoxGeometry(0.46, 0.07, 0.05), dkWood, 0, 0.72, -0.2, g);
    for (const [lx, lz] of [[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.18], [0.19, 0.18]]) mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.42), dkWood, lx, 0.21, lz, g);
  }
  const occupant = new THREE.Group(); g.add(occupant);
  return { ...cfg, group: g, occupant };
});

// ============================== PANGGUNG FULL-SCREEN MAKAN SULTAN ==============================
const eatStage = new THREE.Group(); eatStage.position.set(0, 42, 0); eatStage.visible = false; scene.add(eatStage);
const eatSpot = new THREE.PointLight(0xffe0a3, 24, 12, 1.4); eatSpot.position.set(0, 3.2, 2.5); eatStage.add(eatSpot);
mesh(new THREE.CylinderGeometry(2.6, 2.8, 0.1, 32), mat(0x521528), 0, 0, 0, eatStage);
mesh(new THREE.BoxGeometry(2.4, 0.12, 1.25), woodLight, 0, 0.85, 0.85, eatStage);
mesh(new THREE.BoxGeometry(2.2, 0.82, 1.05), mat(0x8a0e1e), 0, 0.42, 0.85, eatStage);
const eatBody = new THREE.Group(); eatBody.position.set(0, 0.25, -0.15); eatStage.add(eatBody);
mesh(new THREE.CapsuleGeometry(0.48, 0.75, 4, 14), mat(0xffbe0b, { metalness: 0.25 }), 0, 0.85, 0, eatBody);
const eatHead = new THREE.Group(); eatHead.position.set(0, 1.72, 0); eatBody.add(eatHead);
mesh(new THREE.SphereGeometry(0.46, 24, 16), mat(0xe0ac69), 0, 0, 0, eatHead);
mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.24, 6), mat(0xffd166, { metalness: 0.65 }), 0, 0.46, 0, eatHead);
for (const x of [-0.15, 0.15]) {
  mesh(new THREE.SphereGeometry(0.065, 10, 8), white, x, 0.06, 0.4, eatHead);
  mesh(new THREE.SphereGeometry(0.038, 8, 6), mat(0x111111), x, 0.06, 0.45, eatHead);
}
for (const x of [-0.28, 0.28]) mesh(new THREE.SphereGeometry(0.075, 8, 6), mat(0xff6b6b), x, -0.07, 0.36, eatHead);
const eatMouth = mesh(new THREE.SphereGeometry(0.09, 12, 8), mat(0x7a1f1f), 0, -0.16, 0.4, eatHead); eatMouth.scale.set(1.3, 0.4, 0.6);
const eatArmR = new THREE.Group(); eatArmR.position.set(0.54, 1.15, 0.15); eatBody.add(eatArmR);
mesh(new THREE.CapsuleGeometry(0.12, 0.5, 4, 8), mat(0xffbe0b), 0, -0.26, 0.16, eatArmR).rotation.x = -0.65;
mesh(new THREE.SphereGeometry(0.12, 10, 8), mat(0xe0ac69), 0, -0.45, 0.36, eatArmR);
mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.42), mat(0xe0e0e0, { metalness: 0.85 }), 0, -0.42, 0.54, eatArmR).rotation.x = Math.PI / 2.3;
const eatArmL = new THREE.Group(); eatArmL.position.set(-0.54, 1.15, 0.15); eatBody.add(eatArmL);
mesh(new THREE.CapsuleGeometry(0.12, 0.5, 4, 8), mat(0xffbe0b), 0, -0.26, 0.16, eatArmL).rotation.x = -0.65;
mesh(new THREE.SphereGeometry(0.12, 10, 8), mat(0xe0ac69), 0, -0.45, 0.36, eatArmL);
const eatFoodSlot = new THREE.Group(); eatFoodSlot.position.set(0, 0.92, 0.82); eatStage.add(eatFoodSlot);

let eatCutscene = null;
const vipEatPending = new Set();
function startFullEatCutscene(name, items, avatar = '') {
  const list = (Array.isArray(items) ? items : [items]).filter(Boolean).slice(0, 4);
  while (eatFoodSlot.children.length) {
    const m = eatFoodSlot.children[0]; eatFoodSlot.remove(m);
    m.traverse?.((o) => { o.geometry?.dispose?.(); if (o.material) o.material.dispose(); });
  }
  const baseScale = list.length === 1 ? 1.9 : (list.length === 2 ? 1.45 : 1.15);
  const gap = list.length === 2 ? 0.85 : 0.62;
  list.forEach((it, i) => {
    const food = makeFood(it);
    food.position.set((i - (list.length - 1) / 2) * gap, 0, list.length > 2 && (i % 2) ? 0.16 : 0);
    food.scale.setScalar(baseScale);
    food.userData.baseScale = baseScale;
    eatFoodSlot.add(food);
  });
  eatStage.visible = true;
  eatCutscene = { left: 5.5, age: 0, items: list };
  const ebAva = $('eb-avatar');
  if (avatar) { ebAva.src = avatar; ebAva.classList.remove('hidden'); } else { ebAva.classList.add('hidden'); }
  $('eb-name').textContent = name;
  $('eb-food').textContent = `😋 Lagi Menikmati ${list.map((m) => `${m.emoji} ${m.name}`).join(' + ')}!`;
  $('eat-banner').classList.remove('hidden');
  $('hud').classList.add('cutscene');
}

// ============================== PENJUAL ==============================
const seller = new THREE.Group(); seller.position.set(0.15, 0, -0.95); scene.add(seller);
const skin = mat(0xb87a4b), shirt = mat(0xf4a261), apron = mat(0xffffff);
const torso = mesh(new THREE.CylinderGeometry(0.42, 0.52, 1.15, 16), shirt, 0, 1.7, 0, seller);
mesh(new THREE.BoxGeometry(0.62, 0.8, 0.05), apron, 0, 1.65, 0.47, seller).rotation.x = -0.08;
const head = new THREE.Group(); head.position.set(0, 2.62, 0); seller.add(head);
mesh(new THREE.SphereGeometry(0.4, 24, 16), skin, 0, 0, 0, head);
mesh(new THREE.CylinderGeometry(0.31, 0.33, 0.24, 20), mat(0x111111), 0, 0.33, 0, head); // peci
for (const x of [-0.14, 0.14]) {
  mesh(new THREE.SphereGeometry(0.06, 10, 8), mat(0xffffff), x, 0.06, 0.35, head);
  mesh(new THREE.SphereGeometry(0.035, 8, 6), mat(0x111111), x, 0.06, 0.4, head);
}
mesh(new THREE.BoxGeometry(0.26, 0.05, 0.05), mat(0x1a1a1a), 0, -0.08, 0.38, head); // kumis
const mouth = mesh(new THREE.SphereGeometry(0.07, 12, 8), mat(0x7a1f1f), 0, -0.18, 0.35, head); mouth.scale.set(1.4, 0.4, 0.6);
for (const x of [-0.25, 0.25]) mesh(new THREE.SphereGeometry(0.06, 8, 6), mat(0xe76f51), x, -0.08, 0.3, head); // pipi
function arm(side) {
  const pivot = new THREE.Group(); pivot.position.set(side * 0.5, 2.15, 0); seller.add(pivot);
  mesh(new THREE.CapsuleGeometry(0.11, 0.55, 4, 8), shirt, 0, -0.35, 0, pivot);
  mesh(new THREE.SphereGeometry(0.11, 10, 8), skin, 0, -0.72, 0, pivot);
  return pivot;
}
const armR = arm(1), armL = arm(-1);
const spatula = new THREE.Group(); spatula.position.set(0, -0.75, 0.05); armR.add(spatula);
mesh(new THREE.BoxGeometry(0.04, 0.5, 0.04), mat(0x5b3a1e), 0, -0.2, 0, spatula);
mesh(new THREE.BoxGeometry(0.16, 0.14, 0.02), mat(0xcccccc, { metalness: 0.8 }), 0, -0.48, 0, spatula);
const sellerHeadWorld = new THREE.Vector3();

// ============================== PARTIKEL ==============================
const particles = [];
function dotTexture(color, shape = 'circle') {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  if (shape === 'heart') {
    g.fillStyle = color; g.beginPath(); g.moveTo(32, 56);
    g.bezierCurveTo(-8, 28, 14, -4, 32, 18); g.bezierCurveTo(50, -4, 72, 28, 32, 56); g.fill();
  } else {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  }
  return canvasTex(c);
}
const TEX = { steam: dotTexture('rgba(255,255,255,.55)'), heart: dotTexture('#ff3d6e', 'heart'), coin: dotTexture('#ffd166'), spark: dotTexture('#ffb703') };
function spawnSprite(tex, pos, vel, { life = 1.5, size = 0.3, grow = 0, gravity = 0, opacity = 1 } = {}) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity }));
  sp.position.copy(pos); sp.scale.setScalar(size); scene.add(sp);
  particles.push({ obj: sp, vel, life, max: life, size, grow, gravity, opacity });
}
function spawnObj(obj, vel, { life = 2, gravity = -6, spin = 4 } = {}) {
  scene.add(obj); particles.push({ obj, vel, life, max: life, gravity, spin, isMesh: true });
}
function fireworks(bursts = 4) {
  for (let b = 0; b < bursts; b++) {
    setTimeout(() => {
      const cx = rand(-3.5, 3.5), cy = rand(4.5, 7.2), cz = rand(-3, -1);
      const col = pick([0xff006e, 0xffbe0b, 0x06d6a0, 0x4cc9f0, 0xf72585]);
      for (let i = 0; i < 28; i++) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), new THREE.MeshBasicMaterial({ color: col }));
        m.position.set(cx, cy, cz);
        const a = Math.random() * Math.PI * 2, el = rand(-1, 1), sp = rand(2.5, 5.5);
        spawnObj(m, new THREE.Vector3(Math.cos(a) * sp, Math.sin(a) * sp + el * 2, rand(-1.5, 1.5)), { life: 1.5, gravity: -3.5 });
      }
    }, b * 350);
  }
}
function triggerFever(reason) {
  feverBoost = Math.max(feverBoost, 15);
  toast(`🎆 ${reason} PESTA KEMBANG API x5 🔥`);
  chatMsg(`<b>🎆 ${esc(reason)}</b> Pesta Kembang Api & Masak x5 selama 15 detik!`, 'event');
  say(`Wih mantap! ${reason} Kompor langsung Pesta Kembang Api kecepatan lima kali lipat!`, '', '', true);
  fireworks(5); confetti(80); sfx.gift(true); cheer = 3.0;
}
function confetti(n = 60) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.16), new THREE.MeshBasicMaterial({ color: pick([0xff006e, 0xffbe0b, 0x3a86ff, 0x06d6a0, 0xffffff]), side: THREE.DoubleSide }));
    m.position.set(rand(-1, 1), 3.6, rand(-0.5, 1));
    spawnObj(m, new THREE.Vector3(rand(-4, 4), rand(3, 7), rand(-1, 3)), { life: 3, gravity: -5 });
  }
}
function floatText(text, pos, color = '#ffd166') {
  const l = makeLabel(text, { color, bg: null, stroke: '#3a1d0e', height: 0.42 });
  l.position.copy(pos); scene.add(l);
  particles.push({ obj: l, vel: new THREE.Vector3(0, 0.9, 0), life: 1.8, max: 1.8, label: true });
}
function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]; p.life -= dt;
    if (p.life <= 0) { scene.remove(p.obj); p.obj.material?.map?.dispose?.(); p.obj.material?.dispose?.(); p.obj.geometry?.dispose?.(); particles.splice(i, 1); continue; }
    if (p.gravity) p.vel.y += p.gravity * dt;
    p.obj.position.addScaledVector(p.vel, dt);
    const k = p.life / p.max;
    if (p.isMesh) { p.obj.rotation.x += p.spin * dt; p.obj.rotation.y += p.spin * 0.7 * dt; }
    else if (p.label) p.obj.material.opacity = Math.min(1, k * 2);
    else { p.obj.material.opacity = p.opacity * k; if (p.grow) p.obj.scale.setScalar(p.size + p.grow * (1 - k)); }
  }
}

// ============================== MAKANAN 3D ==============================
const DRINKS = new Set(['esteh', 'cendol']);
const BOWLS = new Set(['bakso', 'mieayam', 'mieaceh', 'soto', 'sotobanjar', 'rawon', 'cotomakassar', 'seblak', 'tinutuan', 'papeda']);
function makeFood(item) {
  const g = new THREE.Group();
  const id = item.id;
  if (DRINKS.has(id)) {
    const glass = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.32, roughness: 0.1 });
    mesh(new THREE.CylinderGeometry(0.14, 0.105, 0.42, 16), glass, 0, 0.21, 0, g);
    if (id === 'cendol') {
      mesh(new THREE.CylinderGeometry(0.1, 0.095, 0.08, 14), mat(0x5c2c16), 0, 0.06, 0, g);
      mesh(new THREE.CylinderGeometry(0.115, 0.102, 0.14, 14), mat(0x4caf50), 0, 0.17, 0, g);
      mesh(new THREE.CylinderGeometry(0.125, 0.115, 0.08, 14), mat(0xfff8ea), 0, 0.28, 0, g);
    } else {
      mesh(new THREE.CylinderGeometry(0.12, 0.095, 0.3, 16), mat(0xb5531a, { transparent: true, opacity: 0.88 }), 0, 0.16, 0, g);
      for (const [ix, iz] of [[-0.04, 0.03], [0.04, -0.03]]) mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), mat(0xe6f7ff), ix, 0.31, iz, g).rotation.set(0.3, 0.5, 0.2);
    }
    mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.48), red, 0.05, 0.36, 0, g).rotation.z = 0.22;
  } else if (BOWLS.has(id)) {
    mesh(new THREE.CylinderGeometry(0.28, 0.16, 0.18, 20), white, 0, 0.09, 0, g);
    mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.02, 20), mat(item.color), 0, 0.15, 0, g);
    if (id === 'bakso') {
      for (const [bx, bz] of [[-0.08, 0.04], [0.08, 0.04], [0, -0.08]]) mesh(new THREE.SphereGeometry(0.075, 12, 8), mat(0x7c6f64), bx, 0.19, bz, g);
      mesh(new THREE.TorusGeometry(0.11, 0.022, 6, 16), mat(0xf6d365), 0, 0.16, 0.02, g).rotation.x = Math.PI / 2;
    } else if (id === 'mieayam' || id === 'mieaceh') {
      const m = mesh(new THREE.SphereGeometry(0.17, 14, 8), mat(id === 'mieaceh' ? 0xd94e28 : 0xf4c430), 0, 0.14, 0, g); m.scale.y = 0.45;
      mesh(new THREE.SphereGeometry(0.055, 8, 6), mat(0x4caf50), -0.09, 0.2, 0.05, g);
      for (const z of [-0.02, 0.03]) { const cs = mesh(new THREE.CylinderGeometry(0.009, 0.007, 0.36), mat(0x8d5524), 0.15, 0.26, z, g); cs.rotation.z = -0.65; }
    } else if (id === 'seblak') {
      for (let i = 0; i < 4; i++) mesh(new THREE.TorusGeometry(0.05, 0.018, 6, 10), mat(0xffbe0b), (i - 1.5) * 0.07, 0.17, (i % 2 ? 0.06 : -0.06), g).rotation.x = Math.PI / 2;
      mesh(new THREE.SphereGeometry(0.045, 8, 6), mat(0xff1e1e), 0, 0.19, 0, g);
    } else {
      mesh(new THREE.SphereGeometry(0.065, 10, 8), white, -0.06, 0.17, 0.04, g).scale.set(1.2, 0.5, 0.9);
      mesh(new THREE.SphereGeometry(0.04, 8, 6), mat(0xffb703), -0.06, 0.19, 0.04, g);
      mesh(new THREE.SphereGeometry(0.055, 8, 6), mat(0x4caf50), 0.09, 0.18, -0.03, g);
    }
  } else {
    mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.05, 20), white, 0, 0.03, 0, g);
    if (id === 'sate') {
      mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.015, 16), mat(0x6b3a1c), 0, 0.06, 0, g);
      for (let k = -1.5; k <= 1.5; k++) {
        const sk = new THREE.Group(); sk.position.set(0, 0.09, k * 0.075); sk.rotation.y = 0.15; g.add(sk);
        mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.44), woodLight, 0, 0, 0, sk).rotation.z = Math.PI / 2;
        for (const ox of [-0.08, 0, 0.08]) mesh(new THREE.SphereGeometry(0.038, 8, 6), mat(0x7a3b1d), ox, 0.01, 0, sk);
      }
    } else if (id === 'nasgor') {
      const m = mesh(new THREE.SphereGeometry(0.2, 16, 10), mat(item.color), 0, 0.07, 0, g); m.scale.y = 0.55;
      mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.02, 14), white, 0.02, 0.17, 0.02, g);
      mesh(new THREE.SphereGeometry(0.045, 10, 8), mat(0xffbe0b), 0.02, 0.185, 0.02, g).scale.y = 0.6;
      mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 10), mat(0x4caf50), -0.14, 0.08, 0.1, g);
    } else if (id === 'martabak' || id === 'bika') {
      mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.09, 18), mat(item.color), 0, 0.09, 0, g);
      for (const [cx, cz] of [[-0.07, 0.04], [0.06, -0.05], [0, 0.07], [0.07, 0.05]]) mesh(new THREE.BoxGeometry(0.04, 0.02, 0.04), mat(id === 'martabak' ? 0x3b1f0e : 0xffe066), cx, 0.14, cz, g);
    } else if (id === 'lele') {
      const fish = mesh(new THREE.CapsuleGeometry(0.065, 0.24, 4, 10), mat(0x9e5418), 0, 0.1, 0, g); fish.rotation.set(0, 0.3, Math.PI / 2);
      mesh(new THREE.ConeGeometry(0.07, 0.1, 4), mat(0x9e5418), 0.2, 0.1, -0.06, g).rotation.z = Math.PI / 2;
      mesh(new THREE.SphereGeometry(0.05, 8, 6), mat(0xe63946), -0.1, 0.09, 0.12, g);
    } else if (id === 'betutu' || id === 'taliwang') {
      const body = mesh(new THREE.SphereGeometry(0.14, 12, 10), mat(item.color), -0.03, 0.12, 0, g); body.scale.set(1.3, 0.85, 0.95);
      mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.14), white, 0.15, 0.11, 0.04, g).rotation.z = -1.1;
      mesh(new THREE.SphereGeometry(0.045, 8, 6), mat(0xff1e1e), -0.12, 0.08, 0.12, g);
    } else if (id === 'pempek') {
      for (const [px, pz] of [[-0.08, 0.04], [0.09, -0.03]]) { const pm = mesh(new THREE.SphereGeometry(0.085, 12, 8), mat(0xf4e3c1), px, 0.1, pz, g); pm.scale.set(1.4, 0.75, 0.9); }
      mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.06, 12), mat(0x2b170c), 0.02, 0.08, 0.14, g);
    } else if (id === 'gorengan') {
      for (const [gx, gy, gz] of [[-0.08, 0.08, 0.03], [0.08, 0.08, 0.02], [0, 0.14, -0.02]]) {
        const gf = mesh(new THREE.SphereGeometry(0.09, 10, 8), mat(item.color), gx, gy, gz, g); gf.scale.set(1.2, 0.5, 0.9);
      }
      mesh(new THREE.ConeGeometry(0.025, 0.1, 6), mat(0x2ecc71), 0.13, 0.09, 0.12, g).rotation.z = 1.2;
    } else {
      const m = mesh(new THREE.SphereGeometry(0.19, 16, 10), mat(item.color), 0, 0.08, 0, g); m.scale.y = 0.55;
      mesh(new THREE.SphereGeometry(0.055, 8, 6), mat(0x4caf50), 0.08, 0.17, 0.05, g);
      mesh(new THREE.SphereGeometry(0.045, 8, 6), mat(0xe63946), -0.07, 0.16, 0.03, g);
    }
  }
  return g;
}

// ============================== PELANGGAN ==============================
const SLOTS = [-2.05, -1.23, -0.41, 0.41, 1.23, 2.05].map((x, i) => ({ x, z: 1.35 + (i % 2) * 0.65, row: i % 2, busy: null }));
const SKINS = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac];
const customers = new Set();

class Customer {
  constructor(order) {
    this.order = order; this.state = 'walkin'; this.t = Math.random() * 10; this.heldCount = 0;
    this.slot = SLOTS.find((s) => !s.busy); this.slot.busy = this;
    const g = (this.group = new THREE.Group());
    const fromLeft = this.slot.x < 0;
    g.position.set(fromLeft ? -8 : 8, 0, this.slot.z + 1);
    g.scale.setScalar(0.72); scene.add(g);
    const sk = mat(pick(SKINS)), clothes = mat(new THREE.Color().setHSL(Math.random(), 0.65, 0.55));
    this.body = new THREE.Group(); g.add(this.body);
    mesh(new THREE.CapsuleGeometry(0.3, 0.55, 4, 12), clothes, 0, 0.75, 0, this.body);
    mesh(new THREE.SphereGeometry(0.3, 18, 12), sk, 0, 1.45, 0, this.body);
    const hair = mesh(new THREE.SphereGeometry(0.31, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2.2), mat(pick([0x1a1a1a, 0x3b2314, 0x6b4423])), 0, 1.5, -0.02, this.body);
    if (Math.random() < 0.3) mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.05, 16), mat(pick([0xe63946, 0x3a86ff, 0xffbe0b])), 0, 1.62, 0.05, this.body); // topi
    for (const x of [-0.1, 0.1]) mesh(new THREE.SphereGeometry(0.04, 8, 6), mat(0x111111), x, 1.48, 0.27, this.body);
    this.smile = mesh(new THREE.TorusGeometry(0.07, 0.018, 6, 12, Math.PI), mat(0x5a1a1a), 0, 1.38, 0.27, this.body);
    this.smile.rotation.z = Math.PI;
    for (const x of [-0.12, 0.12]) mesh(new THREE.CapsuleGeometry(0.08, 0.3, 4, 8), mat(0x2b2d42), x, 0.2, 0, this.body);
    hair.castShadow = false;
    // Lengan kiri & kanan (untuk membawa nampan/makanan)
    const makeArm = (side) => {
      const p = new THREE.Group(); p.position.set(side * 0.36, 1.04, 0.04); this.body.add(p);
      mesh(new THREE.CapsuleGeometry(0.075, 0.36, 4, 8), clothes, 0, -0.2, 0, p);
      mesh(new THREE.SphereGeometry(0.075, 8, 6), sk, 0, -0.43, 0, p);
      return p;
    };
    this.armL = makeArm(-1); this.armR = makeArm(1);
    // Nampan kayu pembawa pesanan
    const n = order.items.length;
    this.tray = new THREE.Group();
    this.tray.position.set(0, 0.96, n > 1 ? 0.56 : 0.45);
    this.tray.visible = false;
    g.add(this.tray);
    if (n > 1) {
      const tw = n === 2 ? 0.96 : 1.12, td = n >= 4 ? 0.88 : 0.66;
      mesh(new THREE.BoxGeometry(tw, 0.04, td), wood, 0, 0, 0, this.tray);
      mesh(new THREE.BoxGeometry(tw - 0.06, 0.02, td - 0.06), woodLight, 0, 0.025, 0, this.tray);
    }
    // label nama + gelembung pesanan
    const rank = getRank(state.lb[order.user]?.points || 0);
    const vip = order.vip ? '👑 ' : `${rank.icon} `;
    this.label = makeLabel(vip + (order.nickname.length > 12 ? order.nickname.slice(0, 11) + '…' : order.nickname), { height: 0.3, bg: order.vip ? 'rgba(180,120,0,.85)' : 'rgba(20,10,5,.72)' });
    this.label.position.set(0, this.slot.row ? 1.95 : 2.55, 0); g.add(this.label);
    const ava = makeAvatarSprite(order.avatar);
    if (ava) { ava.position.set(0, (this.slot.row ? 1.95 : 2.55) + 0.38, 0); g.add(ava); }
    this.bubbleCanvas = document.createElement('canvas'); this.bubbleCanvas.width = this.bubbleCanvas.height = 128;
    this.bubbleTex = canvasTex(this.bubbleCanvas);
    this.bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.bubbleTex, transparent: true, depthWrite: false }));
    this.bubble.scale.setScalar(n > 1 ? 0.66 : 0.55); this.bubble.position.set(this.slot.x < 0 ? -0.45 : 0.45, 1.32, 0.3); this.bubble.renderOrder = 11; g.add(this.bubble);
    this.drawBubble(0, 0);
    customers.add(this);
  }
  traySlot(idx) {
    const n = this.order.items.length;
    if (n <= 1) return { pos: [0, 0, 0], scale: 1.1 };
    if (n === 2) return { pos: [idx === 0 ? -0.24 : 0.24, 0.04, 0], scale: 0.88 };
    if (n === 3) return { pos: [[-0.29, 0.04, -0.07], [0.29, 0.04, -0.07], [0, 0.04, 0.16]][idx] || [0, 0.04, 0], scale: 0.8 };
    return { pos: [[-0.25, 0.04, -0.17], [0.25, 0.04, -0.17], [-0.25, 0.04, 0.17], [0.25, 0.04, 0.17]][idx] || [0, 0.04, 0], scale: 0.74 };
  }
  getDishTargetWorld(idx) {
    const { pos } = this.traySlot(idx);
    this.group.updateMatrixWorld(true);
    return new THREE.Vector3(pos[0], pos[1], pos[2]).applyMatrix4(this.tray.matrixWorld);
  }
  drawBubble(progress, cookedCount = 0) {
    const g = this.bubbleCanvas.getContext('2d'); g.clearRect(0, 0, 128, 128);
    g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 64, 54, 0, Math.PI * 2); g.fill();
    g.lineWidth = 9; g.strokeStyle = 'rgba(0,0,0,.12)'; g.stroke();
    if (progress > 0) { g.strokeStyle = '#06d6a0'; g.beginPath(); g.arc(64, 64, 54, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2); g.stroke(); }
    const items = this.order.items;
    const pts = items.length === 1 ? [[64, 68, 60]]
      : items.length === 2 ? [[42, 66, 38], [86, 66, 38]]
      : items.length === 3 ? [[43, 50, 34], [85, 50, 34], [64, 84, 34]]
      : [[44, 48, 30], [84, 48, 30], [44, 84, 30], [84, 84, 30]];
    g.textAlign = 'center'; g.textBaseline = 'middle';
    items.forEach((it, i) => {
      const [x, y, sz] = pts[i] || [64, 64, 30];
      g.save();
      g.globalAlpha = i < cookedCount ? 0.35 : 1;
      g.font = `${sz}px serif`;
      g.fillText(it.emoji, x, y);
      if (i < cookedCount) { g.globalAlpha = 1; g.font = 'bold 18px sans-serif'; g.fillStyle = '#06d6a0'; g.fillText('✓', x + sz * 0.32, y - sz * 0.25); }
      g.restore();
    });
    this.bubbleTex.needsUpdate = true;
  }
  addDeliveredFood(food, idx) {
    this.tray.visible = true;
    const { pos, scale } = this.traySlot(idx);
    food.position.set(pos[0], pos[1], pos[2]);
    food.scale.setScalar(scale);
    this.tray.add(food);
    this.heldCount++;
  }
  finishServing() {
    this.state = 'served'; this.wait = this.order.items.length > 1 ? 2.8 : 1.9;
    this.bubble.visible = false; this.smile.scale.set(1.4, 1.6, 1);
    const total = this.order.items.reduce((sum, m) => sum + m.price, 0);
    const p = this.group.position.clone().add(new THREE.Vector3(0, 1.9, 0));
    for (let i = 0; i < (this.order.items.length > 1 ? 9 : 6); i++) spawnSprite(TEX.heart, p, new THREE.Vector3(rand(-0.8, 0.8), rand(1, 2), 0), { life: 1.4, size: 0.25 });
    floatText('+' + rp(total), p.clone().add(new THREE.Vector3(0, 0.6, 0)));
    if (this.order.spicy) {
      for (let i = 0; i < 8; i++) spawnSprite(TEX.spark, p, new THREE.Vector3(rand(-0.9, 0.9), rand(1.2, 2.4), 0), { life: 1.2, size: 0.28 });
      floatText('🔥 HAAAH PEDES!', p.clone().add(new THREE.Vector3(0, 1.05, 0)), '#ff4d4d');
      sfx.spicy();
    }
  }
  update(dt) {
    this.t += dt; const g = this.group;
    const target = this.state === 'leaving' ? new THREE.Vector3(g.position.x < 0 ? -9 : 9, 0, this.slot.z + 1.2) : new THREE.Vector3(this.slot.x, 0, this.slot.z);
    const d = target.clone().sub(g.position); d.y = 0; const dist = d.length();
    if ((this.state === 'walkin' || this.state === 'leaving') && dist > 0.05) {
      g.position.addScaledVector(d.normalize(), Math.min(dist, 2.6 * dt));
      this.body.position.y = Math.abs(Math.sin(this.t * 11)) * 0.1;
      g.rotation.y = THREE.MathUtils.lerp(g.rotation.y, Math.atan2(d.x, d.z), 0.2);
    } else if (this.state === 'walkin') {
      this.state = 'waiting';
    } else if (this.state === 'leaving') {
      this.remove(); return;
    } else {
      g.rotation.y = THREE.MathUtils.lerp(g.rotation.y, -this.slot.x * 0.12, 0.1);
      this.body.position.y = this.state === 'served' ? Math.abs(Math.sin(this.t * 9)) * 0.25 : Math.sin(this.t * 2) * 0.02;
      if (this.state === 'served' && (this.wait -= dt) <= 0) { this.state = 'leaving'; this.slot.busy = null; this.slot = { ...this.slot }; }
    }
    if (this.heldCount > 0) {
      this.armL.rotation.set(-1.12, 0, -0.22);
      this.armR.rotation.set(-1.12, 0, 0.22);
      this.tray.position.y = 0.96 + (this.state === 'served' ? Math.abs(Math.sin(this.t * 9)) * 0.2 : (this.state === 'leaving' ? Math.abs(Math.sin(this.t * 11)) * 0.08 : 0));
    } else {
      const swing = this.state === 'walkin' ? Math.sin(this.t * 11) * 0.45 : Math.sin(this.t * 2) * 0.04;
      this.armL.rotation.set(swing, 0, 0.1);
      this.armR.rotation.set(-swing, 0, -0.1);
    }
  }
  remove() {
    scene.remove(this.group); customers.delete(this);
    this.group.traverse((o) => { o.geometry?.dispose?.(); if (o.material) { o.material.map?.dispose?.(); o.material.dispose(); } });
  }
}

// Penonton yang baru masuk live (mampir lewat & melambaikan tangan meski tidak memesan)
const visitors = new Set();
const visitorSeen = new Map();
const VISITOR_LANES = [-1.55, -0.78, 0, 0.78, 1.55];
class Visitor {
  constructor(user, nickname, avatar = '') {
    this.user = user;
    this.state = 'walkin'; // walkin -> waving -> leaving
    this.t = Math.random() * 6;
    this.waveLeft = 3.4;
    const usedX = new Set([...visitors].map((v) => v.targetX));
    this.targetX = VISITOR_LANES.find((x) => !usedX.has(x)) ?? rand(-1.5, 1.5);
    this.targetZ = rand(2.25, 2.7);
    this.fromLeft = Math.random() < 0.5;
    this.exitX = this.fromLeft ? 4.3 : -4.3;

    const g = (this.group = new THREE.Group());
    g.position.set(this.fromLeft ? -3.9 : 3.9, 0, this.targetZ);
    g.scale.setScalar(0.7);
    scene.add(g);

    const sk = mat(pick(SKINS)), clothes = mat(new THREE.Color().setHSL(Math.random(), 0.72, 0.56));
    this.body = new THREE.Group(); g.add(this.body);
    mesh(new THREE.CapsuleGeometry(0.28, 0.52, 4, 12), clothes, 0, 0.72, 0, this.body);
    mesh(new THREE.SphereGeometry(0.28, 16, 12), sk, 0, 1.4, 0, this.body);
    mesh(new THREE.SphereGeometry(0.29, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2.2), mat(pick([0x1a1a1a, 0x3b2314, 0x6b4423])), 0, 1.45, -0.02, this.body);
    for (const x of [-0.09, 0.09]) mesh(new THREE.SphereGeometry(0.038, 8, 6), mat(0x111111), x, 1.43, 0.25, this.body);
    for (const x of [-0.11, 0.11]) mesh(new THREE.CapsuleGeometry(0.075, 0.28, 4, 8), mat(0x2b2d42), x, 0.18, 0, this.body);
    const makeArm = (side) => {
      const p = new THREE.Group(); p.position.set(side * 0.34, 1.0, 0.04); this.body.add(p);
      mesh(new THREE.CapsuleGeometry(0.07, 0.34, 4, 8), clothes, 0, -0.19, 0, p);
      mesh(new THREE.SphereGeometry(0.07, 8, 6), sk, 0, -0.4, 0, p);
      return p;
    };
    this.armL = makeArm(-1); this.armR = makeArm(1);

    const rank = getRank(state.lb[user]?.points || 0);
    const prefix = rank.min > 0 ? rank.icon + ' ' : '👋 ';
    const shortName = nickname.length > 12 ? nickname.slice(0, 11) + '…' : nickname;
    this.label = makeLabel(prefix + shortName, { height: 0.26, bg: 'rgba(16, 68, 76, .88)' });
    this.label.position.set(0, 2.02, 0); g.add(this.label);
    const ava = makeAvatarSprite(avatar);
    if (ava) { ava.position.set(0, 2.38, 0); g.add(ava); }
    visitors.add(this);
  }
  update(dt) {
    this.t += dt;
    const g = this.group;
    if (this.state === 'walkin') {
      const dx = this.targetX - g.position.x;
      if (Math.abs(dx) > 0.08) {
        g.position.x += Math.sign(dx) * Math.min(Math.abs(dx), 2.8 * dt);
        this.body.position.y = Math.abs(Math.sin(this.t * 11)) * 0.09;
        g.rotation.y = THREE.MathUtils.lerp(g.rotation.y, this.fromLeft ? Math.PI / 2 : -Math.PI / 2, 0.18);
        const sw = Math.sin(this.t * 11) * 0.48;
        this.armL.rotation.set(sw, 0, 0.1);
        this.armR.rotation.set(-sw, 0, -0.1);
      } else {
        this.state = 'waving';
        floatText('👋 Halo!', g.position.clone().add(new THREE.Vector3(0, 1.85, 0)), '#9ef0d8');
      }
    } else if (this.state === 'waving') {
      this.waveLeft -= dt;
      // Menghadap serong ke depan warung & kamera sambil melambaikan tangan
      g.rotation.y = THREE.MathUtils.lerp(g.rotation.y, -this.targetX * 0.22, 0.14);
      this.body.position.y = Math.abs(Math.sin(this.t * 6)) * 0.06;
      this.armL.rotation.set(0.1, 0, 0.15);
      this.armR.rotation.set(-0.2, 0, -2.5 + Math.sin(this.t * 12) * 0.4);
      if (this.waveLeft <= 0) this.state = 'leaving';
    } else if (this.state === 'leaving') {
      const dx = this.exitX - g.position.x;
      if (Math.abs(dx) > 0.15) {
        g.position.x += Math.sign(dx) * Math.min(Math.abs(dx), 2.9 * dt);
        this.body.position.y = Math.abs(Math.sin(this.t * 11)) * 0.09;
        g.rotation.y = THREE.MathUtils.lerp(g.rotation.y, this.exitX > 0 ? Math.PI / 2 : -Math.PI / 2, 0.18);
        const sw = Math.sin(this.t * 11) * 0.48;
        this.armL.rotation.set(sw, 0, 0.1);
        this.armR.rotation.set(-sw, 0, -0.1);
      } else {
        this.remove();
      }
    }
  }
  remove() {
    scene.remove(this.group); visitors.delete(this);
    this.group.traverse((o) => { o.geometry?.dispose?.(); if (o.material) { o.material.map?.dispose?.(); o.material.dispose(); } });
  }
}

function spawnVisitor(user, nickname, avatar = '') {
  if (eatCutscene || visitors.size >= 5) return false;
  const key = user || nickname;
  const now = performance.now();
  const prev = visitorSeen.get(key);
  if (prev !== undefined && now - prev < 18000) return false;
  visitorSeen.set(key, now);
  new Visitor(key, nickname || key, avatar);
  return true;
}

// ============================== LOGIKA GAME ==============================
let MENU = [];
const orders = []; // {id, user, nickname, item, progress, vip, customer}
let orderSeq = 0;
const STORE_KEY = 'warung-live-state';
let saved = {}; try { saved = JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); } catch {}
const state = Object.assign({ lb: {}, gifters: {}, omzet: 0, served: 0, goalLikes: 0 }, saved);
const LIKE_GOAL = 500;
let feverBoost = 0;
const save = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch {} };
const vipUsers = new Map(); // user -> expire time (ms)
let likeBoost = 0, giftBoost = 0; // detik tersisa
let lastActivity = performance.now();
let viewerCount = 0, idlePromoCount = 0, nextPromoWait = 45000;

const RANKS = [
  { min: 0, name: 'Warga Baru', icon: '🌱' },
  { min: 50, name: 'Langganan', icon: '⭐' },
  { min: 200, name: 'Juragan', icon: '💼' },
  { min: 600, name: 'Bos Besar', icon: '👑' },
];
const getRank = (pts = 0) => {
  let r = RANKS[0];
  for (const x of RANKS) if (pts >= x.min) r = x;
  return r;
};

function addPoints(user, nickname, pts, avatar = '') {
  const e = (state.lb[user] ||= { nickname, points: 0, avatar: '' });
  const prevRank = getRank(e.points);
  e.nickname = nickname || e.nickname; if (avatar) e.avatar = avatar; e.points += pts;
  const newRank = getRank(e.points);
  if (newRank.min > prevRank.min) {
    toast(`🎖️ ${e.nickname} naik pangkat: ${newRank.icon} ${newRank.name}!`, 'follow');
    chatMsg(`<b>🎖️ ${esc(e.nickname)}</b> naik pangkat jadi <b>${newRank.icon} ${newRank.name}</b>!`, 'event');
    if (speechQueue.length < 2) say(`Selamat kak ${e.nickname} naik pangkat jadi ${newRank.name}!`);
  }
  renderLeaderboard(); save();
}

const SPICY_RE = /\b(pedas|pedes|cabe|cabai|sambal|sambel|level|rica|mampus|dower)\b/i;
function addOrder(user, nickname, itemIds, avatar = '', spicy = false) {
  const raw = Array.isArray(itemIds) ? itemIds : [itemIds];
  const items = raw.map((id) => MENU.find((m) => m.id === id)).filter(Boolean).slice(0, 4);
  if (!items.length) return false;
  if (orders.filter((o) => o.user === user).length >= 2) return false; // anti-spam
  const vip = (vipUsers.get(user) || 0) > Date.now();
  const o = { id: ++orderSeq, user, nickname, avatar, spicy, items, item: items[0], cookedCount: 0, progress: 0, vip, customer: null };
  if (vip) { const idx = orders.findIndex((x, i) => i > 0 && !x.vip && x.progress === 0 && x.cookedCount === 0); idx === -1 ? orders.push(o) : orders.splice(idx, 0, o); }
  else orders.push(o);
  const idx = MENU.indexOf(items[0]);
  if (idx >= 0 && Math.floor(idx / 12) !== menuPage) { menuPage = Math.floor(idx / 12); renderMenu(); }
  for (const it of items) {
    const el = document.querySelector(`.menu-item[data-id="${it.id}"]`);
    if (el) { el.classList.remove('hot'); void el.offsetWidth; el.classList.add('hot'); }
  }
  sfx.order();
  renderOrders();
  return true;
}

function assignCustomers() {
  for (const o of orders) {
    if (o.customer) continue;
    if (!SLOTS.some((s) => !s.busy)) break;
    o.customer = new Customer(o);
  }
}

const speed = () => (feverBoost > 0 ? 5 : giftBoost > 0 ? 3 : likeBoost > 0 ? 2 : 1);
let renderTimer = 0, sizzleTimer = 0;

function updateGame(dt) {
  feverBoost = Math.max(0, feverBoost - dt); likeBoost = Math.max(0, likeBoost - dt); giftBoost = Math.max(0, giftBoost - dt);
  assignCustomers();
  const active = orders.find((o) => o.customer?.state === 'waiting' && o.cookedCount < o.items.length);
  cooking = !!active;
  if (active) {
    const curItem = active.items[active.cookedCount];
    const cookScale = active.items.length > 1 ? 0.72 : 1;
    wokFood.visible = true; wokFood.material.color.set(curItem.color);
    active.progress += (dt * speed()) / (curItem.cook * cookScale);
    active.customer.drawBubble((active.cookedCount + Math.min(1, active.progress)) / active.items.length, active.cookedCount);
    if ((sizzleTimer -= dt) <= 0) { sfx.sizzle(); sizzleTimer = 0.55; }
    if (Math.random() < dt * 8) spawnSprite(TEX.spark, new THREE.Vector3(0.75 + rand(-0.2, 0.2), 2.05, rand(-0.1, 0.2)), new THREE.Vector3(rand(-0.5, 0.5), rand(1, 2), 0), { life: 0.5, size: 0.12, gravity: -3 });
    if (active.progress >= 1) {
      const dishIdx = active.cookedCount;
      active.cookedCount++;
      active.progress = 0;
      const isFinal = active.cookedCount >= active.items.length;
      if (isFinal) orders.splice(orders.indexOf(active), 1);
      serveDish(active, dishIdx, isFinal);
    }
  } else wokFood.visible = false;
  if ((renderTimer -= dt) <= 0) { renderTimer = 0.15; renderOrders(); renderBoost(); }
}

function serveDish(o, dishIdx, isFinal) {
  const cust = o.customer;
  const curItem = o.items[dishIdx];
  const food = makeFood(curItem);
  const start = new THREE.Vector3(0.75, 2.1, 0);
  const end = cust.getDishTargetWorld(dishIdx);
  food.position.copy(start); scene.add(food);
  if (isFinal) cust.state = 'incoming';
  flying.push({ food, start, end, t: 0, cust, dishIdx, isFinal, order: o });
  const prevTier = Math.floor(state.omzet / 500000);
  state.served++; state.omzet += curItem.price; save();
  if (Math.floor(state.omzet / 500000) > prevTier) triggerFever(`Omzet tembus ${rp(Math.floor(state.omzet / 500000) * 500000)}!`);
  addPoints(o.user, o.nickname, 10, o.avatar);
  $('served').textContent = state.served; $('omzet').textContent = rp(state.omzet);
}
const flying = [];
function updateFlying(dt) {
  for (let i = flying.length - 1; i >= 0; i--) {
    const f = flying[i]; f.t = Math.min(1, f.t + dt / 0.72);
    const p = f.start.clone().lerp(f.end, f.t); p.y += Math.sin(f.t * Math.PI) * 1.35;
    f.food.position.copy(p); f.food.rotation.y += dt * 8;
    if (f.t >= 1) {
      scene.remove(f.food); f.food.rotation.set(0, 0, 0);
      f.cust.addDeliveredFood(f.food, f.dishIdx);
      sfx.serve();
      if (f.cust.heldCount >= f.order.items.length) {
        f.cust.finishServing();
        if (vipEatPending.delete(f.order.user)) startFullEatCutscene(f.order.nickname, f.order.items, f.order.avatar);
      }
      flying.splice(i, 1);
    }
  }
}

// ============================== HUD ==============================
function renderLeaderboard() {
  const top = Object.values(state.lb).sort((a, b) => b.points - a.points).slice(0, 5);
  $('lb-list').innerHTML = top.length ? top.map((e) => `<li>${e.avatar ? `<img class="ava" src="${esc(e.avatar)}" onerror="this.style.display='none'">` : ''}<span class="n">${getRank(e.points).icon} ${esc(e.nickname)}</span><span class="p">${Math.floor(e.points)}</span></li>`).join('') : '<li><span class="n" style="opacity:.6">Belum ada</span></li>';
}
function renderVipChairs() {
  const top = Object.values(state.gifters || {}).sort((a, b) => b.diamonds - a.diamonds).slice(0, 3);
  vipChairs.forEach((ch, idx) => {
    while (ch.occupant.children.length) {
      const child = ch.occupant.children[0];
      ch.occupant.remove(child);
      child.traverse?.((o) => { o.geometry?.dispose?.(); if (o.material) { o.material.map?.dispose?.(); o.material.dispose(); } });
    }
    const gifter = top[idx];
    if (!gifter) {
      const lbl = makeLabel(`${ch.medal} Kursi Sultan #${ch.rank}`, { height: 0.22, bg: 'rgba(20,10,5,.65)' });
      lbl.position.set(0, 1.35, 0); ch.occupant.add(lbl);
      return;
    }
    const sit = new THREE.Group(); sit.scale.setScalar(0.66); sit.position.set(0, idx === 0 ? 0.34 : 0.25, 0.04); ch.occupant.add(sit);
    mesh(new THREE.CapsuleGeometry(0.3, 0.5, 4, 12), mat(ch.color, { metalness: 0.2 }), 0, 0.72, 0, sit);
    mesh(new THREE.SphereGeometry(0.3, 18, 12), mat(SKINS[idx % SKINS.length]), 0, 1.4, 0, sit);
    for (const x of [-0.1, 0.1]) mesh(new THREE.SphereGeometry(0.04, 8, 6), mat(0x111111), x, 1.43, 0.27, sit);
    if (idx === 0) mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.16, 6), mat(0xffd166, { metalness: 0.6 }), 0, 1.72, 0, sit);
    const shortName = gifter.nickname.length > 9 ? gifter.nickname.slice(0, 8) + '…' : gifter.nickname;
    const lbl = makeLabel(`${ch.medal} ${shortName} • ${gifter.diamonds}💎`, { height: 0.24, bg: ch.bg });
    lbl.position.set(0, idx === 0 ? 2.12 : 1.55, 0); ch.occupant.add(lbl);
  });
}
function renderOrders() {
  const shown = orders.slice(0, 5);
  $('order-list').innerHTML = shown.map((o) => {
    const title = o.items.length > 1 ? o.items.map((m) => `${m.emoji}${m.name}`).join(' + ') : `${o.items[0].emoji} ${o.items[0].name}`;
    const pct = Math.min(100, ((o.cookedCount + o.progress) / o.items.length) * 100);
    return `<li class="${o.vip ? 'vip' : ''}"><div class="row"><span>${title}</span></div><div class="row"><span class="who">${o.vip ? '👑 ' : ''}${esc(o.nickname)}</span></div><div class="bar"><i style="width:${pct}%"></i></div></li>`;
  }).join('') || '<li style="opacity:.6">Kosong, ayo pesan!</li>';
  $('order-more').textContent = orders.length > 5 ? `+${orders.length - 5} pesanan lagi` : '';
}
function renderBoost() {
  const b = $('boost'), s = speed();
  const vActive = vlogger && (vlogger.state === 'walkin' || vlogger.state === 'filming');
  b.classList.toggle('vlogger', !!vActive);
  b.classList.toggle('on', s > 1 && !vActive);
  if (vActive) {
    $('boost-fill').style.width = `${Math.min(100, (vlogger.pts / vlogger.goal) * 100)}%`;
    $('boost-text').textContent = `📸 FOOD VLOGGER! Dukungan Warung (${vlogger.pts}/${vlogger.goal}) • ${Math.ceil(vlogger.left)}d`;
    return;
  }
  const pct = s === 5 ? (feverBoost / 15) * 100 : s > 1 ? ((giftBoost > 0 ? giftBoost : likeBoost) / 20) * 100 : ((state.goalLikes || 0) / LIKE_GOAL) * 100;
  $('boost-fill').style.width = `${Math.min(100, pct)}%`;
  $('boost-text').textContent = s === 5 ? `🎆 PESTA KEMBANG API x5 — ${Math.ceil(feverBoost)} detik` : s === 3 ? `🔥 KOMPOR TURBO x3 — ${Math.ceil(giftBoost)} detik` : s === 2 ? `🔥 KOMPOR NGEBUT x2 — ${Math.ceil(likeBoost)} detik` : `🎆 Pesta Kembang Api: ${state.goalLikes || 0}/${LIKE_GOAL}`;
}
let menuPage = 0;
function renderMenu() {
  const perPage = 12, pages = Math.max(1, Math.ceil(MENU.length / perPage));
  menuPage = ((menuPage % pages) + pages) % pages;
  const slice = MENU.slice(menuPage * perPage, (menuPage + 1) * perPage);
  $('menu-board').innerHTML = `<div id="menu-head"><span>🗺️ Kuliner Nusantara (Hal ${menuPage + 1}/${pages})</span><span>Ketik nama makanan / daerahnya!</span></div>`
    + slice.map((m) => `<div class="menu-item" data-id="${m.id}"><span class="e">${m.emoji}</span>${m.name}<span class="orig">${m.origin}</span><small>${rp(m.price)}</small></div>`).join('');
}
setInterval(() => { if (MENU.length > 12) { menuPage++; renderMenu(); } }, 6000);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function chatMsg(html, cls = '') {
  const d = document.createElement('div'); d.className = 'msg ' + cls; d.innerHTML = html;
  const chat = $('chat'); chat.appendChild(d);
  while (chat.children.length > 5) chat.firstChild.remove();
}
function toast(text, cls = '') {
  const t = document.createElement('div'); t.className = 'toast ' + cls; t.textContent = text;
  $('toasts').appendChild(t); setTimeout(() => t.remove(), 3300);
  while ($('toasts').children.length > 3) $('toasts').firstChild.remove();
}

// ---------- gelembung bicara penjual ----------
const speechQueue = [];
const MAX_SPEECH_QUEUE = 12;
let speaking = null, cooking = false, cheer = 0;
let ttsBusy = false, ttsStarted = false, ttsToken = 0, ttsWatchdog = null, ttsTimer = null, activeUtterance = null;
if ('speechSynthesis' in window) {
  setInterval(() => { if (speechSynthesis.speaking && speechSynthesis.paused) speechSynthesis.resume(); }, 2000);
  addEventListener('pagehide', () => speechSynthesis.cancel());
}
function clearTtsTimers() {
  clearTimeout(ttsWatchdog); ttsWatchdog = null;
  clearTimeout(ttsTimer); ttsTimer = null;
}
function cleanSpeechText(t) {
  return String(t || '').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0E\uFE0F\u200D]/gu, '').replace(/\s+/g, ' ').trim();
}
function say(text, to = '', comment = '', priority = false) {
  const item = { text, to, comment, priority };
  if (priority) {
    let idx = 0;
    while (idx < speechQueue.length && speechQueue[idx].priority) idx++;
    speechQueue.splice(idx, 0, item);
  } else {
    speechQueue.push(item);
  }
  while (speechQueue.length > MAX_SPEECH_QUEUE) {
    const dropIdx = speechQueue.findIndex((x) => !x.priority);
    speechQueue.splice(dropIdx >= 0 ? dropIdx : 0, 1);
  }
}
function updateSpeech(dt) {
  if (speaking) {
    speaking.age += dt;
    speaking.left -= dt;
    if (TTS && 'speechSynthesis' in window && ttsBusy) {
      if (speechSynthesis.speaking) ttsStarted = true;
      if (!ttsStarted && speaking.age > 2.5 && !speechSynthesis.speaking && !speechSynthesis.pending) {
        ttsBusy = false;
        clearTtsTimers();
      } else if (ttsStarted && !speechSynthesis.speaking && !speechSynthesis.pending) {
        speaking.silentFor = (speaking.silentFor || 0) + dt;
        if (speaking.silentFor > 0.7) {
          ttsBusy = false;
          clearTtsTimers();
          if (speaking.doneAge == null) speaking.doneAge = speaking.age;
        }
      } else {
        speaking.silentFor = 0;
      }
      if (ttsBusy && speaking.age < speaking.maxWait) return;
      if (ttsBusy && speaking.age >= speaking.maxWait) {
        ttsToken++;
        if (activeUtterance) { activeUtterance.onstart = activeUtterance.onend = activeUtterance.onerror = null; activeUtterance = null; }
        ttsBusy = false;
        clearTtsTimers();
        if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel();
      }
    }
    if (!ttsBusy) {
      const gapOk = speechQueue.length > 0 && speaking.doneAge != null && (speaking.age - speaking.doneAge) >= 0.28;
      if (ttsStarted && speechQueue.length > 0 && speaking.doneAge != null && !gapOk) return;
      if (speaking.left > 0) {
        const pauseDone = ttsStarted && gapOk;
        const silentQueueSkip = !TTS && speechQueue.length > 0 && speaking.age > 1.4;
        if (!pauseDone && !silentQueueSkip) return;
      }
    }
    clearTtsTimers();
    speaking = null; ttsBusy = false; ttsStarted = false;
    $('bubble').classList.add('hidden');
    return;
  }
  const next = speechQueue.shift(); if (!next) return;
  const toName = cleanSpeechText(next.to), cText = cleanSpeechText(next.comment), rText = cleanSpeechText(next.text);
  const spoken = toName && cText
    ? (cText.length > 75 ? `Dari ${toName}, komentar panjang. ${rText}` : `${toName}: ${cText}. ${rText}`)
    : rText;
  const fast = speechQueue.length > 4 ? 0.75 : 1;
  speaking = {
    ...next,
    age: 0,
    left: clamp(2 + next.text.length * 0.045, 2.6, 6) * fast,
    maxWait: clamp(8 + spoken.length * 0.14, 12, 28),
    doneAge: null,
    silentFor: 0,
  };
  const previewComment = String(next.comment || '').slice(0, 50);
  $('bubble-to').innerHTML = next.to ? `@${esc(next.to)} <small>${esc(previewComment)}</small>` : '';
  $('bubble-text').textContent = next.text;
  $('bubble').classList.remove('hidden');
  if (TTS && 'speechSynthesis' in window && spoken) {
    const myToken = ++ttsToken;
    clearTtsTimers();
    if (activeUtterance) { activeUtterance.onstart = activeUtterance.onend = activeUtterance.onerror = null; }
    const u = new SpeechSynthesisUtterance(spoken);
    activeUtterance = u;
    if (idVoice) u.voice = idVoice;
    u.lang = 'id-ID';
    u.rate = speechQueue.length >= 3 ? 1.18 : (speechQueue.length > 0 ? 1.12 : 1.06);
    ttsBusy = true;
    ttsStarted = false;
    ttsWatchdog = setTimeout(() => {
      if (myToken !== ttsToken) return;
      ttsBusy = false;
      if (speaking && speaking.doneAge == null) speaking.doneAge = speaking.age;
    }, speaking.maxWait * 1000);
    u.onstart = () => {
      if (myToken !== ttsToken) return;
      ttsStarted = true;
      if (speaking) speaking.silentFor = 0;
    };
    u.onend = u.onerror = () => {
      if (myToken !== ttsToken) return;
      clearTtsTimers();
      ttsBusy = false;
      if (speaking && speaking.doneAge == null) speaking.doneAge = speaking.age;
    };
    if (speechSynthesis.speaking || speechSynthesis.pending) {
      speechSynthesis.cancel();
      ttsTimer = setTimeout(() => { if (myToken === ttsToken) speechSynthesis.speak(u); }, 80);
    } else {
      speechSynthesis.speak(u);
    }
  }
}
function positionBubble() {
  const b = $('bubble'); if (!speaking) return;
  head.getWorldPosition(sellerHeadWorld); sellerHeadWorld.y += 0.75;
  const v = sellerHeadWorld.project(camera);
  const guard = innerWidth / innerHeight < 0.8 ? innerWidth * 0.265 : 16;
  const half = b.offsetWidth / 2 + guard;
  b.style.left = clamp(((v.x + 1) / 2) * innerWidth, half, innerWidth - half) + 'px';
  b.style.top = ((1 - v.y) / 2) * innerHeight + 'px';
}

// ============================== EVENT DARI SERVER ==============================
socket.on('init', ({ menu, status }) => { MENU = menu; renderMenu(); renderLeaderboard(); renderVipChairs(); renderOrders(); setConn(status); });
socket.on('status', setConn);
function setConn(s) {
  const el = $('conn'); el.classList.remove('hidden');
  el.textContent = s.state === 'connected' ? `🟢 LIVE @${s.username} • AI ${s.ai ? 'ON' : 'OFF'}` : `⚪ ${s.message} • AI ${s.ai ? 'ON' : 'OFF'}`;
}
socket.on('chat', (d) => { lastActivity = performance.now(); idlePromoCount = 0; nextPromoWait = rand(45000, 65000); const pts = state.lb[d.user]?.points || 0; const rk = pts >= 50 ? getRank(pts).icon + ' ' : ''; chatMsg(`${rk}<b>${esc(d.nickname)}</b>: ${esc(d.comment)}`); });
socket.on('reply', (d) => {
  const ids = (d.orders && d.orders.length) ? d.orders : (d.order ? [d.order] : []);
  const isSpicy = ids.some((id) => id === 'seblak' || id === 'taliwang') || SPICY_RE.test(d.comment || '');
  const ok = ids.length ? addOrder(d.user, d.nickname, ids, d.avatar, isSpicy) : false;
  progressVlogger(ok ? 8 : 4);
  let text = d.reply;
  if (ids.length && !ok) text = `Sabar ya kak ${d.nickname}, pesananmu yang tadi belum selesai 🙏`;
  say(text, d.nickname, d.comment);
  chatMsg(`<b>🧑‍🍳 ${esc(d.nickname)}</b> ← ${esc(text)}`, 'reply');
});
socket.on('like', (d) => {
  const n = Math.max(1, d.count || 1);
  sfx.like();
  likeBoost = Math.min(30, likeBoost + n * 0.35);
  progressVlogger(n);
  state.goalLikes = (state.goalLikes || 0) + n;
  if (state.goalLikes >= LIKE_GOAL) { state.goalLikes %= LIKE_GOAL; triggerFever('Target Pesta Kembang Api tercapai!'); }
  save();
  addPoints(d.uniqueId || d.nickname, d.nickname || d.uniqueId, n * 0.2, d.avatar);
  const p = new THREE.Vector3(rand(-2, 2), 2.5, 1.5);
  for (let i = 0; i < Math.min(n, 6); i++) spawnSprite(TEX.heart, p, new THREE.Vector3(rand(-0.6, 0.6), rand(1.5, 2.5), 0), { life: 1.6, size: 0.3 });
});
let giftTimer = null;
function showGiftBanner(name, giftName, count, diamonds) {
  $('gb-name').textContent = name;
  $('gb-gift').textContent = `🎁 ${giftName}${count > 1 ? ' x' + count : ''} (${diamonds} 💎) • TURBO x3 🔥`;
  $('gift-banner').classList.remove('hidden');
  clearTimeout(giftTimer);
  giftTimer = setTimeout(() => $('gift-banner').classList.add('hidden'), diamonds >= 20 ? 4500 : 3200);
}
socket.on('gift', (d) => {
  const name = d.nickname || d.uniqueId, user = d.uniqueId || name;
  const diamonds = Math.max(1, d.diamonds || 1), count = d.count || 1, big = diamonds >= 20;
  giftBoost = Math.min(60, giftBoost + 4 + diamonds * 1.5);
  vipUsers.set(user, Date.now() + 5 * 60_000);
  const gEntry = (state.gifters[user] ||= { user, nickname: name, avatar: '', diamonds: 0 });
  gEntry.user = user; gEntry.nickname = name || gEntry.nickname; if (d.avatar) gEntry.avatar = d.avatar; gEntry.diamonds += diamonds;
  renderVipChairs();
  if (diamonds >= 10) {
    const hasOrder = orders.some((o) => o.user === user);
    if (hasOrder) vipEatPending.add(user);
    else startFullEatCutscene(name, pick(MENU), d.avatar);
  }
  progressVlogger(Math.max(15, diamonds * 10));
  addPoints(user, name, 20 + diamonds * 5, d.avatar);
  showGiftBanner(name, d.giftName, count, diamonds);
  toast(`🎁 ${name} kirim ${d.giftName}${count > 1 ? ' x' + count : ''}! TURBO 🔥`);
  chatMsg(`<b>🎁 ${esc(name)}</b> mengirim ${esc(d.giftName)} x${count}`, 'event');
  say(pick([`Waduh makasih banyak kak ${name} atas ${d.giftName}-nya! Kompor langsung TURBO 🔥`, `Kak ${name} sultan! Makasih ${d.giftName}-nya, pesananmu jadi prioritas 👑`, `Mantap kak ${name}! ${d.giftName} diterima, masak makin ngebut! 🚀`]), name, `mengirim ${d.giftName}`, true);
  sfx.gift(big);
  for (let i = 0; i < (big ? 16 : 8); i++) spawnSprite(TEX.coin, new THREE.Vector3(rand(-1.8, 1.8), 3.2, rand(-0.4, 0.8)), new THREE.Vector3(rand(-1.5, 1.5), rand(2, 4.5), rand(-0.5, 1)), { life: 1.8, size: 0.32, gravity: -5 });
  confetti(Math.min(150, 35 + diamonds * 3));
  cheer = big ? 3.5 : 2.2;
});
socket.on('follow', (d) => {
  sfx.follow();
  const n = d.nickname || d.uniqueId, u = d.uniqueId || n;
  likeBoost = Math.min(30, likeBoost + 5);
  progressVlogger(5);
  toast(`➕ ${n} follow! Makasih kak!`, 'follow');
  chatMsg(`<b>➕ ${esc(n)}</b> mengikuti warung ❤️`, 'event');
  addPoints(u, n, 10, d.avatar);
  if (speechQueue.length < 2) say(`Makasih udah follow kak ${n}! Selamat datang di warung ya ❤️`);
});
socket.on('share', (d) => {
  sfx.follow();
  const n = d.nickname || d.uniqueId, u = d.uniqueId || n;
  likeBoost = Math.min(30, likeBoost + 12);
  vipUsers.set(u, Math.max(vipUsers.get(u) || 0, Date.now() + 2 * 60_000));
  progressVlogger(15);
  toast(`🔁 ${n} BAGIKAN LIVE! Masak x2 + VIP 👑`, 'follow');
  chatMsg(`<b>🔁 ${esc(n)}</b> membagikan live! Dapat Masak x2 & VIP 2 menit 🔥`, 'event');
  addPoints(u, n, 25, d.avatar);
  say(`Makasih banyak kak ${n} udah bagikan live! Pesananmu jadi prioritas VIP dan kompor ngebut x2!`, n, 'membagikan live', speechQueue.length < 2);
});
socket.on('vlogger:start', () => startVlogger());
const WELCOME_LINES = [
  (n, m) => `Halo kak ${n}! Lagi santai ya, cobain ${m.name} khas ${m.origin} yuk!`,
  (n, m) => `Selamat datang kak ${n}, warung lagi hangat nih! Mau dimasakin ${m.name}?`,
  (n, m) => `Eh ada kak ${n} mampir! Boleh request ${m.name} atau menu daerah lain di komentar ya!`,
  (n) => `Wah kak ${n} baru gabung, monggo duduk dulu! Mau pesan makan atau cerita santai nih?`,
  (n, m) => `Salam kenal kak ${n}! Wajan udah siap, tinggal ketik ${m.name.toLowerCase()} kalau laper!`,
  (n) => `Halo kak ${n}! Jangan sungkan, ketik aja makanan daerah kesukaanmu di komentar 😄`,
  (n, m) => `Halo kak ${n}, baru mampir ya? Hari ini lagi spesial ${m.name} ${m.emoji} nih!`,
  (n) => `Wih ada kak ${n}! Mau yang pedas, berkuah, atau minuman segar tinggal tulis aja ya!`,
];
let lastWelcome = -25000, lastChatWelcome = -20000, lastWelcomeIdx = -1, recentAudienceAt = -120000;
const welcomedUsers = new Map();
const hasAudience = (now = performance.now()) => DEMO || viewerCount > 0 || (now - recentAudienceAt < 90000);
socket.on('member', (d) => {
  const n = d?.nickname || d?.uniqueId, u = d?.uniqueId || n; if (!n) return;
  spawnVisitor(u, n, d.avatar);
  const now = performance.now();
  recentAudienceAt = now;
  lastActivity = now;
  idlePromoCount = 0;
  if (now - lastChatWelcome >= 2000) {
    lastChatWelcome = now;
    chatMsg(`<b>👋 ${esc(n)}</b> mampir ke warung`, 'event');
  }
  const prevUserWelcome = welcomedUsers.get(u) ?? -200000;
  if (now - prevUserWelcome >= 180000 && now - lastWelcome >= 25000 && !speaking && speechQueue.length === 0) {
    lastWelcome = now;
    welcomedUsers.set(u, now);
    let idx = Math.floor(Math.random() * WELCOME_LINES.length);
    if (idx === lastWelcomeIdx) idx = (idx + 1) % WELCOME_LINES.length;
    lastWelcomeIdx = idx;
    const sample = MENU.length ? pick(MENU) : { name: 'Nasi Goreng', origin: 'Nusantara', emoji: '🍛' };
    say(WELCOME_LINES[idx](n, sample));
  }
});
socket.on('viewers', (d) => {
  const prev = viewerCount;
  viewerCount = Math.max(0, Number(d?.count ?? 0));
  $('viewers').textContent = viewerCount;
  if (viewerCount > 0) {
    recentAudienceAt = performance.now();
    if (prev === 0) { idlePromoCount = 0; lastActivity = performance.now(); }
  }
});
socket.on('game:resetSales', () => { state.omzet = 0; state.served = 0; save(); $('served').textContent = '0'; $('omzet').textContent = rp(0); toast('💰 Uang & porsi di-reset ke 0!', 'follow'); });
socket.on('game:reset', () => { state.lb = {}; state.gifters = {}; state.omzet = 0; state.served = 0; state.goalLikes = 0; save(); renderLeaderboard(); renderVipChairs(); $('served').textContent = '0'; $('omzet').textContent = rp(0); });

$('served').textContent = state.served; $('omzet').textContent = rp(state.omzet);

// Sapaan bervariasi saat chat sepi (jeda melambat & otomatis diam jika tidak ada penonton)
const PROMO_BUILDERS = [
  (m) => `Lagi kepikiran pengen bikin ${m.name} khas ${m.origin} ${m.emoji}, ada yang mau pesan di komentar?`,
  (m) => `Kalau dari ${m.origin} paling juara memang ${m.name}! Tinggal ketik namanya aja kalau mau cobain.`,
  (m) => `Sambil jaga warung nih, ada yang suka ${m.name} ${m.emoji} gak? Ketik aja biar langsung dimasakin!`,
  () => (isRaining ? 'Gerimis turun nih, paling cocok pesan yang hangat berkuah kayak Bakso, Soto, atau Rawon!' : 'Santai gini enaknya ngemil Gorengan atau Martabak Manis ya, tinggal ketik aja!'),
  (m) => `Di warung ini ada 24 kuliner Nusantara dari Aceh sampai Papua, salah satunya ${m.name}. Daerahmu apa nih?`,
  () => 'Yang baru mampir, bebas pesan menu makanan apa saja di komentar ya—gratis buat seru-seruan bareng!',
  () => 'Lagi pengen yang pedas-pedas? Tinggal tambah kata pedas di komentar, misalnya seblak pedas atau mie ayam pedas!',
  () => 'Selain pesan masakan, boleh banget kok kalau mau cerita atau curhat santai di kolom komentar.',
  (m) => `Wajan udah panas nih, tinggal nunggu ada yang pesan ${m.name} atau menu favorit lainnya di komentar!`,
  () => 'Bisa pesan sampai empat menu sekaligus dalam satu komentar lho, tinggal tulis aja nama makanannya!',
];
let lastPromoIdx = -1;
function makePromo() {
  let idx = Math.floor(Math.random() * PROMO_BUILDERS.length);
  if (idx === lastPromoIdx) idx = (idx + 1) % PROMO_BUILDERS.length;
  lastPromoIdx = idx;
  const sample = MENU.length ? pick(MENU) : { name: 'Nasi Goreng', origin: 'Nusantara', emoji: '🍛' };
  return PROMO_BUILDERS[idx](sample);
}
setInterval(() => {
  const now = performance.now();
  if (!hasAudience(now)) return;
  if (idlePromoCount >= 3 && !DEMO) return;
  if (now - lastActivity >= nextPromoWait && !speaking && speechQueue.length === 0) {
    idlePromoCount++;
    lastActivity = now;
    nextPromoWait = Math.min(130000, 45000 + idlePromoCount * 28000 + Math.random() * 18000);
    say(makePromo());
  }
}, 5000);

// mode demo: komentar palsu untuk uji tampilan (?demo=1)
if (DEMO) {
  const names = ['budi_santoso', 'sitinur', 'agus.ganteng', 'mbak_rina', 'dedek_gemoy', 'joko99', 'putri.ayu', 'rizky_ff'];
  const lines = ['pesan nasi goreng, sate, dan es teh', 'mau bakso malang sama es cendol', 'pesan pempek, seblak pedes, dan martabak', 'pesan bakso 1 bang', 'nasi goreng pedes ya', 'halo bang joday', 'mie ayam satu', 'harga sate berapa?', 'es teh manis dong', 'laper bgt pengen yang berkuah'];
  let demoStep = 0;
  setInterval(() => {
    const user = names[demoStep % names.length];
    if (demoStep % 4 === 0) {
      socket.emit('sim:member', { user });
    } else {
      const r = Math.random();
      if (r < 0.68) socket.emit('sim:chat', { user, comment: pick(lines) });
      else if (r < 0.88) socket.emit('sim:like', { user, count: 15 });
      else if (r < 0.95) socket.emit('sim:share', { user });
      else socket.emit('sim:gift', { user, giftName: pick(['Rose', 'Donut', 'Perfume']), diamonds: pick([1, 30, 20]) });
    }
    demoStep++;
  }, 1900);
}

// ============================== EVENT FOOD VLOGGER 3D ==============================
const vloggerGroup = new THREE.Group(); vloggerGroup.visible = false; vloggerGroup.scale.setScalar(0.76); scene.add(vloggerGroup);
const vgBody = new THREE.Group(); vloggerGroup.add(vgBody);
mesh(new THREE.CapsuleGeometry(0.3, 0.55, 4, 12), mat(0xff006e), 0, 0.75, 0, vgBody);
mesh(new THREE.SphereGeometry(0.3, 18, 12), mat(0xf1c27d), 0, 1.45, 0, vgBody);
mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.14, 16), mat(0xffbe0b), 0, 1.67, -0.02, vgBody); // topi
mesh(new THREE.BoxGeometry(0.36, 0.04, 0.2), mat(0xffbe0b), 0, 1.62, -0.22, vgBody); // lidah topi kebalik
mesh(new THREE.BoxGeometry(0.38, 0.1, 0.08), mat(0x111111), 0, 1.48, 0.27, vgBody); // kacamata hitam
for (const x of [-0.12, 0.12]) mesh(new THREE.CapsuleGeometry(0.08, 0.3, 4, 8), mat(0x1d1e2c), x, 0.2, 0, vgBody);
const vgArmL = new THREE.Group(); vgArmL.position.set(-0.36, 1.04, 0.04); vgBody.add(vgArmL);
mesh(new THREE.CapsuleGeometry(0.075, 0.36, 4, 8), mat(0xff006e), 0, -0.2, 0, vgArmL);
const vgArmR = new THREE.Group(); vgArmR.position.set(0.36, 1.04, 0.04); vgArmR.rotation.set(-1.35, 0, -0.15); vgBody.add(vgArmR);
mesh(new THREE.CapsuleGeometry(0.075, 0.36, 4, 8), mat(0xff006e), 0, -0.2, 0, vgArmR);
mesh(new THREE.BoxGeometry(0.14, 0.22, 0.03), mat(0x222222), 0, -0.45, 0.05, vgArmR); // HP
mesh(new THREE.TorusGeometry(0.16, 0.022, 8, 20), new THREE.MeshBasicMaterial({ color: 0xffffff }), 0, -0.45, 0.08, vgArmR); // ring light
const vgLabel = makeLabel('📸 FOOD VLOGGER', { height: 0.32, bg: 'rgba(200, 15, 95, .92)' });
vgLabel.position.set(0, 2.15, 0); vloggerGroup.add(vgLabel);

let vlogger = null; // { state: 'walkin'|'filming'|'success'|'leaving', pts, goal, left, wait, t, flash }
let nextVloggerIn = DEMO ? 14 : rand(140, 200), lastVloggerMsg = -1;
const VLOGGER_INTROS = [
  'Wah ada Food Vlogger lagi mampir nih! Ayo kak ramaikan pesanan di komentar biar dapat Bintang Lima!',
  'Eh lihat siapa datang, ada Food Vlogger mau review warung kita! Pesan menu andalanmu yuk!',
  'Mantap ada Food Vlogger nge-review! Tunjukin kuliner Nusantara favoritmu di komentar ya!',
  'Asyik kedatangan Food Vlogger lagi! Yuk ramein komentar biar review-nya tembus Bintang Lima!',
];
function startVlogger() {
  if (vlogger || eatCutscene) return;
  vlogger = { state: 'walkin', pts: 0, goal: 60, left: 30, wait: 0, t: 0, flash: 0 };
  vloggerGroup.position.set(7.5, 0, 2.95);
  vloggerGroup.rotation.y = -Math.PI / 2;
  vloggerGroup.visible = true;
  toast('📸 FOOD VLOGGER DATANG! Ramaikan warung!');
  chatMsg('<b>📸 FOOD VLOGGER!</b> Ramaikan komentar & pesanan dalam 30 detik biar dapat ⭐⭐⭐⭐⭐!', 'event');
  let vi = Math.floor(Math.random() * VLOGGER_INTROS.length);
  if (vi === lastVloggerMsg) vi = (vi + 1) % VLOGGER_INTROS.length;
  lastVloggerMsg = vi;
  say(VLOGGER_INTROS[vi], '', '', true);
  renderBoost();
}
function progressVlogger(amt) {
  if (!vlogger || (vlogger.state !== 'walkin' && vlogger.state !== 'filming')) return;
  vlogger.pts = Math.min(vlogger.goal, vlogger.pts + amt);
  if (vlogger.pts >= vlogger.goal) {
    vlogger.state = 'success';
    vlogger.wait = 2.6;
    floatText('⭐⭐⭐⭐⭐ VIRAL!', vloggerGroup.position.clone().add(new THREE.Vector3(0, 1.9, 0)), '#ffd166');
    triggerFever('Review Food Vlogger ⭐⭐⭐⭐⭐!');
  }
  renderBoost();
}
function updateVlogger(dt) {
  if (!vlogger) {
    if (!eatCutscene && hasAudience() && (nextVloggerIn -= dt) <= 0) { nextVloggerIn = rand(150, 210); startVlogger(); }
    return;
  }
  vlogger.t += dt;
  const g = vloggerGroup;
  if (vlogger.state === 'walkin') {
    const dx = 0 - g.position.x;
    if (Math.abs(dx) > 0.08) {
      g.position.x += Math.sign(dx) * Math.min(Math.abs(dx), 3.2 * dt);
      vgBody.position.y = Math.abs(Math.sin(vlogger.t * 11)) * 0.1;
    } else {
      vlogger.state = 'filming';
    }
  } else if (vlogger.state === 'filming') {
    g.rotation.y = THREE.MathUtils.lerp(g.rotation.y, 0.25 + Math.sin(vlogger.t * 1.4) * 0.15, 0.08);
    vgBody.position.y = Math.sin(vlogger.t * 3) * 0.03;
    if ((vlogger.flash -= dt) <= 0) {
      vlogger.flash = 1.1;
      spawnSprite(TEX.spark, g.position.clone().add(new THREE.Vector3(0.25, 1.25, 0.35)), new THREE.Vector3(0, 0.4, 0), { life: 0.35, size: 0.45 });
    }
    if ((vlogger.left -= dt) <= 0) {
      vlogger.state = 'leaving';
      floatText('👍 Lumayan nih, ayo ramein lagi!', g.position.clone().add(new THREE.Vector3(0, 1.9, 0)), '#9ad0ff');
      chatMsg('<b>📸 Food Vlogger:</b> Lumayan! Ayo makin ramai pesan & ngobrol pas vlogger datang!', 'event');
    }
  } else if (vlogger.state === 'success') {
    vgBody.position.y = Math.abs(Math.sin(vlogger.t * 10)) * 0.25;
    if ((vlogger.wait -= dt) <= 0) vlogger.state = 'leaving';
  } else if (vlogger.state === 'leaving') {
    g.rotation.y = THREE.MathUtils.lerp(g.rotation.y, -Math.PI / 2, 0.15);
    g.position.x -= 3.4 * dt;
    vgBody.position.y = Math.abs(Math.sin(vlogger.t * 11)) * 0.1;
    if (g.position.x < -8.5) { vloggerGroup.visible = false; vlogger = null; nextVloggerIn = DEMO ? 45 : rand(150, 210); }
  }
}

// ============================== LOOP ANIMASI ==============================
// Cuaca pasar malam (cerah <-> gerimis ringan setiap ~75 detik)
const rainGeo = new THREE.BufferGeometry();
const rainPos = new Float32Array(260 * 3);
for (let i = 0; i < 260; i++) { rainPos[i * 3] = rand(-6, 6); rainPos[i * 3 + 1] = rand(0, 9); rainPos[i * 3 + 2] = rand(-4, 5); }
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rainDrops = new THREE.Points(rainGeo, new THREE.PointsMaterial({ color: 0x9ad0ff, size: 0.06, transparent: true, opacity: 0.55 }));
rainDrops.visible = false; scene.add(rainDrops);
let isRaining = false, weatherTimer = 45;
function setRain(on) {
  isRaining = on; rainDrops.visible = on;
  scene.fog.color.setHex(on ? 0x262140 : 0x3d1f55);
  if (on) {
    toast('🌧️ Gerimis turun! Cocok makan Bakso & Soto hangat!', 'follow');
    chatMsg('<b>🌧️ Cuaca:</b> Hujan gerimis turun di warung...', 'event');
  }
}

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  updateGame(dt); updateFlying(dt); updateSpeech(dt);
  for (const c of customers) c.update(dt);
  for (const v of visitors) v.update(dt);
  updateVlogger(dt);
  vipChairs.forEach((ch, i) => { ch.occupant.position.y = Math.sin(t * 2.5 + i) * 0.025; });
  if (eatCutscene) {
    eatCutscene.left -= dt; eatCutscene.age += dt;
    const p = Math.min(1, eatCutscene.age / 5.5);
    const bite = Math.sin(eatCutscene.age * 7);
    eatArmR.rotation.x = -0.35 + bite * 0.6;
    eatArmR.rotation.z = 0.25 + bite * 0.15;
    eatHead.rotation.x = Math.max(0, bite) * 0.2;
    eatMouth.scale.set(1.3, 0.35 + Math.abs(Math.sin(eatCutscene.age * 12)) * 1.1, 0.6);
    for (const ch of eatFoodSlot.children) { const bs = ch.userData.baseScale || 1.9; ch.scale.setScalar(Math.max(0.45, bs * (1 - p * 0.5))); }
    if (Math.random() < dt * 6) spawnSprite(TEX.steam, new THREE.Vector3(rand(-0.3, 0.3), 43.1, 0.85), new THREE.Vector3(rand(-0.15, 0.15), 0.7, 0), { life: 1.4, size: 0.35, grow: 0.5, opacity: 0.65 });
    if (Math.random() < dt * 5) spawnSprite(TEX.heart, new THREE.Vector3(rand(-1.2, 1.2), 43.6, 0.3), new THREE.Vector3(rand(-0.5, 0.5), rand(1.2, 2.2), 0), { life: 1.4, size: 0.35 });
    camera.position.set(Math.sin(eatCutscene.age * 0.8) * 0.35, 43.7, 4.6);
    camera.lookAt(0, 43.2, 0.4);
    if (eatCutscene.left <= 0) {
      eatCutscene = null; eatStage.visible = false;
      $('eat-banner').classList.add('hidden'); $('hud').classList.remove('cutscene');
      layout();
    }
  }
  updateParticles(dt);
  if ((weatherTimer -= dt) <= 0) { weatherTimer = 75; setRain(!isRaining); }
  if (isRaining && !eatCutscene) {
    const arr = rainGeo.attributes.position.array;
    for (let i = 0; i < arr.length; i += 3) {
      arr[i] -= dt * 0.8; arr[i + 1] -= dt * 9.5;
      if (arr[i + 1] < 0) { arr[i] = rand(-6, 6); arr[i + 1] = 9; }
    }
    rainGeo.attributes.position.needsUpdate = true;
  }

  // api & lampu
  const fireScale = cooking ? 1 + speed() * 0.35 : 0.5;
  for (const f of flames) { f.scale.set(1, fireScale * rand(0.7, 1.3), 1); f.material.color.setHSL(rand(0.03, 0.1), 1, 0.55); }
  fireLight.intensity = (cooking ? 6 + speed() * 3 : 2) * rand(0.8, 1.2);
  lampLight.intensity = 18 + Math.sin(t * 3) * 0.6;
  bulbs.forEach((b, i) => b.scale.setScalar(0.85 + Math.sin(t * 3 + i) * 0.2));
  if (Math.random() < dt * 5) spawnSprite(TEX.steam, new THREE.Vector3(1.45 + rand(-0.12, 0.12), 2.05, -0.1), new THREE.Vector3(rand(-0.1, 0.1), 0.6, 0), { life: 2.2, size: 0.25, grow: 0.6, opacity: 0.6 });

  // animasi penjual
  const talk = speaking ? Math.abs(Math.sin(t * 14)) : 0;
  mouth.scale.set(1.4, 0.4 + talk * 1.2, 0.6);
  head.rotation.z = Math.sin(t * 1.5) * 0.05 + (speaking ? Math.sin(t * 5) * 0.05 : 0);
  head.position.y = 2.62 + (speaking ? Math.abs(Math.sin(t * 7)) * 0.03 : 0);
  if (cheer > 0) {
    cheer -= dt;
    armR.rotation.set(0, 0, 2.6 + Math.sin(t * 12) * 0.3); armL.rotation.set(0, 0, -2.6 - Math.sin(t * 12) * 0.3);
    seller.position.y = Math.abs(Math.sin(t * 10)) * 0.15;
  } else {
    seller.position.y = 0;
    const s = cooking ? speed() : 0.3;
    armR.rotation.set(-0.9 + Math.sin(t * 6 * s) * 0.35, 0, 0.55 + Math.cos(t * 6 * s) * 0.2);
    armL.rotation.set(-0.5, 0, -0.35 + Math.sin(t * 1.3) * 0.05);
    wok.rotation.z = cooking ? Math.sin(t * 5 * s) * 0.08 : 0;
    wokFood.position.y = -0.08 + (cooking ? Math.abs(Math.sin(t * 5 * s)) * 0.1 : 0);
  }
  torso.scale.y = 1 + Math.sin(t * 2) * 0.01;

  renderer.render(scene, camera);
  positionBubble();
});
