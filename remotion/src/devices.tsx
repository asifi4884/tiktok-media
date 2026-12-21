import React from "react";
import { AbsoluteFill } from "remotion";
import { FONT, ip, pop, YELLOW, Icon } from "./kit";


export type ScreenSpec =
  | { kind: "big"; top?: string; big: string; sub?: string; bg?: string }
  | { kind: "chat"; msgs: { t: string; me?: boolean }[] }
  | { kind: "list"; title?: string; rows: string[]; hi?: number }
  | { kind: "wipe" }
  | { kind: "rings"; labels?: string[] }
  | { kind: "checks"; items: { t: string; ok?: boolean }[] };

const COLORS: Record<string, string> = {
  silver: "#c0c0c8", black: "#3a3b40", white: "#e8e8ec", gold: "#d8c49a", blue: "#3b6fd8", red: "#d83a3a", orange: "#ff8a2a",
  purple: "#9a8cff", pink: "#ff8ab0", green: "#5cc98a", titanium: "#8a8f98", yellow: "#ffd60a", teal: "#5ac8c8",
};
export const col = (c?: string) => (c ? COLORS[c] ?? c : "#8a8f98");

/* What is drawn inside the device screen. k = font scale (watch is small). */
export const Screen: React.FC<{ s?: ScreenSpec; f: number; k: number; accent: string }> = ({ s, f, k, accent }) => {
  const base: React.CSSProperties = { fontFamily: FONT, color: "white", padding: `${90 * k}px ${30 * k}px 30px`, boxSizing: "border-box" };
  if (!s) return <AbsoluteFill style={{ background: `linear-gradient(160deg,${accent},#5e5ce6 55%,#ff5fa2)` }} />;
  if (s.kind === "big")
    return (
      <AbsoluteFill style={{ ...base, background: s.bg ?? `linear-gradient(160deg,${accent},#5e5ce6 60%,#1a1030)`, justifyContent: "center", alignItems: "center", textAlign: "center" }}>
        {s.top && <div style={{ fontSize: 50 * k, fontWeight: 700, opacity: 0.85 }}>{s.top}</div>}
        <div style={{ fontSize: (s.big.length > 6 ? 100 : 150) * k, fontWeight: 900, letterSpacing: -5 * k, lineHeight: 1, scale: ip(f, [8, 20], [0.4, 1]) }}>{s.big}</div>
        {s.sub && <div style={{ marginTop: 18 * k, fontSize: 38 * k, fontWeight: 600, opacity: ip(f, [18, 28], [0, 0.9]) }}>{s.sub}</div>}
      </AbsoluteFill>
    );
  if (s.kind === "chat")
    return (
      <AbsoluteFill style={{ ...base, background: "#0b0b12", display: "flex", flexDirection: "column", justifyContent: "center" }}>
        {s.msgs.map((m, i) => {
          const d = 10 + i * 16;
          return (
            <div key={i} style={{ alignSelf: m.me ? "flex-end" : "flex-start", maxWidth: "78%", margin: `${12 * k}px 0`, padding: `${18 * k}px ${24 * k}px`, borderRadius: 28 * k,
              fontSize: 30 * k, fontWeight: 600, background: m.me ? "#0a84ff" : "rgba(255,255,255,.14)", opacity: ip(f, [d, d + 8], [0, 1]), translate: `0 ${ip(f, [d, d + 10], [40, 0])}px` }}>{m.t}</div>
          );
        })}
        <div style={{ position: "absolute", bottom: 50 * k, left: "50%", translate: "-50% 0", width: 130 * k, height: 130 * k, borderRadius: "50%", scale: 1 + Math.sin(f / 5) * 0.08,
          background: "conic-gradient(from 0deg,#ff2d92,#5e5ce6,#0af,#30d158,#ff9f0a,#ff2d92)", filter: "blur(6px)", rotate: `${f * 6}deg` }} />
      </AbsoluteFill>
    );
  if (s.kind === "list")
    return (
      <AbsoluteFill style={{ ...base, background: "#111318" }}>
        {s.title && <div style={{ fontSize: 38 * k, fontWeight: 800, margin: `${20 * k}px 0 ${24 * k}px` }}>{s.title}</div>}
        {s.rows.map((r, i) => (
          <div key={i} style={{ minHeight: 88 * k, borderRadius: 22 * k, marginBottom: 14 * k, display: "flex", alignItems: "center", padding: `0 ${22 * k}px`, fontSize: 30 * k, fontWeight: 600,
            background: i === (s.hi ?? -1) ? "#0a84ff" : "rgba(255,255,255,.08)", translate: `${ip(f, [8 + i * 5, 20 + i * 5], [420, 0])}px 0` }}>
            <span style={{ width: 38 * k, height: 38 * k, flexShrink: 0, borderRadius: 10 * k, background: `hsl(${i * 55} 80% 55%)`, marginRight: 20 * k }} />
            {r}
          </div>
        ))}
      </AbsoluteFill>
    );
  if (s.kind === "wipe") {
    const w = ip(f, [16, 50], [0, 100]);
    const page = (dark: boolean) => [0, 1, 2, 3, 4].map((i) => (
      <div key={i} style={{ height: i === 0 ? 220 * k : 40 * k, margin: `${40 * k}px ${34 * k}px 0`, borderRadius: 14, background: dark ? (i ? "#2a2c33" : "#23252d") : i ? "#e3e4e8" : "#d9dce3", width: i ? `${90 - i * 12}%` : "auto" }} />
    ));
    return (
      <>
        <AbsoluteFill style={{ background: "#f5f5f7", paddingTop: 60 * k }}>{page(false)}</AbsoluteFill>
        <AbsoluteFill style={{ clipPath: `inset(0 ${100 - w}% 0 0)`, background: "#0d0e12", paddingTop: 60 * k }}>{page(true)}</AbsoluteFill>
        <div style={{ position: "absolute", top: 0, bottom: 0, left: `${w}%`, width: 6, background: YELLOW, boxShadow: `0 0 40px ${YELLOW}`, opacity: w > 0 && w < 100 ? 1 : 0 }} />
      </>
    );
  }
  if (s.kind === "rings") {
    const ring = (r: number, c: string, p: number) => (
      <circle cx="200" cy="200" r={r} fill="none" stroke={c} strokeWidth="34" strokeLinecap="round" strokeDasharray={`${2 * Math.PI * r * p} 9999`} transform="rotate(-90 200 200)" />
    );
    return (
      <AbsoluteFill style={{ ...base, background: "#000", alignItems: "center", justifyContent: "center" }}>
        <svg width={400 * k} height={400 * k} viewBox="0 0 400 400">
          {ring(170, "#ff2d55", ip(f, [10, 50], [0, 0.85]))}
          {ring(130, "#a8ff3e", ip(f, [16, 56], [0, 0.7]))}
          {ring(90, "#3ee6ff", ip(f, [22, 62], [0, 0.95]))}
        </svg>
        <div style={{ display: "flex", gap: 14 * k, marginTop: 24 * k, width: "100%" }}>
          {(s.labels ?? []).map((t, i) => (
            <div key={i} style={{ flex: 1, padding: 20 * k, borderRadius: 22 * k, background: "rgba(255,255,255,.1)", fontSize: 28 * k, fontWeight: 700, textAlign: "center", opacity: ip(f, [36 + i * 8, 46 + i * 8], [0, 1]) }}>{t}</div>
          ))}
        </div>
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{ ...base, background: "#0d0e12", justifyContent: "center" }}>
      {s.items.map((it, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", gap: 18 * k, marginBottom: 22 * k, fontSize: 34 * k, fontWeight: 700, opacity: ip(f, [10 + i * 8, 18 + i * 8], [0, 1]), translate: `${ip(f, [10 + i * 8, 20 + i * 8], [-60, 0])}px 0` }}>
          <div style={{ width: 56 * k, height: 56 * k, borderRadius: 30 * k, flexShrink: 0, background: it.ok === false ? "#ff453a" : "#30d158", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name={it.ok === false ? "no" : "ok"} size={36 * k} />
          </div>
          {it.t}
        </div>
      ))}
    </AbsoluteFill>
  );
};

/* ---------- real-looking devices in CSS 3D (titanium frame, island, glare sweep, idle float) ---------- */
export type DeviceName = "phone" | "tablet" | "watch" | "laptop";
const SIZES: Record<DeviceName, { w: number; h: number; r: number; pad: number; k: number }> = {
  phone: { w: 470, h: 960, r: 78, pad: 16, k: 1 },
  tablet: { w: 700, h: 940, r: 54, pad: 26, k: 1.1 },
  watch: { w: 400, h: 480, r: 120, pad: 26, k: 0.62 },
  laptop: { w: 920, h: 600, r: 28, pad: 22, k: 0.95 },
};

export const Device: React.FC<{ f: number; device?: DeviceName; color?: string; screen?: ScreenSpec; accent: string; side?: number; x?: number; y?: number; scale?: number; tilt?: number }> = ({
  f, device = "phone", color, screen, accent, side = 1, x = 540, y = 330, scale = 1, tilt = 1,
}) => {
  const S = SIZES[device] ?? SIZES.phone;
  const c = col(color);
  const p = pop(f);
  // swing-in: the device turns from almost side-on to the front, overshoots a little, then floats
  const rotY = ip(f, [0, 24], [-72 * side * tilt, 10 * side * tilt]) + ip(f, [24, 90], [0, 6 * side * tilt], (x) => x) + Math.sin(f / 18) * 3;
  const rotX = (device === "laptop" ? 4 : 8) + Math.cos(f / 22) * 2;
  const glare = ip(f, [5, 45], [-120, 220]);
  const body = (
    <div style={{ width: S.w, height: S.h, borderRadius: S.r, padding: S.pad, boxSizing: "border-box",
      background: device === "laptop" ? "#1b1c20" : `linear-gradient(135deg,#f4f4f6,${c} 30%,#2a2c31 55%,${c} 80%,#f4f4f6)`,
      boxShadow: `0 80px 160px rgba(0,0,0,.7), inset 0 0 0 2px rgba(255,255,255,.35), ${-rotY * 0.6}px 0 0 0 #1a1b1f, ${rotY * 0.25}px 0 40px ${accent}55` }}>
      <div style={{ position: "relative", width: "100%", height: "100%", borderRadius: Math.max(S.r - S.pad, 8), overflow: "hidden", background: "#000" }}>
        <Screen s={screen} f={f} k={S.k} accent={accent} />
        {device === "phone" && <div style={{ position: "absolute", top: 22, left: "50%", translate: "-50% 0", width: 150, height: 44, borderRadius: 30, background: "#000", zIndex: 5 }} />}
        <div style={{ position: "absolute", inset: 0, background: `linear-gradient(115deg, transparent ${glare - 30}%, rgba(255,255,255,.26) ${glare}%, transparent ${glare + 25}%)`, zIndex: 6 }} />
      </div>
    </div>
  );
  return (
    <div style={{ position: "absolute", left: x, top: y, translate: "-50% 0", perspective: 1800 }}>
      <div style={{ scale: (0.5 + p * 0.5) * scale, transform: `rotateY(${rotY}deg) rotateX(${rotX}deg)`, display: "flex", flexDirection: "column", alignItems: "center" }}>
        {device === "watch" && <div style={{ width: 250, height: 220, background: `linear-gradient(90deg,#222,${c},#222)`, borderRadius: "30px 30px 0 0", marginBottom: -20 }} />}
        {body}
        {device === "watch" && <div style={{ width: 250, height: 220, background: `linear-gradient(90deg,#222,${c},#222)`, borderRadius: "0 0 30px 30px", marginTop: -20 }} />}
        {device !== "laptop" && <div style={{ width: S.w * 0.9, height: 60, marginTop: 40, borderRadius: "50%", background: "radial-gradient(ellipse, rgba(0,0,0,.55), transparent 70%)", opacity: ip(f, [10, 30], [0, 1]), transform: "rotateX(70deg)" }} />}
        {device === "laptop" && <div style={{ width: 1060, height: 40, borderRadius: "0 0 30px 30px", background: `linear-gradient(180deg,#d8d9de,${c})`, boxShadow: "0 40px 80px rgba(0,0,0,.6)" }} />}
      </div>
    </div>
  );
};
