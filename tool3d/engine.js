// Deterministic 3D + motion renderer for TikTok news videos.
// window.__SPEC (spec JSON) and window.__TIM ([{start,dur,lead,ad}] per scene) are injected before load.
// window.renderAt(t) draws the frame at global time t (seconds). window.__ready resolves when assets are ready.
import * as THREE from 'three';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';

const SPEC = window.__SPEC, TIM = window.__TIM;
const W = 1080, H = 1920;
const COL = { red: '#ff453a', orange: '#ff9f0a', blue: '#0a84ff', green: '#30d158', purple: '#bf5af2', teal: '#64d2ff',
  white: '#f5f5f7', gray: '#9a9aa6', pink: '#ff3b8d' };
const GRAD2 = { red: '#ff3796', orange: '#ff468c', blue: '#af52ff', green: '#28c8d2', purple: '#ff46aa', teal: '#786eff' };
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
const TR = 0.32; // cut transition half-width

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
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const words = s => esc(s).split(/\s+/).filter(Boolean);
function setS(e, o) { for (const k in o) e.style[k] = o[k]; }
function inAnim(e, a, dy = 40, dx = 0, sc = 0.92) {
  e.style.opacity = a; e.style.transform = `translate(${(1 - a) * dx}px, ${(1 - a) * dy}px) scale(${lerp(sc, 1, a)})`;
}

// ---------- scene builders ----------
// each returns {el, update(lt, dur), pose(lt) -> phone pose or null, caps: bool}
const B = {};
const POSE_OFF = { x: 4.6, y: 3.6, z: -6, s: 0.4, rx: 0.4, ry: 5.5, rz: 0.6, screen: 0 };

B.hook = (s, i) => {
  const e = el('div', 'scene');
  const h = el('div', 'hook', null, e);
  const l1 = el('span', 'l1', words(s.title1).map(w => `<span class="w">${w}</span>`).join(''), h);
  const l2 = el('span', 'l2', words(s.title2).map(w => `<span class="w grad">${w}</span>`).join(''), h);
  const ws = [...h.querySelectorAll('.w')];
  return {
    el: e, caps: false,
    update(t) {
      ws.forEach((w, k) => {
        const st = 0.12 + k * 0.09, a = clamp((t - st) / 0.22), p = eBack((t - st) / 0.38);
        w.style.opacity = a; w.style.transform = `scale(${lerp(2.1, 1, p)}) translateY(${(1 - p) * -20}px)`;
      });
      const shake = Math.max(0, 1 - Math.abs(t - 0.62) / 0.18) * 9;
      h.style.transform = `translate(${Math.sin(t * 90) * shake}px, ${Math.cos(t * 70) * shake}px)`;
    },
    pose(t) {
      const k = eOut(t / 1.15);
      return { x: 0, y: 0.58 + (1 - k) * 0.3, z: lerp(-26, 0, k), s: 0.6, rx: 0.14 + 0.05 * Math.sin(t * 1.3),
        ry: lerp(-4 * Math.PI, 0, k) + 0.38 * Math.sin(t * 0.9 + 0.4), rz: lerp(-0.6, -0.05, k), screen: 1 };
    }
  };
};

B.phone3d = (s, i) => {
  const e = el('div', 'scene');
  const h = el('div', 'h1', `${esc(s.title || '')}${s.title2 ? `<br><span class="grad">${esc(s.title2)}</span>` : ''}`, e);
  h.style.top = '470px';
  const cs = (s.callouts || []).map((c, k) => {
    const left = true; // callouts stack on the left, phone sits right of centre
    const box = el('div', 'callout glass', `${esc(c.t)}${c.s ? `<small>${esc(c.s)}</small>` : ''}`, e);
    const y = c.y || (720 + k * 170);
    box.style.top = y + 'px';
    if (left) box.style.left = '60px'; else box.style.right = '150px';
    if (c.color) box.style.color = col(c.color);
    const ln = el('div', null, null, e);
    setS(ln, { position: 'absolute', height: '3px', top: (y + 40) + 'px', background: `linear-gradient(90deg, ${A}, ${A2})`,
      boxShadow: `0 0 12px ${A}`, transformOrigin: left ? '0 50%' : '100% 50%' });
    return { box, ln, left };
  });
  const n = Math.max(cs.length, 1);
  return {
    el: e, caps: true,
    update(t, dur) {
      inAnim(h, prog(t, 0.0, 0.5), 30);
      const step = clamp(((TIM[i].ad || dur) * 0.8) / n, 0.5, 2.4);
      cs.forEach((c, k) => {
        const a = prog(t, 0.5 + k * step, 0.45);
        c.box.style.opacity = a;
        c.box.style.transform = `translateX(${(1 - a) * (c.left ? -60 : 60)}px) scale(${lerp(0.8, 1, eBack((t - 0.5 - k * step) / 0.5))})`;
        const r = c.box.getBoundingClientRect();
        setS(c.ln, { left: r.right + 'px', width: Math.max(0, 640 - r.right) + 'px',
          opacity: a, transform: `scaleX(${prog(t, 0.65 + k * step, 0.35)})` });
      });
    },
    pose(t) {
      return { x: 0.45, y: 0.12, z: 0, s: 0.56, rx: 0.08 + 0.04 * Math.sin(t), ry: (s.pose === 'back' ? Math.PI : 0) + 0.32 * Math.sin(t * 0.7),
        rz: 0.02 * Math.sin(t * 0.8), screen: 1 };
    }
  };
};

B.cards = (s, i) => {
  const e = el('div', 'scene');
  const h = el('div', 'h1', esc(s.heading), e); h.style.top = '470px';
  const cards = s.items.map((it, k) => {
    const c = el('div', 'card glass', `<div class="dot" style="background:${col(it.color || 'orange')};box-shadow:0 0 14px ${col(it.color || 'orange')}"></div>
      <div class="t1">${esc(it.t1)}</div><div class="t2">${esc(it.t2)}</div>`, e);
    c.style.top = (600 + k * 196) + 'px';
    return c;
  });
  const n = cards.length;
  return {
    el: e, caps: true,
    update(t, dur) {
      inAnim(h, prog(t, 0, 0.5), 30);
      const step = clamp(((TIM[i].ad || dur) * 0.75) / n, 0.5, 2.5);
      cards.forEach((c, k) => {
        const p = (t - 0.4 - k * step) / 0.55, a = clamp(p * 1.6);
        c.style.opacity = a;
        c.style.transform = `perspective(1400px) translateX(${(1 - eOut(p)) * 220}px) rotateY(${(1 - eOut(p)) * -55}deg)`;
      });
    },
    pose: () => null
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
      const k = eOut((t - 0.25) / 1.1);
      const v = plain ? num : num * k;
      b.textContent = `${s.prefix || ''}${isInt ? Math.round(v) : v.toFixed(1)}${s.suffix || ''}`;
      const a = prog(t, 0.2, 0.35);
      b.style.opacity = a; b.style.transform = `scale(${lerp(1.6, 1, eBack((t - 0.2) / 0.5))})`;
      if (p) inAnim(p, prog(t, 1.1), 30);
    },
    pose: () => null
  };
};

B.stats = (s, i) => {
  const e = el('div', 'scene');
  const h = el('div', 'h1', `${esc(s.heading1)}<br><span class="grad">${esc(s.heading2)}</span>`, e); h.style.top = '470px';
  const cs = s.stats.map((st, k) => {
    const c = el('div', 'card glass', `<div class="t2" style="font-size:66px;color:${col(st.color || 'white')}">${esc(st.big)}</div><div class="t1">${esc(st.small)}</div>`, e);
    c.style.top = (790 + k * 200) + 'px'; c.style.paddingLeft = '44px'; c.style.height = '180px';
    return c;
  });
  return {
    el: e, caps: true,
    update(t) {
      inAnim(h, prog(t, 0), 30);
      cs.forEach((c, k) => { const p = (t - 0.8 - k * 0.5) / 0.5; c.style.opacity = clamp(p * 1.6);
        c.style.transform = `perspective(1400px) translateY(${(1 - eOut(p)) * 80}px) rotateX(${(1 - eOut(p)) * 50}deg)`; });
    },
    pose: () => null
  };
};

B.bars = (s, i) => {
  const e = el('div', 'scene');
  const h = el('div', 'h1', esc(s.title), e); h.style.top = '470px'; h.style.textAlign = 'center';
  let sub = null; if (s.subtitle) { sub = el('div', 'lbl', esc(s.subtitle), e); sub.style.top = '560px'; sub.style.fontSize = '42px'; }
  const mx = Math.max(...s.bars.map(b => b.hi)), n = s.bars.length, base = 1170;
  const bs = s.bars.map((b, k) => {
    const x = 495 + (k - (n - 1) / 2) * 330 - 105, c = col(b.color || 'gray');
    const hi = el('div', 'bar3', null, e), lo = el('div', 'bar3', null, e);
    setS(hi, { left: x + 'px', top: 'auto', bottom: (1920 - base) + 'px', background: c + '55' });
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
        const g = eOut((t - 0.4 - k * 0.7) / 0.8), sc = 380 / mx;
        o.hi.style.height = Math.max(0, o.b.hi * sc * g) + 'px'; o.lo.style.height = Math.max(0, o.b.lo * sc * g) + 'px';
        o.v.style.top = (base - o.b.hi * sc * g - 90) + 'px'; o.v.style.opacity = prog(t, 0.9 + k * 0.7);
        o.lb.style.opacity = clamp(g * 2);
      });
      if (badge) { const a = prog(t, 2.1); badge.style.opacity = a; badge.style.transform = `scale(${lerp(1.5, 1, eBack((t - 2.1) / 0.4))})`; }
    },
    pose: () => null
  };
};

B.compare = (s, i) => {
  const e = el('div', 'scene');
  const l = el('div', 'lbl', esc(s.label), e); l.style.top = '480px';
  const L = el('div', 'big', esc(s.left.num), e), R = el('div', 'big grad', esc(s.right.num), e), ar = el('div', 'big', '→', e);
  setS(L, { left: '-10px', width: '520px', top: '640px', fontSize: '210px' }); setS(R, { left: '470px', width: '520px', top: '640px', fontSize: '210px' });
  setS(ar, { left: '395px', width: '200px', top: '690px', fontSize: '130px', color: '#8a8a96', letterSpacing: '0' });
  const lc = el('div', 'lbl', esc(s.left.cap), e), rc = el('div', 'lbl', esc(s.right.cap), e);
  setS(lc, { left: '0', width: '500px', top: '900px', fontSize: '36px' }); setS(rc, { left: '480px', width: '500px', top: '900px', fontSize: '36px' });
  let note = null; if (s.note) { note = el('div', 'card glass', `<div class="t1">${esc(s.note.t1)}</div><div class="t2">${esc(s.note.t2)}</div>`, e); setS(note, { top: '990px', paddingLeft: '44px' }); }
  return {
    el: e, caps: true,
    update(t) {
      inAnim(l, prog(t, 0), 20); inAnim(L, prog(t, 0.3), 0, -60); inAnim(lc, prog(t, 0.3), 20);
      ar.style.opacity = prog(t, 0.8); inAnim(R, prog(t, 1.1), 0, 60, 1.5); inAnim(rc, prog(t, 1.1), 20);
      if (note) inAnim(note, prog(t, 1.9), 40);
    },
    pose: () => null
  };
};

B.cta = (s, i) => {
  const e = el('div', 'scene');
  const q = el('div', 'h1', `${esc(s.q1)}<br><span class="grad">${esc(s.q2)}</span>`, e);
  setS(q, { top: '950px', textAlign: 'center', fontSize: '84px' });
  const opts = (s.options || [['BƏLİ', 'green'], ['XEYR', 'red']]).map((o, k) => {
    const c = col(o[1]); const b = el('div', 'opt glass', esc(o[0]), e);
    setS(b, { left: (95 + k * 430) + 'px', top: '1160px', color: c, borderColor: c + 'cc', boxShadow: `0 0 34px ${c}55` });
    return b;
  });
  const hd = el('div', 'lbl grad', esc(s.handle || '@asifi4884'), e); setS(hd, { top: '1310px', font: '900 60px Inter' });
  return {
    el: e, caps: false,
    update(t) {
      inAnim(q, prog(t, 0.1, 0.5), 40);
      opts.forEach((b, k) => { const a = prog(t, 0.6 + k * 0.15); b.style.opacity = a; b.style.transform = `scale(${lerp(0.6, 1, eBack((t - 0.6 - k * 0.15) / 0.45))})`; });
      inAnim(hd, prog(t, 1.2), 20);
    },
    pose(t) { return { x: 0, y: 1.02, z: 0, s: 0.42, rx: 0.12, ry: 0.6 * t - 0.5, rz: 0, screen: 1 }; }
  };
};

// ---------- build scenes ----------
const SC = SPEC.scenes.map((s, i) => { const b = (B[s.type] || B.cards)(s, i); b.el.style.display = 'none'; $('stage').appendChild(b.el); return b; });

// captions: word timing from narration length (chars), grouped in short chunks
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
  if (id !== lastCap) {
    cap.innerHTML = `<div class="ln">${c.map(x => `<span class="w">${esc(x.w)}</span>`).join(' ')}</div>`; lastCap = id;
  }
  const ln = cap.firstElementChild, ws = ln.children;
  const pa = eBack((lt - c[0].st) / 0.22);
  ln.style.transform = `scale(${lerp(0.75, 1, pa)})`; ln.style.opacity = clamp((lt - c[0].st) / 0.08);
  for (let k = 0; k < ws.length; k++) {
    const on = lt >= c[k].st && (k === c.length - 1 || lt < c[k + 1].st);
    const kw = KEY.has(c[k].w.toLowerCase().replace(/[.,:;?!"]/g, '')) || /\d/.test(c[k].w);
    ws[k].style.color = on ? '#fff' : (kw ? A2 : '#fff');
    ws[k].style.background = on ? `linear-gradient(90deg, ${A}, ${A2})` : 'transparent';
    ws[k].style.boxShadow = on ? `0 0 30px ${A}aa` : 'none';
    ws[k].style.transform = on ? 'scale(1.08) rotate(-2deg)' : 'scale(1)';
  }
}

// ---------- three.js ----------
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
function planeUV(geo) {
  geo.computeBoundingBox(); const b = geo.boundingBox, p = geo.attributes.position, uv = geo.attributes.uv;
  for (let k = 0; k < p.count; k++) uv.setXY(k, (p.getX(k) - b.min.x) / (b.max.x - b.min.x), (p.getY(k) - b.min.y) / (b.max.y - b.min.y));
  uv.needsUpdate = true; return geo;
}
// screen texture: abstract wallpaper (no logos, no real UI)
const sc = document.createElement('canvas'); sc.width = 600; sc.height = 1240;
const sx = sc.getContext('2d');
function paintScreen(t) {
  const g = sx.createLinearGradient(0, 0, 600, 1240);
  g.addColorStop(0, A); g.addColorStop(0.55, A2); g.addColorStop(1, '#120a2a');
  sx.fillStyle = g; sx.fillRect(0, 0, 600, 1240);
  for (let k = 0; k < 3; k++) {
    const r = 260 + k * 60, cx = 300 + Math.sin(t * 0.6 + k * 2) * 160, cy = 420 + k * 260 + Math.cos(t * 0.5 + k) * 90;
    const rg = sx.createRadialGradient(cx, cy, 0, cx, cy, r); rg.addColorStop(0, k % 2 ? 'rgba(255,255,255,.35)' : 'rgba(255,120,200,.35)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    sx.fillStyle = rg; sx.fillRect(0, 0, 600, 1240);
  }
  sx.fillStyle = '#000'; sx.beginPath(); sx.roundRect(210, 34, 180, 52, 26); sx.fill();
}
paintScreen(0);
const stex = new THREE.CanvasTexture(sc); stex.colorSpace = THREE.SRGBColorSpace;

const phone = new THREE.Group(); scene.add(phone);
const PW = 1.46, PH = 3.0, PD = 0.1, PR = 0.24;
const metal = new THREE.MeshPhysicalMaterial({ color: 0x8e9098, metalness: 1, roughness: 0.26, clearcoat: 0.4, clearcoatRoughness: 0.2 });
const body = new THREE.Mesh(new THREE.ExtrudeGeometry(rr(PW, PH, PR), { depth: PD, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.035, bevelSegments: 8, curveSegments: 24 }), metal);
body.geometry.translate(0, 0, -PD / 2); phone.add(body);
const bez = new THREE.Mesh(new THREE.ShapeGeometry(rr(PW + 0.03, PH + 0.03, PR + 0.01), 24), new THREE.MeshBasicMaterial({ color: 0x050507 }));
bez.position.z = PD / 2 + 0.036; phone.add(bez);
const scr = new THREE.Mesh(planeUV(new THREE.ShapeGeometry(rr(PW - 0.07, PH - 0.07, PR - 0.03), 24)), new THREE.MeshBasicMaterial({ map: stex, toneMapped: false }));
scr.position.z = PD / 2 + 0.037; phone.add(scr);
const glass = new THREE.Mesh(new THREE.ShapeGeometry(rr(PW + 0.03, PH + 0.03, PR + 0.01), 24),
  new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.12, clearcoat: 1, envMapIntensity: 2.2 }));
glass.position.z = PD / 2 + 0.04; phone.add(glass);
// back glass + camera plateau with three lenses
const backMat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(A).lerp(new THREE.Color(0x222228), 0.65), metalness: 0.2, roughness: 0.35, clearcoat: 1 });
const back = new THREE.Mesh(new THREE.ShapeGeometry(rr(PW + 0.02, PH + 0.02, PR), 24), backMat);
back.position.z = -PD / 2 - 0.037; back.rotation.y = Math.PI; phone.add(back);
const plat = new THREE.Mesh(new THREE.ExtrudeGeometry(rr(0.66, 0.66, 0.16), { depth: 0.03, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 4 }), metal);
plat.position.set(0.32, 1.02, -PD / 2 - 0.07); phone.add(plat);
const lensMat = new THREE.MeshPhysicalMaterial({ color: 0x0b0b12, metalness: 0.3, roughness: 0.05, clearcoat: 1, envMapIntensity: 2.5 });
const ringMat = new THREE.MeshPhysicalMaterial({ color: 0xb8bac2, metalness: 1, roughness: 0.2 });
for (const [lx, ly] of [[0.17, 1.17], [0.17, 0.87], [0.47, 1.02]]) {
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 40), ringMat); ring.rotation.x = Math.PI / 2;
  ring.position.set(lx, ly, -PD / 2 - 0.1); phone.add(ring);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.065, 40), lensMat); lens.rotation.x = Math.PI / 2;
  lens.position.set(lx, ly, -PD / 2 - 0.105); phone.add(lens);
}
for (const [y0, y1, sd] of [[0.55, 0.85, -1], [0.25, 0.45, -1], [0.3, 0.75, 1]]) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.03, y1 - y0, 0.05), metal); b.position.set(sd * (PW / 2 + 0.045), (y0 + y1) / 2, 0); phone.add(b);
}
// floating particles for depth
const pc = document.createElement('canvas'); pc.width = pc.height = 64; const px = pc.getContext('2d');
const prg = px.createRadialGradient(32, 32, 0, 32, 32, 32); prg.addColorStop(0, 'rgba(255,255,255,1)'); prg.addColorStop(1, 'rgba(255,255,255,0)'); px.fillStyle = prg; px.fillRect(0, 0, 64, 64);
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const NP = 140, pp = new Float32Array(NP * 3), pbase = [];
for (let k = 0; k < NP; k++) pbase.push([rnd() * 8 - 4, rnd() * 14 - 7, rnd() * -10 + 2, 0.2 + rnd() * 0.5]);
const pgeo = new THREE.BufferGeometry(); pgeo.setAttribute('position', new THREE.BufferAttribute(pp, 3));
const pts = new THREE.Points(pgeo, new THREE.PointsMaterial({ size: 0.07, map: new THREE.CanvasTexture(pc), transparent: true, depthWrite: false,
  blending: THREE.AdditiveBlending, color: new THREE.Color(A2).lerp(new THREE.Color(0xffffff), 0.4), opacity: 0.7 }));
scene.add(pts);

// ---------- frame ----------
function sceneAt(t) { let i = 0; while (i < TIM.length - 1 && t >= TIM[i + 1].start) i++; return i; }
function poseOf(i, lt) { return SC[i].pose(lt) || POSE_OFF; }
function mixPose(a, b, k) { const o = {}; for (const key in a) o[key] = lerp(a[key], b[key], k); return o; }

window.renderAt = function (t) {
  const i = sceneAt(t), lt = t - TIM[i].start, dur = TIM[i].dur;
  // background aurora
  const bx = 18 + 10 * Math.sin(t * 0.21), by = 22 + 7 * Math.cos(t * 0.17), cx = 85 + 8 * Math.sin(t * 0.17 + 1.7), cy = 70 + 7 * Math.cos(t * 0.14 + 1.7);
  $('bg').style.background = `radial-gradient(60% 40% at ${bx}% ${by}%, ${A}55, transparent 70%),
    radial-gradient(55% 38% at ${cx}% ${cy}%, ${A2}55, transparent 70%),
    radial-gradient(50% 30% at ${45 + 10 * Math.sin(t * 0.25)}% 100%, ${A}44, transparent 70%), #07060d`;
  // chrome
  $('bar').firstElementChild.style.width = (W * t / total) + 'px';
  steps.forEach((b, k) => { b.style.width = k === i ? '46px' : '14px'; b.style.background = k === i ? A : (k < i ? 'rgba(255,255,255,.6)' : 'rgba(255,255,255,.22)');
    b.style.boxShadow = k === i ? `0 0 12px ${A}` : 'none'; });
  $('src').textContent = SPEC.scenes[i].source ? 'Mənbə: ' + SPEC.scenes[i].source : '';
  // scenes: current + neighbour during transitions
  SC.forEach((s, k) => { s.el.style.display = 'none'; });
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
  // flash + camera punch at cuts
  const dc = Math.min(lt, i < SC.length - 1 ? dur - lt : 99);
  const cutK = i > 0 || lt > dur - 0.2 ? Math.max(0, 1 - dc / 0.14) : 0;
  $('flash').style.opacity = 0.16 * cutK;
  drawCaps(i, lt);
  // phone pose (fly between scenes)
  let P = poseOf(i, lt);
  if (i > 0 && lt < 0.7) P = mixPose(poseOf(i - 1, TIM[i - 1].dur), P, eIO(lt / 0.7));
  phone.position.set(P.x, P.y, P.z); phone.scale.setScalar(P.s); phone.rotation.set(P.rx, P.ry, P.rz);
  phone.visible = P.z > -20 || P.s > 0.05;
  paintScreen(t); stex.needsUpdate = true;
  L1.position.set(-4 + 2 * Math.sin(t * 0.7), 3, 4); L2.position.set(4, -2 + 2 * Math.cos(t * 0.6), 3);
  for (let k = 0; k < NP; k++) { const b = pbase[k]; pp[k * 3] = b[0] + 0.3 * Math.sin(t * 0.3 + k); pp[k * 3 + 1] = ((b[1] + t * b[3] + 7) % 14) - 7; pp[k * 3 + 2] = b[2]; }
  pgeo.attributes.position.needsUpdate = true;
  cam.position.z = 10 - 0.6 * cutK; cam.rotation.z = 0.01 * Math.sin(t * 0.5);
  R.render(scene, cam);
  return i;
};
window.__ready = document.fonts.ready.then(() => { window.renderAt(0); return true; });
