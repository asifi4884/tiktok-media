import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame } from "remotion";

export const FONT = "Inter, 'Inter Display', 'Noto Color Emoji', system-ui, sans-serif";
export const YELLOW = "#FFD60A";
export const FPS = 30;
export const ease = Easing.bezier(0.16, 1, 0.3, 1);
export const ip = (f: number, i: number[], o: number[], e: (t: number) => number = ease) =>
  interpolate(f, i, o, { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: e });

/* 6 palettes: [main, second, background hue]. Index chosen per video by render.py (never the same as the last videos). */
export const PALETTES: [string, string, number][] = [
  ["#5ee7ff", "#a78bfa", 220],
  ["#ff2d92", "#ff9f0a", 330],
  ["#30d158", "#a8ff3e", 140],
  ["#FFD60A", "#ff453a", 30],
  ["#0a84ff", "#64d2ff", 205],
  ["#bf5af2", "#ff375f", 290],
];
export const grad = (p: number, deg = 90) => `linear-gradient(${deg}deg,${PALETTES[p][0]},${PALETTES[p][1]})`;

/* ---------- background: drifting colour blobs + stars + vignette ---------- */
export const Background: React.FC<{ hue: number; light?: boolean }> = ({ hue, light }) => {
  const f = useCurrentFrame();
  const blob = (x: number, y: number, s: number, h: number, sp: number) => (
    <div style={{ position: "absolute", left: x + Math.sin(f / sp) * 120 - s * 0.4, top: y + Math.cos(f / (sp * 1.3)) * 140 - s * 0.4, width: s * 1.8, height: s * 1.8,
      background: `radial-gradient(circle, hsl(${h} 90% ${light ? 75 : 55}%) 0%, transparent 62%)`, opacity: light ? 0.6 : 0.55 }} />
  );
  return (
    <AbsoluteFill style={{ background: light ? "#f2f2f5" : "#05060b", overflow: "hidden" }}>
      {blob(-200, 200, 900, hue, 40)}
      {blob(500, 1100, 1000, hue + 60, 55)}
      {blob(200, 600, 600, hue + 180, 70)}
      {!light &&
        Array.from({ length: 60 }).map((_, i) => {
          const y = (((i * 331 - f * (1 + (i % 3))) % 1920) + 1920) % 1920;
          return <div key={i} style={{ position: "absolute", left: (i * 197) % 1080, top: y, width: 3, height: 3, borderRadius: 2, background: "white", opacity: 0.15 + (i % 5) * 0.08 }} />;
        })}
      {!light && <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 45%, transparent 40%, rgba(0,0,0,0.75) 100%)" }} />}
    </AbsoluteFill>
  );
};

/* ---------- big kinetic text ---------- */
export const Big: React.FC<{ f: number; text: string; top: number; size?: number; bg?: string; color?: string; delay?: number; align?: "center" | "left"; left?: number; width?: number }> = ({
  f, text, top, size = 130, bg, color = "white", delay = 0, align = "center", left = 0, width = 1080,
}) => (
  <div style={{ position: "absolute", top, left: align === "left" ? left : 0, width: align === "left" ? width : 1080, padding: "0 60px", boxSizing: "border-box",
    textAlign: align, fontFamily: FONT, fontWeight: 900, fontSize: size, letterSpacing: -size * 0.03, lineHeight: 1.02, color,
    background: bg, WebkitBackgroundClip: bg ? "text" : undefined, WebkitTextFillColor: bg ? "transparent" : undefined,
    scale: ip(f - delay, [0, 10], [1.5, 1]), opacity: ip(f - delay, [0, 6], [0, 1]), filter: `blur(${ip(f - delay, [0, 8], [18, 0])}px)`,
    transformOrigin: align === "left" ? "left center" : "center" }}>
    {text}
  </div>
);

/* ---------- icons (SVG so nothing depends on emoji fonts) ---------- */
export const Icon: React.FC<{ name: string; size?: number; color?: string }> = ({ name, size = 70, color = "white" }) => {
  const p: Record<string, React.ReactNode> = {
    plus: <path d="M12 4v16M4 12h16" stroke={color} strokeWidth={3.2} strokeLinecap="round" />,
    heart: <path d="M12 21s-8-5.2-8-11a4.6 4.6 0 0 1 8-3 4.6 4.6 0 0 1 8 3c0 5.8-8 11-8 11z" fill={color} />,
    save: <path d="M6 3h12v18l-6-4.5L6 21z" fill={color} />,
    share: <path d="M14 4l7 7-7 7v-4c-6 0-9 2-11 6 0-7 3-12 11-13z" fill={color} />,
    ok: <path d="M4 12.5l5 5L20 6.5" stroke={color} strokeWidth={3.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />,
    no: <path d="M6 6l12 12M18 6L6 18" stroke={color} strokeWidth={3.2} strokeLinecap="round" />,
    sun: <g fill={color}><circle cx="12" cy="12" r="4.5" />{[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <rect key={a} x="11" y="1" width="2" height="4" rx="1" transform={`rotate(${a} 12 12)`} />)}</g>,
    moon: <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" fill={color} />,
    down: <path d="M12 4v15M5 12l7 7 7-7" stroke={color} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24">{p[name]}</svg>;
};

export const pop = (f: number) => spring({ frame: f, fps: FPS, config: { damping: 14, stiffness: 120 } });
