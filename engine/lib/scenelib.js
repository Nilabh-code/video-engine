// scenelib.js — shared helpers for video-engine scenes.
// Everything here is deterministic: scenes must be pure functions of t (0..1)
// so frame rendering is resumable and reproducible.
import * as THREE from './three.module.js';
export { THREE };

export const P = {
  bg: '#07070d',
  panel: '#151522',
  panelLight: '#1e1e30',
  accent: '#ff7a18',   // OxAgentworld orange
  cyan: '#22d3ee',
  white: '#f5f5f7',
  dim: '#9a9aa8',
  green: '#4ade80',
  red: '#f87171',
  purple: '#a78bfa',
  gold: '#fbbf24',
  blue: '#60a5fa',
};

export const clamp01 = (t) => Math.min(1, Math.max(0, t));
export const lerp = (a, b, t) => a + (b - a) * t;
export const seg = (t, a, b) => clamp01((t - a) / (b - a || 1e-9));
export const ease = {
  in: (t) => t * t,
  out: (t) => 1 - (1 - t) * (1 - t),
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inOut: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  outBack: (t) => {
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
};

// Deterministic PRNG (LCG) — same seed => same "random" every render.
export function rng(seed = 1) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ---------- text ----------
const _canvasCache = new Map();
function textCanvas(text, { size = 128, color = P.white, weight = 700, family = 'system-ui, "Segoe UI", Roboto, "DejaVu Sans", sans-serif', letterSpacing = 0 } = {}) {
  const key = [text, size, color, weight, family, letterSpacing].join('|');
  if (_canvasCache.has(key)) return _canvasCache.get(key);
  const probe = document.createElement('canvas').getContext('2d');
  const font = `${weight} ${size}px ${family}`;
  probe.font = font;
  let w = probe.measureText(text).width;
  if (letterSpacing) w += letterSpacing * Math.max(0, text.length - 1);
  const pad = 24;
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.ceil(w + pad * 2));
  c.height = Math.max(2, Math.ceil(size * 1.45));
  const g = c.getContext('2d');
  g.font = font;
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.fillStyle = color;
  if (letterSpacing) {
    let x = pad;
    for (const ch of text) {
      g.fillText(ch, x, c.height / 2);
      x += g.measureText(ch).width + letterSpacing;
    }
  } else {
    g.fillText(text, pad, c.height / 2);
  }
  const rec = { canvas: c, w: c.width, h: c.height };
  _canvasCache.set(key, rec);
  return rec;
}

// World-space text plane. `size` = world height of the text box.
export function textPlane(THREE_, text, opts = {}) {
  const T = THREE_ || THREE;
  const { size = 1, ...rest } = opts;
  const rec = textCanvas(text, rest);
  const tex = new T.CanvasTexture(rec.canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.minFilter = T.LinearFilter;
  const mat = new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: T.DoubleSide });
  const mesh = new T.Mesh(new T.PlaneGeometry(size * (rec.w / rec.h), size), mat);
  mesh.userData.aspect = rec.w / rec.h;
  return mesh;
}

// Multi-line text: stacked planes in a Group. Returns {group, setOpacity, width, height}.
export function textBlock(THREE_, lines, opts = {}) {
  const T = THREE_ || THREE;
  const { size = 0.5, lineHeight = 1.5, color = P.white, weight = 600, ...rest } = opts;
  const group = new T.Group();
  const meshes = lines.map((line, i) => {
    const m = textPlane(T, line, { size, color, weight, ...rest });
    m.position.y = -i * size * lineHeight;
    group.add(m);
    return m;
  });
  // center the block on its first line's x extent (approximate via widest line)
  let maxW = 0;
  for (const m of meshes) maxW = Math.max(maxW, m.geometry.parameters.width);
  for (const m of meshes) m.position.x = -maxW / 2 + m.geometry.parameters.width / 2;
  group.userData.setOpacity = (o) => { for (const m of meshes) m.material.opacity = o; };
  group.userData.width = maxW;
  group.userData.height = size * lineHeight * lines.length;
  return group;
}

// ---------- shapes ----------
export function roundedCard(T, w, h, r, color, opts = {}) {
  const { opacity = 1 } = opts;
  const s = new T.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const geo = new T.ShapeGeometry(s);
  const mat = new T.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, side: T.DoubleSide });
  return new T.Mesh(geo, mat);
}

export function lightRig(T, scene, opts = {}) {
  const { ambient = 0.6, key = 1.2, fill = 0.45, keyPos = [5, 7, 7], fillPos = [-6, -3, 5] } = opts;
  scene.add(new T.AmbientLight(0xffffff, ambient));
  const d = new T.DirectionalLight(0xffffff, key);
  d.position.set(...keyPos);
  scene.add(d);
  const f = new T.DirectionalLight(0xffffff, fill);
  f.position.set(...fillPos);
  scene.add(f);
}

export function particleField(T, n, opts = {}) {
  const { spread = 20, color = P.white, size = 0.06, seed = 7, opacity = 0.7 } = opts;
  const r = rng(seed);
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const th = r() * Math.PI * 2;
    const ph = Math.acos(2 * r() - 1);
    const rad = spread * (0.3 + 0.7 * r());
    pos[i * 3] = rad * Math.sin(ph) * Math.cos(th);
    pos[i * 3 + 1] = rad * Math.sin(ph) * Math.sin(th);
    pos[i * 3 + 2] = rad * Math.cos(ph);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  const mat = new T.PointsMaterial({ color, size, transparent: opacity < 1, opacity, sizeAttenuation: true, depthWrite: false });
  return new T.Points(geo, mat);
}

// Glowing orb (basic material reads as emissive on dark bg).
export function glowOrb(T, r, color, opts = {}) {
  const { halo = true, haloScale = 2.6, haloOpacity = 0.25 } = opts;
  const g = new T.Group();
  g.add(new T.Mesh(new T.SphereGeometry(r, 24, 18), new T.MeshBasicMaterial({ color })));
  if (halo) {
    const hc = document.createElement('canvas');
    hc.width = hc.height = 128;
    const hg = hc.getContext('2d');
    const grad = hg.createRadialGradient(64, 64, 4, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,0.9)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.28)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    hg.fillStyle = grad;
    hg.fillRect(0, 0, 128, 128);
    const tex = new T.CanvasTexture(hc);
    const sprite = new T.Sprite(new T.SpriteMaterial({ map: tex, color, transparent: true, opacity: haloOpacity, depthWrite: false, blending: T.AdditiveBlending }));
    sprite.scale.setScalar(r * haloScale);
    g.add(sprite);
  }
  return g;
}