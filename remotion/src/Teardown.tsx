// @ts-nocheck
/* Real 3D phone (three.js). mode: "spin" (back -> front, for hooks), "open" (opens in layers), "charge" (battery close-up). */
import React, { useLayoutEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { FONT, ip } from "./kit";
import { col } from "./devices";
const W = 1080, H = 1920;
const mix = (a, b, t) => a + (b - a) * t;
const M = (color, metalness = 0, roughness = 0.5, o = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...o });
const slab = (w, h, d, r, mat) => {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 4, curveSegments: 20 });
  g.translate(0, 0, -d / 2); return new THREE.Mesh(g, mat);
};
const box = (w, h, d, m, x, y, z, p) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); p.add(b); return b; };
const tex = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { x: c.getContext("2d"), t }; };

const build = (color, accent) => {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(W, H); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15;
  const S = new THREE.Scene(); S.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; S.environmentIntensity = 0.8;
  const key = new THREE.DirectionalLight("#fff", 2.2); key.position.set(3, 5, 7); S.add(key);
  const l1 = new THREE.PointLight(accent, 70); l1.position.set(-4, 2, 1); S.add(l1);
  const heat = new THREE.PointLight("#ff3b1f", 0); heat.position.set(0, -0.6, 2.2);
  const cam = new THREE.PerspectiveCamera(32, W / H, 0.1, 100), ph = new THREE.Group(); S.add(ph); ph.add(heat);
  const body = col(color), metal = M(body, 0.9, 0.28);
  const back = new THREE.Group(); back.add(slab(1.92, 3.96, 0.13, 0.31, metal)); ph.add(back);
  const glass = slab(1.8, 3.84, 0.01, 0.26, M(body, 0.35, 0.35)); glass.position.z = -0.085; back.add(glass);
  const inner = slab(1.74, 3.78, 0.01, 0.24, M("#23262d", 0.6, 0.5)); inner.position.z = 0.085; back.add(inner);
  for (const q of [0.42, 0.5, 0.58]) { const c = new THREE.Mesh(new THREE.TorusGeometry(q, 0.022, 10, 64), M("#d08a4a", 1, 0.3)); c.position.set(0, -0.15, 0.13); back.add(c); }
  const bump = slab(0.9, 0.9, 0.06, 0.25, M(body, 0.6, 0.25)); bump.position.set(0.42, 1.42, -0.13); back.add(bump);
  for (const [x, y] of [[0.21, 1.63], [0.63, 1.63], [0.42, 1.21]]) {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 40), M("#07090f", 0.5, 0.06)); l.rotation.x = Math.PI / 2; l.position.set(x, y, -0.2); back.add(l);
    const k = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.022, 12, 48), M("#d5d9e2", 1, 0.2)); k.position.set(x, y, -0.24); back.add(k);
    const g = new THREE.Mesh(new THREE.CircleGeometry(0.07, 32), M("#1b2f6b", 0.8, 0.1)); g.rotation.y = Math.PI; g.position.set(x, y, -0.245); back.add(g);
  }
  // logic board + camera module + speaker
  const board = new THREE.Group(); ph.add(board); const pcb = M("#10231d", 0.3, 0.55), chip = M("#2a2e36", 0.5, 0.35), shield = M("#aeb4bf", 0.95, 0.32), gold = M("#d9ab4a", 1, 0.3);
  const b1 = slab(0.72, 1.55, 0.03, 0.06, pcb); b1.position.set(-0.45, 1.02, 0); board.add(b1);
  const b2 = slab(1.6, 0.42, 0.03, 0.06, pcb); b2.position.set(0, -1.66, 0); board.add(b2);
  box(0.5, 0.5, 0.05, shield, -0.45, 1.38, 0.05, board); box(0.42, 0.34, 0.05, chip, -0.48, 0.86, 0.05, board); box(0.3, 0.2, 0.05, shield, -0.5, 0.48, 0.05, board);
  for (let i = 0; i < 14; i++) box(0.05, 0.03, 0.03, gold, -0.74 + (i % 7) * 0.09, 0.62 - Math.floor(i / 7) * 0.05, 0.035, board);
  box(0.55, 0.26, 0.09, shield, -0.42, -1.66, 0.06, board); box(0.5, 0.28, 0.09, chip, 0.42, -1.66, 0.06, board);
  const cm = slab(0.74, 0.74, 0.08, 0.14, M("#1a1d24", 0.6, 0.35)); cm.position.set(0.4, 1.4, 0); board.add(cm);
  for (const [x, y] of [[0.23, 1.57], [0.57, 1.57], [0.4, 1.23]]) { const c = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.025, 10, 32), shield); c.position.set(x, y, 0.07); board.add(c); }
  // battery
  const bat = new THREE.Group(); ph.add(bat); const bm = M("#14161b", 0.35, 0.45, { emissive: "#000" });
  const bs = slab(1.5, 1.72, 0.1, 0.08, bm); bat.add(bs); const bt = tex(600, 690);
  const bl = new THREE.Mesh(new THREE.PlaneGeometry(1.44, 1.656), new THREE.MeshBasicMaterial({ map: bt.t, transparent: true, toneMapped: false })); bl.position.z = 0.075; bat.add(bl);
  box(0.16, 0.3, 0.03, gold, -0.3, 0.98, 0, bat);
  // display
  const scr = new THREE.Group(); ph.add(scr); scr.add(slab(1.9, 3.94, 0.03, 0.3, M("#08090c", 0.6, 0.15))); const st = tex(720, 1510);
  const sp = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 3.78), new THREE.MeshBasicMaterial({ map: st.t, transparent: true, toneMapped: false })); sp.position.z = 0.037; scr.add(sp);
  return { r, S, cam, ph, back, board, bat, bm, bt, scr, st, heat };
};
const drawScreen = ({ x, t }, accent, s) => {
  x.clearRect(0, 0, 720, 1510); x.save(); x.beginPath(); x.roundRect(0, 0, 720, 1510, 105); x.clip();
  const g = x.createLinearGradient(0, 0, 720, 1510); g.addColorStop(0, accent); g.addColorStop(0.6, "#5e5ce6"); g.addColorStop(1, "#1a1030"); x.fillStyle = g; x.fillRect(0, 0, 720, 1510);
  x.fillStyle = "#000"; x.beginPath(); x.roundRect(262, 40, 196, 58, 29); x.fill(); x.fillStyle = "#fff"; x.textAlign = "center";
  if (s?.top) { x.font = "700 74px Inter"; x.fillText(s.top, 360, 640); }
  x.font = `900 ${(s?.big ?? "").length > 5 ? 150 : 220}px Inter`; x.fillText(s?.big ?? "", 360, 850); if (s?.sub) { x.font = "600 56px Inter"; x.fillText(s.sub, 360, 950); }
  x.restore(); t.needsUpdate = true;
};
const drawBat = ({ x, t }, p, hot) => {
  x.clearRect(0, 0, 600, 690); const c = `hsl(${mix(140, 4, hot)} 72% 48%)`;
  x.fillStyle = "#22252d"; x.beginPath(); x.roundRect(30, 30, 540, 630, 40); x.fill(); x.save(); x.clip(); x.fillStyle = c; x.fillRect(30, 660 - 630 * p, 540, 630 * p); x.restore();
  x.fillStyle = "#fff"; x.textAlign = "center"; x.font = "900 170px Inter"; x.fillText(Math.round(p * 100) + "%", 300, 400); t.needsUpdate = true;
};

export const Phone3D: React.FC<{ f: number; mode: "spin" | "open" | "charge"; color?: string; accent: string; screen?: any; len?: number; label?: string; x?: number; y?: number; scale?: number; fallback?: React.ReactNode }> = ({ f, mode, color, accent, screen, len = 120, label, x: px = 540, y: py = 300, scale: ps = 0.95, fallback = null }) => {
  const [failed, setFailed] = useState(false); // no WebGL -> show the normal CSS device instead
  const host = useRef(null), ctx = useRef(null), tag = useRef(null);
  useLayoutEffect(() => { let c; try { c = build(color, accent); } catch (e) { setFailed(true); return; } ctx.current = c; host.current.prepend(c.r.domElement); drawScreen(c.st, accent, screen);
    return () => { c.r.dispose(); c.r.forceContextLoss(); c.r.domElement.remove(); ctx.current = null; }; }, []);
  useLayoutEffect(() => {
    const c = ctx.current; if (!c) return; const lin = (x) => x;
    let ex = 0, ry = 0, rx = 0.05, d = 13.6, p = 0.2, hot = 0, y = 0.78, x = 0, out = 0;
    if (mode === "spin") { ry = ip(f, [0, 34], [Math.PI + 0.7, -0.22]) + ip(f, [34, 120], [0, 0.4], lin); d = ip(f, [0, 20], [19, 13.4]); }
    if (mode === "open") { ex = ip(f, [16, 48], [0, 1]); ry = ip(f, [0, 16], [0.5, 0]) + mix(0, -0.82, ex) + ip(f, [48, len], [0, 0.22], lin); rx = 0.05 + 0.2 * ex; d = 13.6 + 3.8 * ex; x = 0.72 * ex; }
    if (mode === "charge") { ex = 1; out = ip(f, [0, 22], [0, 1]); ry = mix(-0.6, -0.18, out) + ip(f, [22, len], [0, 0.34], lin); rx = mix(0.25, 0.1, out); d = mix(17.4, 13.4, out); x = mix(0.72, 0, out); p = ip(f, [16, len * 0.62], [0.2, 1], lin); hot = ip(f, [len * 0.42, len * 0.65], [0, 1], lin); y = 0.78; }
    ry += Math.sin(f / 20) * 0.03;
    c.ph.rotation.set(rx, ry, 0); c.ph.position.set(x, y, 0); const sh = hot * 0.012; c.ph.position.x += Math.sin(f * 2.9) * sh;
    c.back.position.z = -1.5 * ex; c.board.position.z = -0.45 * ex + 0.09 * (1 - ex) - 0.02; c.bat.position.set(0, -0.42, 0.06 + 0.55 * ex); c.board.visible = c.bat.visible = ex > 0.02; c.scr.position.set(-0.95 * ex - 3.4 * out, 0, 0.13 + 1.75 * ex + out); c.scr.visible = out < 0.98;
    c.heat.intensity = 45 * hot * (0.85 + 0.15 * Math.sin(f / 2)); c.bm.emissive.setRGB(0.5 * hot, 0.04 * hot, 0); drawBat(c.bt, p, hot);
    c.cam.position.set(0, 0, d); c.cam.lookAt(0, 0, 0); c.r.render(c.S, c.cam);
    if (tag.current) { const v = new THREE.Vector3(0.72, 0.5, 0.1); c.bat.localToWorld(v); v.project(c.cam); tag.current.style.left = ((v.x + 1) / 2) * W + "px"; tag.current.style.top = ((1 - v.y) / 2) * H + "px"; }
  });
  const k = ip(f, [44, 54], [0, 1]);
  if (failed) return <>{fallback}</>;
  return (
    <div ref={host} style={{ position: "absolute", left: 0, top: 0, width: W, height: H, transformOrigin: "540px 770px", transform: `translate(${px - 540}px, ${py - 300}px) scale(${ps / 0.95})` }}>
      {label && <div ref={tag} style={{ position: "absolute", opacity: k }}>
        <div style={{ position: "absolute", left: -11, top: -11, width: 22, height: 22, borderRadius: 11, background: "#FFD60A", boxShadow: "0 0 24px #FFD60A" }} />
        <div style={{ position: "absolute", left: 0, bottom: 0, width: 4, height: 330 * k, background: "#FFD60A" }} />
        <div style={{ position: "absolute", left: 0, bottom: 330, translate: "-50% 0", padding: "14px 30px", borderRadius: 20, background: "#FFD60A", color: "#0b0b10", fontFamily: FONT, fontWeight: 900, fontSize: 46, whiteSpace: "nowrap" }}>{label}</div>
      </div>}
    </div>
  );
};
