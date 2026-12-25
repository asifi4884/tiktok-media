// Deterministic 3D + motion renderer for TikTok news videos.
// window.__SPEC (spec JSON) and window.__TIM ([{start,dur,lead,ad}] per scene) are injected before load.
// window.renderAt(t) draws the frame at global time t (seconds). window.__ready resolves when assets are ready.
//
// Layout rules (TikTok safe area): header 340-460 px, content 470-1215 px, captions 1250-1450 px,
// nothing important below 1460 px or in the right 150 px. The phone never enters the header band.
import * as THREE from 'three';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';

const SPEC = window.__SPEC, TIM = window.__TIM;
const W = 1080, H = 1920, CXp = 495;           // CXp: centre of the safe area (60..930)
const PXU = 1920 / (2 * 10 * Math.tan(15 * Math.PI / 180)); // pixels per world unit at z=0
const COL = { red: '#ff453a', orange: '#ff9f0a', blue: '#0a84ff', green: '#30d158', purple: '#bf5af2', teal: '#64d2ff',
  white: '#f5f5f7', gray: '#9a9aa6', pink: '#ff3b8d', yellow: '#ffd60a' };
const GRAD2 = { red: '#ff3796', orange: '#ff468c', blue: '#af52ff', green: '#28c8d2', purple: '#ff46aa', teal: '#786eff' };
const HL = '#ffd60a'; // caption highlight (yellow)
const col = c => COL[c] || c || COL.blue;
const col2 = c => GRAD2[c] || '#ff46aa';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const eOut = x => 1 - Math.pow(1 - clamp(x), 3);
const eIO = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const eBack = x => { x = clamp(x); const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const prog = (t, s, d = 0.45) => eOut((t - s) / d);
const lerp = (a, b, k) => a + (b - a) * k;
const total = TIM.reduce((s, x) => s + x.dur, 0);
const ACC = SPEC.accent || 'blue';
const A = col(ACC), A2 = col2(ACC);
const TR = 0.32;
// world y for a pixel row (z=0 plane), and x for a pixel column
const wy = py => (960 - py) / PXU, wx = px => (px - 540) / PXU;

// ---------- chrome ----------
const $ = id => document.getElementById(id);
document.documentElement.style.setProperty('--a', A);
document.documentElement.style.setProperty('--b', A2);
$('kicker').textContent = SPEC.kicker || 'iPHONE XƏBƏRLƏRİ';
$('date').textContent = SPEC.date || '';
$('bar').firstElementChild.style.background = `linear-gradient(90deg, ${A}, ${A2})`;
const steps = SPEC.scenes.map(() => { const b = document.createElement('b'); $('steps').appendChild(b); return b; });

// ---------- helpers ----------
const el = (tag, cls, html, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (parent) parent.appendChild(e); return e; };
const SVGNS = 'http://www.w3.org/2000/svg';
const sv = (tag, attrs, parent) => { const e = document.createElementNS(SVGNS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const words = s => esc(s).split(/\s+/).filter(Boolean);
function setS(e, o) { for (const k in o) e.style[k] = o[k]; }
function inAnim(e, a, dy = 40, dx = 0, sc = 0.92) {
  e.style.opacity = a; e.style.transform = `translate(${(1 - a) * dx}px, ${(1 - a) * dy}px) scale(${lerp(sc, 1, a)})`;
}
function titleEl(s, parent, top = 470) {
  if (!s.title && !s.heading) return null;
  const h = el('div', 'h1', `${esc(s.title || s.heading)}${s.title2 ? `<br><span class="grad">${esc(s.title2)}</span>` : ''}`, parent);
  h.style.top = top + 'px'; return h;
}

// ---------- 3D devices (three.js) ----------
// Every device is built from simple shapes (no logos, no real UI). A scene picks one with "device":
// phone | watch | airpods | laptop | tablet | tag | duo (two phones side by side, for comparisons).
const canvas = $('gl');
const R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
R.setPixelRatio(1); R.setSize(W, H, false);
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
R.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(R);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 100); cam.position.set(0, 0, 10);
const L1 = new THREE.PointLight(new THREE.Color(A), 60, 30); L1.position.set(-4, 3, 4); scene.add(L1);
const L2 = new THREE.PointLight(new THREE.Color(A2), 60, 30); L2.position.set(4, -2, 3); scene.add(L2);
scene.add(new THREE.DirectionalLight(0xffffff, 1.2).translateX(2).translateY(4).translateZ(6));

function rr(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
}
function rrPath(w, h, r) { const p = new THREE.Path(rr(w, h, r).getPoints(48)); return p; }
function planeUV(geo) {
  geo.computeBoundingBox(); const b = geo.boundingBox, p = geo.attributes.position, uv = geo.attributes.uv;
  for (let k = 0; k < p.count; k++) uv.setXY(k, (p.getX(k) - b.min.x) / (b.max.x - b.min.x), (p.getY(k) - b.min.y) / (b.max.y - b.min.y));
  uv.needsUpdate = true; return geo;
}
function ring(w, h, r, th) { const s = rr(w, h, r); s.holes.push(rrPath(w - th * 2, h - th * 2, r - th)); return new THREE.ShapeGeometry(s, 32); }
const METAL0 = 0x8e9098;
const newMetal = () => new THREE.MeshPhysicalMaterial({ color: METAL0, metalness: 1, roughness: 0.26, clearcoat: 0.4, clearcoatRoughness: 0.2 });
const lensMat = new THREE.MeshPhysicalMaterial({ color: 0x0b0b12, metalness: 0.3, roughness: 0.05, clearcoat: 1, envMapIntensity: 2.5 });
const lensRing = new THREE.MeshPhysicalMaterial({ color: 0xb8bac2, metalness: 1, roughness: 0.2 });
const whiteMat = new THREE.MeshPhysicalMaterial({ color: 0xf2f2f5, metalness: 0, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.15 });
const darkMat = new THREE.MeshPhysicalMaterial({ color: 0x1a1a20, metalness: 0.2, roughness: 0.5 });
function lens(g, x, y, z, r = 0.12) {
  const rg = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.06, 40), lensRing); rg.rotation.x = Math.PI / 2; rg.position.set(x, y, z); g.add(rg);
  const l = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.75, r * 0.75, 0.065, 40), lensMat); l.rotation.x = Math.PI / 2; l.position.set(x, y, z - 0.005); g.add(l);
}
function screenCanvas(cw, ch) {
  const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  return { cv, ctx: cv.getContext('2d'), tex };
}
// a slab with a screen: phone, tablet, watch case, each half of "duo"
function makeSlab(o) {
  const g = new THREE.Group(), metal = newMetal();
  const { w, h, d, r } = o, FZ = d / 2 + 0.04, inset = o.inset || 0.035;
  const sc = screenCanvas(o.cw, o.ch);
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(rr(w, h, r), { depth: d, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.035, bevelSegments: 8, curveSegments: 24 }), metal);
  body.geometry.translate(0, 0, -d / 2); g.add(body);
  const bez = new THREE.Mesh(new THREE.ShapeGeometry(rr(w + 0.03, h + 0.03, r + 0.01), 24), new THREE.MeshBasicMaterial({ color: 0x050507 }));
  bez.position.z = FZ - 0.004; g.add(bez);
  const scr = new THREE.Mesh(planeUV(new THREE.ShapeGeometry(rr(w - inset * 2, h - inset * 2, Math.max(0.02, r - inset)), 24)), new THREE.MeshBasicMaterial({ map: sc.tex, toneMapped: false }));
  scr.position.z = FZ - 0.003; g.add(scr);
  const glass = new THREE.Mesh(new THREE.ShapeGeometry(rr(w + 0.03, h + 0.03, r + 0.01), 24),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.12, clearcoat: 1, envMapIntensity: 2.2 }));
  glass.position.z = FZ; g.add(glass);
  const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(HL), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const ringGlowMat = ringMat.clone();
  const edge = new THREE.Mesh(ring(w + 0.07, h + 0.07, r + 0.03, 0.035), ringMat); edge.position.z = FZ + 0.002; g.add(edge);
  const edgeGlow = new THREE.Mesh(ring(w + 0.2, h + 0.2, r + 0.1, 0.12), ringGlowMat); edgeGlow.position.z = FZ + 0.001; g.add(edgeGlow);
  const backMat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(A).lerp(new THREE.Color(0x222228), 0.65), metalness: 0.2, roughness: 0.35, clearcoat: 1 });
  const back = new THREE.Mesh(new THREE.ShapeGeometry(rr(w + 0.02, h + 0.02, r), 24), backMat);
  back.position.z = -d / 2 - 0.037; back.rotation.y = Math.PI; g.add(back);
  let cam = [0, 0, -0.2];
  if (o.cams === 'phone') {
    const px = w / 2 - 0.41, py = h / 2 - 0.48;
    const plat = new THREE.Mesh(new THREE.ExtrudeGeometry(rr(0.66, 0.66, 0.16), { depth: 0.03, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 4 }), metal);
    plat.position.set(px, py, -d / 2 - 0.07); g.add(plat);
    for (const [lx, ly] of [[-0.15, 0.15], [-0.15, -0.15], [0.15, 0]]) lens(g, px + lx, py + ly, -d / 2 - 0.1);
    for (const [y0, y1, sd] of [[0.55, 0.85, -1], [0.25, 0.45, -1], [0.3, 0.75, 1]]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.03, y1 - y0, 0.05), metal); b.position.set(sd * (w / 2 + 0.045), (y0 + y1) / 2, 0); g.add(b);
    }
    cam = [px, py, -0.2];
  } else if (o.cams === 'tablet') {
    lens(g, w / 2 - 0.28, h / 2 - 0.28, -d / 2 - 0.07, 0.1); cam = [w / 2 - 0.28, h / 2 - 0.28, -0.2];
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.025, 20), new THREE.MeshBasicMaterial({ color: 0x222230 })); dot.position.set(0, h / 2 - 0.045, FZ + 0.001); g.add(dot);
  }
  const anch = { top: [0, h / 2, FZ], island: [0, h / 2 - 0.14, FZ], edgeL: [-w / 2 - 0.02, h * 0.12, 0.02], edgeR: [w / 2 + 0.02, -h * 0.03, 0.02],
    corner: [-w / 2 + 0.07, h / 2 - 0.08, FZ], screen: [0, 0, FZ], bottom: [0, -h / 2 + 0.05, FZ], camera: cam, bezelL: [-w / 2 + 0.005, h * 0.3, FZ] };
  return { g, sc, metal, ringMat, ringGlowMat, anch, island: !!o.island, kind: o.kind || 'phone' };
}
const PW = 1.46, PH = 3.0, PD = 0.1, PR = 0.24;
const BUILD = {
  phone: () => { const s = makeSlab({ w: PW, h: PH, d: PD, r: PR, cw: 600, ch: 1240, island: true, cams: 'phone' }); s.fit = 1; s.screens = [s]; return s; },
  tablet: () => { const s = makeSlab({ w: 2.2, h: 3.0, d: 0.07, r: 0.17, cw: 880, ch: 1200, inset: 0.09, cams: 'tablet', kind: 'tablet' }); s.fit = 1; s.screens = [s]; return s; },
  watch: () => {
    const s = makeSlab({ w: 1.05, h: 1.25, d: 0.3, r: 0.3, cw: 420, ch: 500, inset: 0.07, cams: 'none', kind: 'watch' }); // fit below
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.12, 32), s.metal); crown.rotation.z = Math.PI / 2; crown.position.set(0.6, 0.22, 0); s.g.add(crown);
    const btn = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.28, 0.12), s.metal); btn.position.set(0.56, -0.2, 0); s.g.add(btn);
    const bandMat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(A).lerp(new THREE.Color(0x15151b), 0.55), metalness: 0, roughness: 0.65, clearcoat: 0.3 });
    for (const sd of [1, -1]) {
      const band = new THREE.Mesh(new THREE.ExtrudeGeometry(rr(0.84, 1.0, 0.2), { depth: 0.14, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 4 }), bandMat);
      band.geometry.translate(0, sd * 0.5, -0.07); band.position.set(0, sd * 0.58, -0.06); band.rotation.x = -sd * 0.28; s.g.add(band);
    }
    s.anch.crown = [0.66, 0.22, 0]; s.anch.band = [0, -1.3, 0.1]; s.anch.edgeL = [-0.55, 0.2, 0.05]; s.anch.edgeR = [0.55, -0.2, 0.05];
    s.fit = 0.92; s.screens = [s]; return s;
  },
  airpods: () => {
    const g = new THREE.Group();
    const cs = new THREE.Mesh(new THREE.ExtrudeGeometry(rr(1.5, 1.2, 0.42), { depth: 0.5, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 10, curveSegments: 24 }), whiteMat);
    cs.geometry.translate(0, 0, -0.25); cs.position.y = -0.75; g.add(cs);
    const seam = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.012, 0.01), darkMat); seam.position.set(0, -0.42, 0.375); g.add(seam);
    const led = new THREE.Mesh(new THREE.CircleGeometry(0.035, 20), new THREE.MeshBasicMaterial({ color: 0x30d158, toneMapped: false })); led.position.set(0, -0.72, 0.376); g.add(led);
    const buds = [];
    for (const sd of [-1, 1]) {
      const b = new THREE.Group();
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 32, 24), whiteMat); head.scale.set(1, 1.05, 0.95); b.add(head);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 16), darkMat); tip.position.set(-sd * 0.16, 0.02, 0.12); tip.scale.set(1, 1, 0.6); b.add(tip);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.07, 0.8, 24), whiteMat); stem.position.set(0, -0.48, 0); b.add(stem);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.073, 0.073, 0.03, 24), lensRing); cap.position.set(0, -0.89, 0); b.add(cap);
      b.position.set(sd * 0.42, 0.85, 0.05); b.rotation.z = sd * 0.22; g.add(b); buds.push(b);
    }
    return { g, fit: 1, screens: [], anch: { top: [0, 1.15, 0.2], screen: [0, -0.75, 0.4], edgeL: [-0.8, -0.6, 0.2], edgeR: [0.8, -0.6, 0.2], bud: [-0.42, 0.85, 0.2],
      case: [0, -0.75, 0.4], bottom: [0, -1.35, 0.2], camera: [0, 0, 0] },
      anim(t) { buds.forEach((b, k) => { b.position.y = 0.85 + 0.06 * Math.sin(t * 2 + k * 1.3); b.rotation.y = 0.3 * Math.sin(t * 0.9 + k); }); } };
  },
  laptop: () => {
    const g = new THREE.Group(), metal = newMetal(), inner = new THREE.Group(); g.add(inner);
    const LW = 2.5, LD = 1.7, LH = 1.6;
    const base = new THREE.Mesh(new THREE.ExtrudeGeometry(rr(LW, LD, 0.1), { depth: 0.06, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 4 }), metal);
    base.rotation.x = -Math.PI / 2; inner.add(base);
    const kb = new THREE.Mesh(new THREE.PlaneGeometry(LW * 0.86, LD * 0.42), darkMat); kb.rotation.x = -Math.PI / 2; kb.position.set(0, 0.085, -0.22); inner.add(kb);
    const tp = new THREE.Mesh(new THREE.PlaneGeometry(LW * 0.34, LD * 0.3), new THREE.MeshPhysicalMaterial({ color: 0x9a9ca4, metalness: 0.6, roughness: 0.4 }));
    tp.rotation.x = -Math.PI / 2; tp.position.set(0, 0.083, 0.5); inner.add(tp);
    const sc = screenCanvas(960, 620);
    const lid = new THREE.Group(); lid.position.set(0, 0.07, -LD / 2 + 0.02); inner.add(lid);
    const lb = new THREE.Mesh(new THREE.ExtrudeGeometry(rr(LW, LH, 0.1), { depth: 0.035, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 4 }), metal);
    lb.position.set(0, LH / 2, -0.035); lid.add(lb);
    const bz = new THREE.Mesh(new THREE.ShapeGeometry(rr(LW - 0.02, LH - 0.02, 0.09), 16), new THREE.MeshBasicMaterial({ color: 0x050507 })); bz.position.set(0, LH / 2, 0.016); lid.add(bz);
    const scr = new THREE.Mesh(planeUV(new THREE.ShapeGeometry(rr(LW - 0.14, LH - 0.16, 0.04), 16)), new THREE.MeshBasicMaterial({ map: sc.tex, toneMapped: false }));
    scr.position.set(0, LH / 2 + 0.01, 0.018); lid.add(scr);
    inner.position.y = -0.55; inner.rotation.x = 0.32;
    const me = { g, sc, metal, fit: 1, island: false, kind: 'laptop', lid,
      anch: { top: [0, 1.25, -0.4], screen: [0, 0.55, -0.6], edgeL: [-1.25, 0.5, -0.6], edgeR: [1.25, 0.5, -0.6], keyboard: [0, -0.5, 0.0], bottom: [0, -0.75, 0.6], camera: [0, 1.2, -0.6] },
      anim(t, lt) { lid.rotation.x = lerp(Math.PI / 2 - 0.05, -0.28, eOut((lt - 0.05) / 0.9)); } };
    me.screens = [me]; return me;
  },
  tag: () => {
    const g = new THREE.Group();
    const puck = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.2, 64), whiteMat); puck.rotation.x = Math.PI / 2; g.add(puck);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.95, 64, 24, 0, Math.PI * 2, 0, Math.PI / 2), whiteMat); dome.rotation.x = Math.PI / 2; dome.scale.set(1, 0.18, 1); dome.position.z = 0.1; g.add(dome);
    const backm = new THREE.Mesh(new THREE.SphereGeometry(0.93, 64, 24, 0, Math.PI * 2, 0, Math.PI / 2), newMetal()); backm.rotation.x = -Math.PI / 2; backm.scale.set(1, 0.22, 1); backm.position.z = -0.1; g.add(backm);
    const ringm = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.012, 8, 64), new THREE.MeshPhysicalMaterial({ color: 0xd8d8de, metalness: 0, roughness: 0.3 })); ringm.position.z = 0.27; g.add(ringm);
    return { g, fit: 1.45, screens: [], anch: { top: [0, 0.95, 0], screen: [0, 0, 0.28], edgeL: [-0.95, 0, 0], edgeR: [0.95, 0, 0], bottom: [0, -0.95, 0], camera: [0, 0, -0.3] } };
  },
  duo: () => {
    const g = new THREE.Group(), a = BUILD.phone(), b = BUILD.phone();
    a.g.position.x = -0.95; b.g.position.x = 0.95; a.g.rotation.y = 0.12; b.g.rotation.y = -0.12; g.add(a.g); g.add(b.g);
    const off = (p, dx) => [p[0] + dx, p[1], p[2]];
    const anch = { left: off(a.anch.screen, -0.95), right: off(b.anch.screen, 0.95), top: [0, 1.5, 0.1], bottom: [0, -1.5, 0.1], screen: [0, 0, 0.1],
      edgeL: off(a.anch.edgeL, -0.95), edgeR: off(b.anch.edgeR, 0.95), topL: off(a.anch.top, -0.95), topR: off(b.anch.top, 0.95) };
    return { g, fit: 0.9, screens: [a, b], parts: [a, b], anch, kind: 'duo' };
  },
};
const USED = new Set(['phone']);
SPEC.scenes.forEach(s => { if (s.device && BUILD[s.device]) USED.add(s.device); });
const DEV = {};
for (const k of USED) { DEV[k] = BUILD[k](); DEV[k].g.visible = false; scene.add(DEV[k].g); }
const phone = DEV.phone.g;
let curDev = 'phone';
const _v = new THREE.Vector3();
function proj(name) {
  const d = DEV[curDev] || DEV.phone, a = d.anch[name] || d.anch.screen;
  _v.set(a[0], a[1], a[2]).applyMatrix4(d.g.matrixWorld).project(cam);
  return { x: (_v.x + 1) / 2 * W, y: (1 - _v.y) / 2 * H };
}
// body colour per scene ("color": "orange" | "blue" | "#hex" | …); default titanium grey
function tint(d, c) {
  const parts = d.parts || [d];
  parts.forEach((p, k) => { if (!p.metal) return; const cc = Array.isArray(c) ? c[k] : c;
    p.metal.color.set(METAL0); if (cc) p.metal.color.lerp(new THREE.Color(col(cc)), 0.75); });
}

// screen texture: abstract wallpaper + optional big text (+ Dynamic Island on phones). No logos, no real UI.
let sx = null;
function fitFont(ctx, txt, weight, size, maxW) {
  ctx.font = `${weight} ${size}px Inter`; const w = ctx.measureText(txt).width;
  if (w > maxW) { size = Math.floor(size * maxW / w); ctx.font = `${weight} ${size}px Inter`; }
  return size;
}
function paintScreen(d, t, cfg) {
  const x = d.sc.ctx, w = d.sc.cv.width, h = d.sc.cv.height, k = w / 600; sx = x;
  const g = x.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, A); g.addColorStop(0.55, A2); g.addColorStop(1, '#120a2a');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  for (let j = 0; j < 3; j++) {
    const r = (260 + j * 60) * k, cx = w / 2 + Math.sin(t * 0.6 + j * 2) * 160 * k, cy = h * (0.34 + j * 0.21) + Math.cos(t * 0.5 + j) * 90 * k;
    const rg = x.createRadialGradient(cx, cy, 0, cx, cy, r); rg.addColorStop(0, j % 2 ? 'rgba(255,255,255,.35)' : 'rgba(255,120,200,.35)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = rg; x.fillRect(0, 0, w, h);
  }
  const kind = d.kind || 'phone';
  if (!cfg.big && !cfg.ui) { // idle content that makes each device read as itself
    if (kind === 'watch') {
      x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(0, 0, w, h); x.textAlign = 'center';
      x.fillStyle = '#fff'; x.font = '800 130px Inter'; x.fillText('10:09', w / 2, h * 0.5);
      x.strokeStyle = '#ff453a'; x.lineWidth = 8; x.beginPath();
      for (let i = 0; i <= 40; i++) { const px = 60 + i * (w - 120) / 40, py = h * 0.72 + (i % 10 === 5 ? -40 : i % 10 === 6 ? 30 : 0); i ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke();
    } else if (kind === 'tablet' || kind === 'laptop') {
      const cols = kind === 'tablet' ? 5 : 8, rows = kind === 'tablet' ? 4 : 1, s = w / (cols + 1.6), gap = (w - cols * s) / (cols + 1);
      const pal = [A, A2, '#30d158', '#ff9f0a', '#ffd60a', '#64d2ff', '#ff453a', '#bf5af2'];
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        x.fillStyle = pal[(r * cols + c) % pal.length]; x.globalAlpha = 0.85; x.beginPath();
        x.roundRect(gap + c * (s + gap), kind === 'laptop' ? h - s - 30 : 120 + r * (s + gap * 1.4), s * 0.86, s * 0.86, s * 0.22); x.fill();
      }
      x.globalAlpha = 1;
    }
  }
  if (cfg.big) {
    const a = cfg.bigA ?? 1;
    x.fillStyle = `rgba(8,6,16,${0.45 * a})`; x.fillRect(0, 0, w, h);
    x.globalAlpha = a; x.textAlign = 'center'; x.fillStyle = '#fff';
    const base = Math.min(w, h * 0.6);
    const fs = fitFont(x, cfg.big, 900, Math.round(base * 0.34), w * 0.86);
    const yb = h * 0.5 + fs * 0.3; x.fillText(cfg.big, w / 2, yb);
    if (cfg.small) { x.fillStyle = HL; const f2 = fitFont(x, cfg.small, 900, Math.round(base * 0.14), w * 0.86); x.fillText(cfg.small, w / 2, yb + f2 * 1.45); }
    x.globalAlpha = 1;
  }
  if (cfg.ui && w === 600) drawUI(cfg.ui);
  if (d.island) {
    const iw = cfg.islandW ?? 180, ih = cfg.islandH ?? 52;
    if (cfg.islandGhost) { x.strokeStyle = 'rgba(255,255,255,.75)'; x.setLineDash([12, 10]); x.lineWidth = 4;
      x.beginPath(); x.roundRect(210, 34, 180, 52, 26); x.stroke(); x.setLineDash([]); }
    x.fillStyle = '#000'; x.beginPath(); x.roundRect(300 - iw / 2, 60 - ih / 2, iw, ih, ih / 2); x.fill();
  }
  if (cfg.noUdc && w === 600) { // crossed-out under-display camera spot
    const a = cfg.noUdc; x.globalAlpha = a; x.strokeStyle = '#ff453a'; x.lineWidth = 10;
    x.beginPath(); x.arc(300, 250, 56, 0, Math.PI * 2); x.stroke();
    x.beginPath(); x.moveTo(260, 210); x.lineTo(340, 290); x.stroke(); x.globalAlpha = 1;
  }
  d.sc.tex.needsUpdate = true;
}
// "how-to" screen: a header and a list of rows; one row is tapped (hl) and may switch a toggle on.
// ui = {header, items: [{t, toggle?: bool, value?: str}], hl: index, tap: 0..1 (tap progress), on: 0..1 (toggle progress)}
function drawUI(ui) {
  sx.fillStyle = '#0b0b10'; sx.fillRect(0, 0, 600, 1240);
  sx.textAlign = 'left'; sx.fillStyle = '#fff'; sx.font = '800 58px Inter';
  sx.fillText(ui.header || '', 36, 190);
  if (ui.path) { sx.font = '600 30px Inter'; sx.fillStyle = '#9a9aa6'; sx.fillText(ui.path, 36, 132); }
  const items = ui.items || [], rh = 118, y0 = 240, x0 = 24, w = 552;
  sx.fillStyle = '#1c1c24'; sx.beginPath(); sx.roundRect(x0, y0, w, rh * items.length, 34); sx.fill();
  items.forEach((it, k) => {
    const y = y0 + k * rh, hl = k === ui.hl;
    if (hl) { const a = ui.tap ?? 1;
      sx.fillStyle = `rgba(255,214,10,${0.18 + 0.22 * a})`; sx.beginPath(); sx.roundRect(x0 + 6, y + 6, w - 12, rh - 12, 28); sx.fill();
      sx.strokeStyle = HL; sx.lineWidth = 5; sx.beginPath(); sx.roundRect(x0 + 6, y + 6, w - 12, rh - 12, 28); sx.stroke(); }
    if (k > 0 && !hl && k - 1 !== ui.hl) { sx.fillStyle = 'rgba(255,255,255,.08)'; sx.fillRect(x0 + 30, y, w - 60, 2); }
    sx.fillStyle = '#fff'; sx.font = (hl ? '800 ' : '600 ') + '44px Inter'; sx.textAlign = 'left';
    sx.fillText(it.t, x0 + 34, y + rh / 2 + 15);
    if (it.toggle) {
      const on = hl ? (ui.on ?? 0) : (it.on ? 1 : 0), tx = x0 + w - 140, ty = y + rh / 2 - 30;
      sx.fillStyle = on > 0.5 ? '#30d158' : '#3a3a44'; sx.beginPath(); sx.roundRect(tx, ty, 104, 60, 30); sx.fill();
      sx.fillStyle = '#fff'; sx.beginPath(); sx.arc(tx + 30 + 44 * on, ty + 30, 25, 0, Math.PI * 2); sx.fill();
    } else {
      sx.textAlign = 'right'; sx.fillStyle = '#8a8a96'; sx.font = '600 40px Inter';
      sx.fillText((it.value ? it.value + '  ' : '') + '›', x0 + w - 30, y + rh / 2 + 14);
    }
  });
  if (ui.hl != null && ui.tap != null && ui.tap > 0 && ui.tap < 1) { // tap ripple
    const y = y0 + ui.hl * rh + rh / 2, r = 30 + 90 * ui.tap;
    sx.strokeStyle = `rgba(255,255,255,${1 - ui.tap})`; sx.lineWidth = 8; sx.beginPath(); sx.arc(x0 + w - 120, y, r, 0, Math.PI * 2); sx.stroke();
    sx.fillStyle = `rgba(255,255,255,${0.7 * (1 - ui.tap)})`; sx.beginPath(); sx.arc(x0 + w - 120, y, 34, 0, Math.PI * 2); sx.fill();
  }
  if (ui.note) { sx.textAlign = 'center'; sx.fillStyle = HL; sx.font = '800 40px Inter'; sx.fillText(ui.note, 300, y0 + rh * items.length + 80); }
  sx.textAlign = 'left';
}

// floating particles for depth
const pc = document.createElement('canvas'); pc.width = pc.height = 64; const px = pc.getContext('2d');
const prg = px.createRadialGradient(32, 32, 0, 32, 32, 32); prg.addColorStop(0, 'rgba(255,255,255,1)'); prg.addColorStop(1, 'rgba(255,255,255,0)'); px.fillStyle = prg; px.fillRect(0, 0, 64, 64);
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const NP = 140, pp = new Float32Array(NP * 3), pbase = [];
for (let k = 0; k < NP; k++) pbase.push([rnd() * 8 - 4, rnd() * 14 - 7, rnd() * -10 + 2, 0.2 + rnd() * 0.5]);
const pgeo = new THREE.BufferGeometry(); pgeo.setAttribute('position', new THREE.BufferAttribute(pp, 3));
scene.add(new THREE.Points(pgeo, new THREE.PointsMaterial({ size: 0.07, map: new THREE.CanvasTexture(pc), transparent: true, depthWrite: false,
  blending: THREE.AdditiveBlending, color: new THREE.Color(A2).lerp(new THREE.Color(0xffffff), 0.4), opacity: 0.7 })));

// ---------- poses (all keep the phone inside the content band 480..1215 px unless zoomed) ----------
// a pose places the phone: x,y in world units, s = scale (1 = 3.0 units tall), rx/ry/rz rotation
const POSE_OFF = { x: 0, y: 0.4, z: -32, s: 0.45, rx: 0.3, ry: 6.5, rz: 0.4 }; // recedes into the distance
const POSE_EXIT = { x: -6.5, y: 1.0, z: -3, s: 0.4, rx: 0.4, ry: -3.5, rz: 0.8 };   // flies out to the left (device change)
const POSE_ENTER = { x: 5.5, y: -1.0, z: -3, s: 0.45, rx: -0.3, ry: 4, rz: -0.6 };   // flies in from the right (device change)
const SCREENLESS = { airpods: 1, tag: 1 };
function band(s, topPx, botPx) { // centre y so the phone (height 3*s) sits centred between two pixel rows
  return wy((topPx + botPx) / 2); }
const POSES = {
  // phone right of centre, callouts on the left
  right: t => ({ x: wx(705), y: band(0.5, 640, 1215), z: 0, s: 0.5, rx: 0.08 + 0.04 * Math.sin(t), ry: -0.25 + 0.22 * Math.sin(t * 0.7), rz: 0.02 * Math.sin(t * 0.8) }),
  // centred, upright, slow sway
  front: t => ({ x: wx(CXp), y: wy(905), z: 0, s: 0.62, rx: 0.06 + 0.03 * Math.sin(t), ry: 0.28 * Math.sin(t * 0.6), rz: 0 }),
  // close-up of the top-left corner (bezel); phone runs off the bottom-right
  corner: t => { const s = 1.9, cx = 300, cy = 760; return { x: wx(cx) + 0.73 * s, y: wy(cy) - 1.5 * s, z: 0, s, rx: 0.05, ry: 0.22 + 0.05 * Math.sin(t * 0.8), rz: 0 }; },
  // close-up of the top of the screen (Dynamic Island)
  island: t => { const s = 1.6; return { x: wx(CXp), y: wy(770) - 1.36 * s, z: 0, s, rx: -0.12, ry: 0.08 * Math.sin(t * 0.6), rz: 0 }; },
  // back with the camera
  back: t => ({ x: wx(CXp), y: band(0.5, 640, 1215), z: 0, s: 0.5, rx: 0.1, ry: Math.PI + 0.3 * Math.sin(t * 0.7), rz: 0 }),
  // big and readable screen for how-to steps (bottom of the phone may pass under the captions)
  screen: t => ({ x: wx(CXp), y: wy(962), z: 0, s: 0.72, rx: 0.04, ry: 0.1 * Math.sin(t * 0.6), rz: 0 }), // 575..1348 px, rows in the top half
  // slow full spin
  spin: t => ({ x: wx(CXp), y: band(0.5, 640, 1215), z: 0, s: 0.5, rx: 0.1, ry: t * 0.9, rz: 0 }),
};

// ---------- scene builders ----------
// each returns {el, caps, update(lt, dur), pose(lt) -> pose|null, screen(lt) -> screen cfg, fx(lt) -> {edge}}
const B = {};

B.hook = (s, i) => {
  const e = el('div', 'scene');
  const h = el('div', 'hook', null, e);
  el('span', 'l1', words(s.title1).map(w => `<span class="w">${w}</span>`).join(' '), h);
  el('span', 'l2', words(s.title2).map(w => `<span class="w grad">${w}</span>`).join(' '), h);
  const ws = [...h.querySelectorAll('.w')];
  return {
    el: e, caps: false,
    update(t) {
      ws.forEach((w, k) => {
        const st = 0.1 + k * 0.08, a = clamp((t - st) / 0.2), p = eBack((t - st) / 0.36);
        w.style.opacity = a; w.style.transform = `scale(${lerp(2.1, 1, p)}) translateY(${(1 - p) * -20}px)`;
      });
      const shake = Math.max(0, 1 - Math.abs(t - 0.55) / 0.18) * 9;
      h.style.transform = `translate(${Math.sin(t * 90) * shake}px, ${Math.cos(t * 70) * shake}px)`;
    },
    pose(t) { // flies in spinning, then turns slowly; phone between 480 and 1110 px
      const k = eOut(t / 1.1), s0 = 0.55;
      return { x: wx(CXp), y: wy(795) + (1 - k) * 0.3, z: lerp(-26, 0, k), s: s0, rx: 0.14 + 0.05 * Math.sin(t * 1.3),
        ry: lerp(-4 * Math.PI, 0, k) + 0.45 * Math.sin(t * 0.9 + 0.4), rz: lerp(-0.6, -0.05, k) };
    },
    device: s.device || 'phone', color: s.color,
    screen: () => ({}), fx: () => ({ edge: 0 })
  };
};

// phone3d: the phone shows what the narration talks about.
// focus: right|front|corner|island|back|spin ; fx: "edges" | "bezel" | "island" | "udc" ; screen: {big, small}
B.phone3d = (s, i) => {
  const e = el('div', 'scene');
  const h = titleEl(s, e);
  const svg = sv('svg', { width: W, height: H, style: 'position:absolute;left:0;top:0;overflow:visible' }, e);
  const dev = s.device || 'phone';
  // a screenless device (airpods, tag) shows "screen" text as a big glass tag on the left
  let tag = null;
  if (SCREENLESS[dev] && s.screen && s.screen.big) {
    tag = el('div', 'callout glass', `<span style="font-size:96px;letter-spacing:-2px">${esc(s.screen.big)}</span>${s.screen.small ? `<small style="color:${HL};font-size:40px;font-weight:900">${esc(s.screen.small)}</small>` : ''}`, e);
    setS(tag, { left: '60px', top: ((s.callouts || []).length ? 1010 : 760) + 'px' });
  }
  let focus = s.focus || ((s.callouts || []).length || tag ? 'right' : 'front');
  if (!['phone', 'tablet'].includes(dev) && ['corner', 'island', 'screen'].includes(focus)) focus = tag ? 'right' : 'front';
  if (dev === 'duo' && focus === 'right') focus = 'front';
  const cs = (s.callouts || []).map((c, k) => {
    const box = el('div', 'callout glass', `${esc(c.t)}${c.s ? `<small>${esc(c.s)}</small>` : ''}`, e);
    const y = c.y || (700 + k * 175); box.style.top = y + 'px'; box.style.left = '60px';
    if (c.color) box.style.color = col(c.color);
    const ln = sv('line', { stroke: HL, 'stroke-width': 4, 'stroke-linecap': 'round' }, svg);
    const dot = sv('circle', { r: 11, fill: HL, stroke: '#fff', 'stroke-width': 3 }, svg);
    return { box, ln, dot, anchor: c.anchor || 'edgeL' };
  });
  // measurement marker (bezel)
  let meas = null;
  if (s.measure) {
    meas = { g: sv('g', {}, svg), lab: el('div', 'pill', esc(s.measure), e) };
    sv('line', { x1: 0, y1: -40, x2: 0, y2: 40, stroke: HL, 'stroke-width': 5 }, meas.g);
    sv('line', { x1: 34, y1: -40, x2: 34, y2: 40, stroke: HL, 'stroke-width': 5 }, meas.g);
    sv('path', { d: 'M -70 0 L -8 0 M -20 -10 L -6 0 L -20 10 M 104 0 L 42 0 M 54 -10 L 40 0 L 54 10', stroke: HL, 'stroke-width': 5, fill: 'none' }, meas.g);
    setS(meas.lab, { background: HL, color: '#111', fontSize: '56px', left: '0', transform: 'none' });
  }
  const n = Math.max(cs.length, 1);
  const fx = s.fx || '';
  return {
    el: e, caps: true,
    update(t, dur) {
      if (h) inAnim(h, prog(t, 0.0, 0.5), 30);
      const step = clamp(((TIM[i].ad || dur) * 0.75) / n, 0.5, 2.4);
      cs.forEach((c, k) => {
        const st = 0.6 + k * step, a = prog(t, st, 0.45);
        c.box.style.opacity = a;
        c.box.style.transform = `translateX(${(1 - a) * -60}px) scale(${lerp(0.8, 1, eBack((t - st) / 0.5))})`;
        const r = c.box.getBoundingClientRect(), p = proj(c.anchor), la = prog(t, st + 0.15, 0.4);
        const x1 = r.right, y1 = r.top + r.height / 2;
        c.ln.setAttribute('x1', x1); c.ln.setAttribute('y1', y1);
        c.ln.setAttribute('x2', lerp(x1, p.x, la)); c.ln.setAttribute('y2', lerp(y1, p.y, la)); c.ln.style.opacity = a;
        c.dot.setAttribute('cx', p.x); c.dot.setAttribute('cy', p.y); c.dot.style.opacity = prog(t, st + 0.45, 0.25);
      });
      if (tag) { const a = prog(t, 0.45, 0.45); tag.style.opacity = a; tag.style.transform = `scale(${lerp(0.6, 1, eBack((t - 0.45) / 0.5))})`; }
      if (meas) {
        const p = proj('bezelL'), a = prog(t, 0.9, 0.4);
        meas.g.setAttribute('transform', `translate(${p.x - 17},${p.y}) scale(${lerp(0.6, 1, a)})`); meas.g.style.opacity = a;
        setS(meas.lab, { left: (p.x + 90) + 'px', top: (p.y - 46) + 'px', opacity: a, transform: `scale(${lerp(0.6, 1, eBack((t - 0.9) / 0.4))})` });
      }
    },
    // a two-line title needs room: centred devices sit a little lower and smaller
    pose: t => { const P = POSES[focus](t); if (s.title2 && (focus === 'front' || focus === 'spin')) { P.s *= 0.84; P.y = wy(960); } return P; },
    device: dev, color: s.color,
    screen(t) {
      const o = {};
      if (s.screens) o.duo = s.screens.map((x, k) => ({ big: x.big, small: x.small, bigA: prog(t, 0.5 + k * 0.6, 0.5) }));
      if (s.screen && s.screen.ui) { const u = s.screen.ui, tt = u.tap_at ?? 1.0;
        o.ui = Object.assign({}, u, { tap: t < tt ? 0 : clamp((t - tt) / 0.6), on: eIO((t - tt - 0.15) / 0.35) });
        if (t < tt) o.ui.hl = u.hl_before ?? null; }
      else if (s.screen) { o.big = s.screen.big; o.small = s.screen.small; o.bigA = prog(t, 0.5, 0.5); }
      if (fx === 'island') { const k = eIO((t - 0.9) / 1.2); o.islandW = lerp(180, 96, k); o.islandH = lerp(52, 40, k); o.islandGhost = k > 0.05; }
      if (fx === 'udc' || s.udc) o.noUdc = prog(t, 0.6, 0.4);
      return o;
    },
    fx(t) { const k = fx === 'edges' ? 1 : fx === 'bezel' ? 0.6 : 0; return { edge: k * prog(t, 0.5, 0.5) * (0.65 + 0.35 * Math.sin(t * 5)) }; }
  };
};

B.cards = (s, i) => {
  const e = el('div', 'scene');
  const h = titleEl({ title: s.heading }, e);
  const cards = s.items.map((it, k) => {
    const c = el('div', 'card glass', `<div class="dot" style="background:${col(it.color || 'orange')};box-shadow:0 0 14px ${col(it.color || 'orange')}"></div>
      <div class="t1">${esc(it.t1)}</div><div class="t2">${esc(it.t2)}</div>`, e);
    c.style.top = (600 + k * 196) + 'px'; return c;
  });
  const n = cards.length;
  return {
    el: e, caps: true,
    update(t, dur) {
      inAnim(h, prog(t, 0, 0.5), 30);
      const step = clamp(((TIM[i].ad || dur) * 0.75) / n, 0.5, 2.5);
      cards.forEach((c, k) => { const p = (t - 0.4 - k * step) / 0.55; c.style.opacity = clamp(p * 1.6);
        c.style.transform = `perspective(1400px) translateX(${(1 - eOut(p)) * 220}px) rotateY(${(1 - eOut(p)) * -55}deg)`; });
    },
    pose: () => null, screen: () => ({}), fx: () => ({ edge: 0 })
  };
};

B.bignum = (s, i) => {
  const e = el('div', 'scene');
  const l = el('div', 'lbl', esc(s.label), e); l.style.top = '500px';
  const b = el('div', 'big grad', '', e); b.style.top = '700px';
  let p = null;
  if (s.pill) { p = el('div', 'pill glass', esc(s.pill), e); setS(p, { top: '1010px', left: '0', right: '90px', margin: '0 auto', width: 'fit-content', color: col(s.pill_color || 'green') }); }
  const num = +s.number, isInt = Number.isInteger(num), plain = s.plain || (isInt && num >= 1900 && num <= 2100);
  return {
    el: e, caps: true,
    update(t) {
      inAnim(l, prog(t, 0), 20);
      const v = plain ? num : num * eOut((t - 0.25) / 1.1);
      b.textContent = `${s.prefix || ''}${isInt ? Math.round(v) : v.toFixed(1)}${s.suffix || ''}`;
      b.style.opacity = prog(t, 0.2, 0.35); b.style.transform = `scale(${lerp(1.6, 1, eBack((t - 0.2) / 0.5))})`;
      if (p) { p.style.opacity = prog(t, 1.1); }
    },
    pose: () => null, screen: () => ({}), fx: () => ({ edge: 0 })
  };
};

B.stats = (s, i) => {
  const e = el('div', 'scene');
  const h = titleEl({ title: s.heading1, title2: s.heading2 }, e);
  const cs = s.stats.map((st, k) => {
    const c = el('div', 'card glass', `<div class="t2" style="font-size:66px;color:${col(st.color || 'white')}">${esc(st.big)}</div><div class="t1">${esc(st.small)}</div>`, e);
    c.style.top = (790 + k * 200) + 'px'; c.style.paddingLeft = '44px'; c.style.height = '180px'; return c;
  });
  return {
    el: e, caps: true,
    update(t) {
      inAnim(h, prog(t, 0), 30);
      cs.forEach((c, k) => { const p = (t - 0.8 - k * 0.5) / 0.5; c.style.opacity = clamp(p * 1.6);
        c.style.transform = `perspective(1400px) translateY(${(1 - eOut(p)) * 80}px) rotateX(${(1 - eOut(p)) * 50}deg)`; });
    },
    pose: () => null, screen: () => ({}), fx: () => ({ edge: 0 })
  };
};

B.bars = (s, i) => {
  const e = el('div', 'scene');
  const h = el('div', 'h1', esc(s.title), e); h.style.top = '470px'; h.style.textAlign = 'center';
  let sub = null; if (s.subtitle) { sub = el('div', 'lbl', esc(s.subtitle), e); sub.style.top = '560px'; sub.style.fontSize = '42px'; }
  const mx = Math.max(...s.bars.map(b => b.hi)), n = s.bars.length, base = 1170;
  const bs = s.bars.map((b, k) => {
    const x = CXp + (k - (n - 1) / 2) * 330 - 105, c = col(b.color || 'gray');
    const hi = el('div', 'bar3', null, e), lo = el('div', 'bar3', null, e);
    setS(hi, { left: x + 'px', bottom: (1920 - base) + 'px', background: c + '55' });
    setS(lo, { left: x + 'px', bottom: (1920 - base) + 'px', background: `linear-gradient(180deg, ${c}, ${c}aa)`, boxShadow: `0 0 30px ${c}88` });
    const v = el('div', 'lbl', esc(b.value), e); setS(v, { left: (x - 100) + 'px', width: '410px', font: '900 64px Inter', color: '#fff' });
    const lb = el('div', 'lbl', esc(b.label), e); setS(lb, { left: (x - 100) + 'px', width: '410px', top: (base + 20) + 'px', fontSize: '42px' });
    return { b, hi, lo, v, lb };
  });
  let badge = null; if (s.badge) { badge = el('div', 'pill', esc(s.badge), e); setS(badge, { top: '640px', left: 'auto', right: '150px', transform: 'none', background: A, color: '#fff' }); }
  return {
    el: e, caps: true,
    update(t) {
      inAnim(h, prog(t, 0), 30); if (sub) inAnim(sub, prog(t, 0.1), 20);
      bs.forEach((o, k) => {
        const g = eOut((t - 0.4 - k * 0.7) / 0.8), scl = 380 / mx;
        o.hi.style.height = Math.max(0, o.b.hi * scl * g) + 'px'; o.lo.style.height = Math.max(0, o.b.lo * scl * g) + 'px';
        o.v.style.top = (base - o.b.hi * scl * g - 90) + 'px'; o.v.style.opacity = prog(t, 0.9 + k * 0.7); o.lb.style.opacity = clamp(g * 2);
      });
      if (badge) { const a = prog(t, 2.1); badge.style.opacity = a; badge.style.transform = `scale(${lerp(1.5, 1, eBack((t - 2.1) / 0.4))})`; }
    },
    pose: () => null, screen: () => ({}), fx: () => ({ edge: 0 })
  };
};

B.compare = (s, i) => {
  const e = el('div', 'scene');
  const l = el('div', 'lbl', esc(s.label), e); l.style.top = '480px';
  const L = el('div', 'big', esc(s.left.num), e), Rr = el('div', 'big grad', esc(s.right.num), e), ar = el('div', 'big', '→', e);
  setS(L, { left: '-10px', width: '520px', top: '640px', fontSize: '210px' }); setS(Rr, { left: '470px', width: '520px', top: '640px', fontSize: '210px' });
  setS(ar, { left: '395px', width: '200px', top: '690px', fontSize: '130px', color: '#8a8a96', letterSpacing: '0' });
  const lc = el('div', 'lbl', esc(s.left.cap), e), rc = el('div', 'lbl', esc(s.right.cap), e);
  setS(lc, { left: '0', width: '500px', top: '900px', fontSize: '36px' }); setS(rc, { left: '480px', width: '500px', top: '900px', fontSize: '36px' });
  let note = null; if (s.note) { note = el('div', 'card glass', `<div class="t1">${esc(s.note.t1)}</div><div class="t2">${esc(s.note.t2)}</div>`, e); setS(note, { top: '990px', paddingLeft: '44px' }); }
  return {
    el: e, caps: true,
    update(t) {
      inAnim(l, prog(t, 0), 20); inAnim(L, prog(t, 0.3), 0, -60); inAnim(lc, prog(t, 0.3), 20);
      ar.style.opacity = prog(t, 0.8); inAnim(Rr, prog(t, 1.1), 0, 60, 1.5); inAnim(rc, prog(t, 1.1), 20);
      if (note) inAnim(note, prog(t, 1.9), 40);
    },
    pose: () => null, screen: () => ({}), fx: () => ({ edge: 0 })
  };
};

B.cta = (s, i) => {
  const e = el('div', 'scene');
  const q = el('div', 'h1', `${esc(s.q1)}<br><span class="grad">${esc(s.q2)}</span>`, e);
  setS(q, { top: '940px', textAlign: 'center', fontSize: '84px' });
  const opts = (s.options || [['BƏLİ', 'green'], ['XEYR', 'red']]).map((o, k) => {
    const c = col(o[1]); const b = el('div', 'opt glass', esc(o[0]), e);
    setS(b, { left: (95 + k * 430) + 'px', top: '1150px', color: c, borderColor: c + 'cc', boxShadow: `0 0 34px ${c}55` }); return b;
  });
  const hd = el('div', 'lbl grad', esc(s.handle || '@asifi4884'), e); setS(hd, { top: '1300px', font: '900 60px Inter' });
  return {
    el: e, caps: false,
    update(t) {
      inAnim(q, prog(t, 0.1, 0.5), 40);
      opts.forEach((b, k) => { const a = prog(t, 0.6 + k * 0.15); b.style.opacity = a; b.style.transform = `scale(${lerp(0.6, 1, eBack((t - 0.6 - k * 0.15) / 0.45))})`; });
      inAnim(hd, prog(t, 1.2), 20);
    },
    // small and centred between the header (460) and the question (940): 500..900 px
    pose(t) { const s0 = 0.38; return { x: wx(CXp), y: wy(700), z: 0, s: s0, rx: 0.12, ry: 0.7 * t - 0.4, rz: 0 }; }, device: s.device || 'phone', color: s.color,
    screen: () => ({}), fx: () => ({ edge: 0 })
  };
};

// timeline: a line grows down, each date pops in with its text card (release dates, roadmap, "before / now / next")
// items: 2-4 × {date, t, color?}
B.timeline = (s, i) => {
  const e = el('div', 'scene');
  const h = titleEl(s, e);
  const items = s.items || [], n = items.length, y0 = s.title2 ? 680 : 620, y1 = 1180, gap = n > 1 ? (y1 - y0 - 150) / (n - 1) : 0;
  const line = el('div', null, null, e); setS(line, { position: 'absolute', left: '128px', top: y0 + 'px', width: '8px', borderRadius: '4px', background: `linear-gradient(180deg, ${A}, ${A2})`, boxShadow: `0 0 20px ${A}` });
  const rows = items.map((it, k) => {
    const y = y0 + k * gap, c = col(it.color || (k === n - 1 ? 'yellow' : 'white'));
    const dot = el('div', null, null, e); setS(dot, { position: 'absolute', left: '106px', top: (y + 38) + 'px', width: '52px', height: '52px', borderRadius: '26px', background: c, border: '6px solid #07060d', boxShadow: `0 0 26px ${c}` });
    const card = el('div', 'card glass', `<div class="t2" style="color:${c};margin:0">${esc(it.date)}</div><div class="t1">${esc(it.t)}</div>`, e);
    setS(card, { left: '200px', width: '730px', top: y + 'px', height: '130px', paddingLeft: '40px' });
    return { dot, card };
  });
  return {
    el: e, caps: true,
    update(t, dur) {
      if (h) inAnim(h, prog(t, 0, 0.5), 30);
      const step = clamp(((TIM[i].ad || dur) * 0.8) / Math.max(n, 1), 0.5, 2.4);
      line.style.height = Math.max(0, (y1 - y0 - 40) * eIO((t - 0.3) / (step * n))) + 'px';
      rows.forEach((r, k) => { const st = 0.4 + k * step, a = prog(t, st, 0.4);
        r.dot.style.opacity = a; r.dot.style.transform = `scale(${lerp(0.2, 1, eBack((t - st) / 0.4))})`;
        r.card.style.opacity = a; r.card.style.transform = `translateX(${(1 - a) * 120}px)`; });
    },
    pose: () => null, screen: () => ({}), fx: () => ({ edge: 0 })
  };
};

// checks: ✓ / ✗ list, each row stamps in (what is new / what is missing, pros / cons). items: 2-4 × {t, s?, ok: true|false}
B.checks = (s, i) => {
  const e = el('div', 'scene');
  const h = titleEl(s, e);
  const items = s.items || [], n = items.length, y0 = s.title2 ? 700 : 630;
  const rows = items.map((it, k) => {
    const ok = it.ok !== false, c = ok ? COL.green : COL.red;
    const card = el('div', 'card glass', `<div class="t2" style="margin:0">${esc(it.t)}</div>${it.s ? `<div class="t1" style="font-size:34px">${esc(it.s)}</div>` : ''}`, e);
    setS(card, { top: (y0 + k * 140) + 'px', height: '124px', paddingLeft: '130px' });
    const ic = el('div', null, ok ? '✓' : '✕', e);
    setS(ic, { position: 'absolute', left: '84px', top: (y0 + k * 140 + 22) + 'px', width: '80px', height: '80px', borderRadius: '40px', background: c, color: '#fff',
      font: '900 50px/80px Inter', textAlign: 'center', boxShadow: `0 0 30px ${c}aa` });
    return { card, ic };
  });
  return {
    el: e, caps: true,
    update(t, dur) {
      if (h) inAnim(h, prog(t, 0, 0.5), 30);
      const step = clamp(((TIM[i].ad || dur) * 0.8) / Math.max(n, 1), 0.45, 2.2);
      rows.forEach((r, k) => { const st = 0.4 + k * step, a = prog(t, st, 0.35);
        r.card.style.opacity = a; r.card.style.transform = `translateY(${(1 - a) * 50}px)`;
        const b = prog(t, st + 0.25, 0.3); r.ic.style.opacity = b; r.ic.style.transform = `scale(${lerp(2.4, 1, eBack((t - st - 0.25) / 0.35))}) rotate(${(1 - b) * -40}deg)`; });
    },
    pose: () => null, screen: () => ({}), fx: () => ({ edge: 0 })
  };
};

// engage: animated follow / like / save / share buttons, each "tapped" when the narration says it.
// s.buttons (optional) = subset/order of ["follow","like","save","share"]; s.taps = word stems that trigger each tap.
const ICON = {
  follow: '<circle cx="46" cy="34" r="15"/><path d="M18 82 C18 58 74 58 74 82 Z"/>',
  like: '<path d="M50 84 C20 63 12 45 20 32 C28 19 45 21 50 34 C55 21 72 19 80 32 C88 45 80 63 50 84 Z"/>',
  save: '<path d="M30 16 H70 V86 L50 69 L30 86 Z"/>',
  share: '<path d="M56 18 L88 48 L56 78 V62 C38 62 24 68 12 84 C16 58 32 42 56 38 Z"/>',
};
const BTN = { follow: ['İzlə', '#ff3b8d'], like: ['Bəyən', '#ff453a'], save: ['Yadda saxla', '#ffd60a'], share: ['Paylaş', '#30d158'] };
B.engage = (s, i) => {
  const e = el('div', 'scene');
  const h = titleEl({ title: s.title || 'Faydalı idi?', title2: s.title2 || 'Dəstək ol!' }, e);
  h.style.textAlign = 'center';
  const keys = s.buttons || ['follow', 'like', 'save', 'share'];
  const stems = s.taps || { follow: 'izlə', like: 'bəyən', save: 'yadda', share: 'paylaş' };
  const n = keys.length, bw = 176, gap = 36, x0 = CXp - (n * bw + (n - 1) * gap) / 2, y0 = 760;
  const svg = sv('svg', { width: W, height: H, style: 'position:absolute;left:0;top:0;overflow:visible' }, e);
  const bs = keys.map((k, j) => {
    const x = x0 + j * (bw + gap), c = BTN[k][1];
    const g = sv('g', {}, svg);
    const ripple = sv('circle', { cx: x + bw / 2, cy: y0 + bw / 2, r: bw / 2, fill: 'none', stroke: c, 'stroke-width': 6 }, svg);
    const disc = sv('circle', { cx: x + bw / 2, cy: y0 + bw / 2, r: bw / 2 - 2, fill: 'rgba(255,255,255,.10)', stroke: 'rgba(255,255,255,.3)', 'stroke-width': 3 }, g);
    const ic = sv('g', { transform: `translate(${x + bw / 2 - 45},${y0 + bw / 2 - 45}) scale(0.9)`, fill: 'none', stroke: '#fff', 'stroke-width': 7, 'stroke-linejoin': 'round' }, g);
    ic.innerHTML = ICON[k];
    let badge = null;
    if (k === 'follow') { badge = sv('g', {}, g);
      sv('circle', { cx: x + bw / 2 + 34, cy: y0 + bw / 2 + 34, r: 24, fill: c, stroke: '#fff', 'stroke-width': 4 }, badge);
      badge.mark = sv('path', { d: `M${x + bw / 2 + 22} ${y0 + bw / 2 + 34} h24 M${x + bw / 2 + 34} ${y0 + bw / 2 + 22} v24`, stroke: '#fff', 'stroke-width': 6, 'stroke-linecap': 'round', fill: 'none' }, badge); }
    const burst = k === 'like' ? [0, 1, 2, 3, 4, 5].map(q => { const p = sv('path', { d: 'M0 8 C-8 2 -9 -5 -4 -8 C-1 -10 0 -7 0 -5 C0 -7 1 -10 4 -8 C9 -5 8 2 0 8 Z', fill: c }, svg); p.ang = -Math.PI / 2 + (q - 2.5) * 0.45; return p; }) : [];
    const lb = el('div', 'lbl', BTN[k][0], e); setS(lb, { left: (x - 30) + 'px', width: (bw + 60) + 'px', top: (y0 + bw + 18) + 'px', fontSize: '34px', fontWeight: '800' });
    return { k, x, c, g, disc, ic, badge, ripple, burst, lb, cx: x + bw / 2, cy: y0 + bw / 2 };
  });
  const hd = el('div', 'lbl grad', esc(s.handle || '@asifi4884'), e); setS(hd, { top: '1075px', font: '900 64px Inter' });
  const finger = sv('circle', { r: 34, fill: 'rgba(255,255,255,.85)', stroke: 'rgba(0,0,0,.25)', 'stroke-width': 4 }, svg);
  let taps = null;
  return {
    el: e, caps: true,
    update(t, dur) {
      if (!taps) { // tap times from the caption word timing (fallback: evenly spread)
        const ws = (CAPS[i] || []).flat();
        taps = bs.map((b, j) => { const st = stems[b.k]; const w = ws.find(x => x.w.toLowerCase().replace(/[.,!?]/g, '').startsWith(st));
          return w ? w.st + 0.1 : TIM[i].lead + (TIM[i].ad || dur) * (j + 0.5) / n; });
      }
      inAnim(h, prog(t, 0, 0.45), 30); inAnim(hd, prog(t, 0.5), 20);
      let fx = null, fy = null, fa = 0;
      bs.forEach((b, j) => {
        const a = prog(t, 0.15 + j * 0.08, 0.35);
        b.g.style.opacity = a; b.lb.style.opacity = a;
        const tt = t - taps[j], on = tt >= 0;
        // press: shrink, then pop
        const sc = tt < -0.12 ? 1 : tt < 0 ? lerp(1, 0.82, (tt + 0.12) / 0.12) : lerp(1.28, 1, eOut(tt / 0.35));
        b.g.setAttribute('transform', `translate(${b.cx},${b.cy}) scale(${lerp(0.5, 1, eBack((t - 0.15 - j * 0.08) / 0.4)) * sc}) translate(${-b.cx},${-b.cy})`);
        b.ic.setAttribute('fill', on ? b.c : 'none'); b.ic.setAttribute('stroke', on ? b.c : '#fff');
        b.disc.setAttribute('fill', on ? b.c + '33' : 'rgba(255,255,255,.10)'); b.disc.setAttribute('stroke', on ? b.c : 'rgba(255,255,255,.3)');
        b.lb.style.color = on ? b.c : '#c0c0ca';
        if (b.badge) b.badge.mark.setAttribute('d', on
          ? `M${b.cx + 22} ${b.cy + 34} l8 8 l14 -16` : `M${b.cx + 22} ${b.cy + 34} h24 M${b.cx + 34} ${b.cy + 22} v24`);
        const rp = clamp(tt / 0.5); b.ripple.setAttribute('r', 88 + 70 * rp); b.ripple.style.opacity = on ? (1 - rp) * 0.9 : 0;
        b.burst.forEach((p, q) => { const bt = clamp(tt / 0.9), d = 60 + 170 * eOut(bt);
          p.setAttribute('transform', `translate(${b.cx + Math.cos(p.ang) * d},${b.cy + Math.sin(p.ang) * d}) scale(${2.2 * (1 - bt * 0.5)}) rotate(${(q - 2.5) * 12})`);
          p.style.opacity = on && bt < 1 ? 1 - bt : 0; });
        // finger travels to the next button just before its tap
        if (tt > -0.45 && tt < 0.25 && fx == null) { const k = clamp((tt + 0.45) / 0.3); const pb = bs[j - 1] || { cx: b.cx, cy: b.cy + 220 };
          fx = lerp(pb.cx, b.cx, eIO(k)) + 18; fy = lerp(pb.cy, b.cy, eIO(k)) + 26 + (tt > -0.12 && tt < 0.05 ? 0 : 6); fa = tt < 0.15 ? 1 : 1 - (tt - 0.15) / 0.1; }
      });
      if (fx != null) { finger.setAttribute('cx', fx); finger.setAttribute('cy', fy); finger.setAttribute('r', t > 0 ? 30 : 34); finger.style.opacity = fa; }
      else finger.style.opacity = 0;
    },
    pose: () => null, screen: () => ({}), fx: () => ({ edge: 0 })
  };
};

// ---------- build scenes ----------
const SC = SPEC.scenes.map((s, i) => { const b = (B[s.type] || B.cards)(s, i); b.el.style.display = 'none'; $('stage').appendChild(b.el); return b; });

// captions: word timing from narration length (chars), short chunks, active word highlighted yellow
const CAPS = SPEC.scenes.map((s, i) => {
  const ws = s.say.join(' ').split(/\s+/).filter(Boolean);
  const tot = ws.reduce((a, w) => a + w.length + 1, 0);
  let acc = 0; const lead = TIM[i].lead, ad = TIM[i].ad;
  const timed = ws.map(w => { const st = lead + ad * acc / tot; acc += w.length + 1; return { w, st }; });
  const chunks = []; let cur = [];
  for (const x of timed) {
    const len = cur.reduce((a, y) => a + y.w.length + 1, 0);
    if (cur.length && (cur.length >= 3 || len + x.w.length > 17 || /[.,:;?!]$/.test(cur[cur.length - 1].w))) { chunks.push(cur); cur = []; }
    cur.push(x);
  }
  if (cur.length) chunks.push(cur);
  return chunks;
});
const KEY = new Set((SPEC.keywords || []).map(x => x.toLowerCase()));
let lastCap = '';
function drawCaps(i, lt) {
  const cap = $('cap');
  if (!SC[i].caps) { if (lastCap) { cap.innerHTML = ''; lastCap = ''; } return; }
  const ch = CAPS[i]; let ci = -1;
  for (let k = 0; k < ch.length; k++) if (lt >= ch[k][0].st) ci = k;
  if (ci < 0) { cap.innerHTML = ''; lastCap = ''; return; }
  const c = ch[ci], id = i + ':' + ci;
  if (id !== lastCap) { cap.innerHTML = `<div class="ln">${c.map(x => `<span class="w">${esc(x.w)}</span>`).join(' ')}</div>`; lastCap = id; }
  const ln = cap.firstElementChild, ws = ln.children;
  const pa = eBack((lt - c[0].st) / 0.2);
  ln.style.transform = `scale(${lerp(0.8, 1, pa)})`; ln.style.opacity = clamp((lt - c[0].st) / 0.08);
  for (let k = 0; k < ws.length; k++) {
    const on = lt >= c[k].st && (k === c.length - 1 || lt < c[k + 1].st);
    const kw = KEY.has(c[k].w.toLowerCase().replace(/[.,:;?!"]/g, '')) || /\d/.test(c[k].w);
    ws[k].style.color = on ? '#111' : (kw ? HL : '#fff');
    ws[k].style.background = on ? HL : 'transparent';
    ws[k].style.textShadow = on ? 'none' : '';
    ws[k].style.boxShadow = on ? '0 6px 24px rgba(0,0,0,.45)' : 'none';
  }
}

// ---------- frame ----------
function sceneAt(t) { let i = 0; while (i < TIM.length - 1 && t >= TIM[i + 1].start) i++; return i; }
function poseOf(i, lt) { return SC[i].pose(lt) || POSE_OFF; }
function devOf(i) { if (i < 0 || !SC[i].pose(0)) return null; const d = SC[i].device || 'phone'; return DEV[d] ? d : 'phone'; }
const fitP = (P, d) => Object.assign({}, P, { s: P.s * (DEV[d].fit || 1) });
function mixPose(a, b, k) { const o = {}; for (const key in a) o[key] = lerp(a[key], b[key], k); return o; }

window.renderAt = function (t) {
  const i = sceneAt(t), lt = t - TIM[i].start, dur = TIM[i].dur;
  // background aurora: every scene gets its own light layout and colour swap, so each cut looks different
  const o = i * 2.3, sw = i % 2, CA = sw ? A2 : A, CB = sw ? A : A2;
  const bx = 18 + 10 * Math.sin(t * 0.21 + o) + 50 * (i % 3 === 1), by = 22 + 7 * Math.cos(t * 0.17 + o) + 30 * (i % 3 === 2);
  const cx = 85 + 8 * Math.sin(t * 0.17 + 1.7 + o) - 55 * (i % 3 === 2), cy = 70 + 7 * Math.cos(t * 0.14 + 1.7 + o) - 25 * (i % 3 === 1);
  $('bg').style.background = `radial-gradient(60% 40% at ${bx}% ${by}%, ${CA}55, transparent 70%),
    radial-gradient(55% 38% at ${cx}% ${cy}%, ${CB}55, transparent 70%),
    radial-gradient(50% 30% at ${45 + 10 * Math.sin(t * 0.25 + o)}% 100%, ${CA}44, transparent 70%), #07060d`;
  // device poses first (callouts project onto them). Same device: it flies between poses.
  // Different device: the old one flies out to the left, the new one flies in from the right.
  const di = devOf(i), dp = devOf(i - 1), K = eIO(lt / 0.75), KE = eOut(lt / 0.6), KX = eIO(lt / 0.45);
  curDev = di || dp || 'phone';
  for (const d in DEV) {
    let P = null;
    if (d === di) {
      P = fitP(poseOf(i, lt), d);
      if (i > 0 && lt < 0.75) P = dp === d ? mixPose(fitP(poseOf(i - 1, TIM[i - 1].dur), d), P, K) : mixPose(dp ? POSE_ENTER : POSE_OFF, P, dp ? KE : K);
      tint(DEV[d], SC[i].color);
    } else if (d === dp && lt < 0.75) {
      P = mixPose(fitP(poseOf(i - 1, TIM[i - 1].dur), d), di ? POSE_EXIT : POSE_OFF, di ? KX : K);
    } else if (!di && d === 'phone' && i === 0) P = POSE_OFF;
    const g = DEV[d].g;
    if (!P) { g.visible = false; continue; }
    g.position.set(P.x, P.y, P.z); g.scale.setScalar(P.s); g.rotation.set(P.rx, P.ry, P.rz);
    g.visible = P.z > -28 && P.x > -8.5; g.updateMatrixWorld(true);
    if (DEV[d].anim) DEV[d].anim(t, d === di ? lt : 99);
  }
  // chrome
  $('bar').firstElementChild.style.width = (W * t / total) + 'px';
  steps.forEach((b, k) => { b.style.width = k === i ? '46px' : '14px'; b.style.background = k === i ? A : (k < i ? 'rgba(255,255,255,.6)' : 'rgba(255,255,255,.22)');
    b.style.boxShadow = k === i ? `0 0 12px ${A}` : 'none'; });
  $('src').textContent = SPEC.scenes[i].source ? 'Mənbə: ' + SPEC.scenes[i].source : '';
  // scenes: current + previous during the cut
  SC.forEach(s => { s.el.style.display = 'none'; });
  const show = (k, lk, mode, x) => {
    const s = SC[k]; s.el.style.display = 'block'; s.update(lk, TIM[k].dur);
    if (mode === 'out') { s.el.style.opacity = 1 - x; s.el.style.transform = `scale(${1 + 0.18 * x}) translateY(${-60 * x}px)`; s.el.style.filter = `blur(${14 * x}px)`; }
    else if (mode === 'in') { s.el.style.opacity = x; s.el.style.transform = `scale(${0.86 + 0.14 * eOut(x)}) translateY(${(1 - eOut(x)) * 80}px)`; s.el.style.filter = `blur(${(1 - x) * 12}px)`; }
    else { s.el.style.opacity = 1; s.el.style.transform = 'none'; s.el.style.filter = 'none'; }
  };
  const tin = i > 0 ? clamp(lt / TR) : 1;
  const tout = i < SC.length - 1 ? clamp((lt - (dur - TR * 0.6)) / (TR * 0.6)) : 0;
  if (tin < 1) { show(i - 1, TIM[i - 1].dur + lt, 'out', clamp(lt / (TR * 0.7))); show(i, lt, 'in', tin); }
  else if (tout > 0) show(i, lt, 'out', tout * 0.35);
  else show(i, lt, 'none');
  const dc = Math.min(lt, i < SC.length - 1 ? dur - lt : 99);
  const cutK = i > 0 || lt > dur - 0.2 ? Math.max(0, 1 - dc / 0.14) : 0;
  $('flash').style.opacity = 0.16 * cutK;
  drawCaps(i, lt);
  // device screen(s) + effects
  if (di) {
    const D = DEV[di], cfg = SC[i].screen(lt), ef = SC[i].fx(lt);
    D.screens.forEach((p, k) => paintScreen(p, t, cfg.duo ? (cfg.duo[k] || {}) : cfg));
    for (const d in DEV) (DEV[d].parts || [DEV[d]]).forEach(p => { if (p.ringMat) { const e2 = d === di ? ef.edge : 0; p.ringMat.opacity = e2; p.ringGlowMat.opacity = e2 * 0.35; } });
  }
  L1.position.set(-4 + 2 * Math.sin(t * 0.7), 3, 4); L2.position.set(4, -2 + 2 * Math.cos(t * 0.6), 3);
  for (let k = 0; k < NP; k++) { const b = pbase[k]; pp[k * 3] = b[0] + 0.3 * Math.sin(t * 0.3 + k); pp[k * 3 + 1] = ((b[1] + t * b[3] + 7) % 14) - 7; pp[k * 3 + 2] = b[2]; }
  pgeo.attributes.position.needsUpdate = true;
  cam.position.z = 10 - 0.6 * cutK - 0.2 * eIO(lt / dur); cam.rotation.z = 0.01 * Math.sin(t * 0.5);
  R.render(scene, cam);
  return i;
};
window.__ready = document.fonts.ready.then(() => { window.renderAt(0); return true; });
