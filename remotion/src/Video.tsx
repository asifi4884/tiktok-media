import React from "react";
import { AbsoluteFill, Easing, Sequence, useCurrentFrame } from "remotion";
import { Background, FONT, FPS, ip, PALETTES, YELLOW } from "./kit";
import { Body, Hook, hookIsLight, SceneSpec } from "./scenes";

export type Timing = { frames: number; lead: number; ad: number; words?: number[] | null };
export type Props = {
  spec: { header?: boolean; date?: string; kicker?: string; keywords?: string[]; cover_time?: number; scenes: SceneSpec[] };
  tim: Timing[];
  cover: { variant: number; palette: number };
};

/* Word-by-word captions: the current chunk (<= ~22 chars) is shown, the spoken word turns yellow and pops. */
export const Caption: React.FC<{ text: string; t: Timing; keywords: string[]; dark: boolean; hideUntil: number }> = ({ text, t, keywords, dark, hideUntil }) => {
  const f = useCurrentFrame();
  if (f < hideUntil) return null;
  const words = text.split(/\s+/).filter(Boolean);
  const total = words.reduce((a, w) => a + w.length + 1, 0);
  let acc = 0;
  const exact = t.words && t.words.length === words.length ? t.words : null; // real word timing from ElevenLabs
  const starts = words.map((w, i) => { const s = exact ? (t.lead + exact[i]) * FPS : (t.lead + (t.ad * acc) / total) * FPS; acc += w.length + 1; return s; });
  const chunks: number[][] = [];
  let cur: number[] = [], len = 0;
  words.forEach((w, i) => {
    if (cur.length && (len + w.length > 22 || /[.!?]$/.test(words[i - 1]))) { chunks.push(cur); cur = []; len = 0; }
    cur.push(i); len += w.length + 1;
  });
  if (cur.length) chunks.push(cur);
  let wi = 0;
  starts.forEach((s, i) => { if (f >= s) wi = i; });
  const chunk = chunks.find((c) => c.includes(wi)) ?? chunks[0];
  const kw = (w: string) => keywords.some((k) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "").startsWith(k.toLowerCase()));
  return (
    <div style={{ position: "absolute", left: 70, right: 70, bottom: 200, textAlign: "center", fontFamily: FONT, fontWeight: 900, fontSize: 68, lineHeight: 1.15,
      textShadow: dark ? "none" : "0 6px 24px rgba(0,0,0,.9)", opacity: ip(f, [0, 4], [0, 1]) }}>
      {chunk.map((i) => (
        <span key={i} style={{ display: "inline-block", margin: "0 10px", color: i === wi ? YELLOW : kw(words[i]) ? "#5ee7ff" : dark ? "#0b0b10" : "white",
          WebkitTextStroke: i === wi && dark ? "2px #0b0b10" : undefined, scale: i === wi ? ip(f - starts[i], [0, 5], [1.35, 1.08]) : 1, opacity: i <= wi ? 1 : 0.35 }}>
          {words[i]}
        </span>
      ))}
    </div>
  );
};

const SceneWrap: React.FC<{ s: SceneSpec; idx: number; t: Timing; p: Props }> = ({ s, idx, t, p }) => {
  const f = useCurrentFrame();
  const { variant, palette } = p.cover;
  const len = t.frames;
  const isHook = s.type === "hook";
  const light = isHook && hookIsLight(variant);
  const hue = PALETTES[(palette + idx) % 6][2] + idx * 23;
  const enter = isHook ? 0 : ip(f, [0, 9], [1, 0]);
  const exit = ip(f, [len - 6, len], [0, 1], Easing.in(Easing.cubic));
  const c = { f, idx, pal: palette, variant, len };
  // 4 different cuts, so scene changes never feel the same: zoom-through, whip pan, circle reveal, rise
  const kind = isHook ? -1 : (idx + palette) % 4;
  const push = 1 + ip(f, [0, len], [0, 0.06], (x) => x); // slow camera push-in during every scene
  const hit = s.type === "bignum" || s.type === "surprise" ? Math.max(0, 1 - f / 10) : 0; // impact shake on big numbers
  const shake = `${Math.sin(f * 2.7) * 18 * hit}px ${Math.cos(f * 3.1) * 14 * hit}px`;
  let tr: React.CSSProperties = isHook ? { scale: push } : {};
  if (kind === 0) tr = { scale: push + enter * 0.35 - exit * 0.12, filter: `blur(${enter * 24 + exit * 18}px)` };
  else if (kind === 1) tr = { scale: `${push + enter * 0.4} ${push}`, translate: `${enter * 1100 - exit * 300}px 0`, filter: `blur(${enter * 30 + exit * 20}px)` };
  else if (kind === 2) tr = { scale: push - exit * 0.1, clipPath: `circle(${ip(f, [0, 11], [0, 140])}% at 50% 45%)`, filter: `blur(${exit * 18}px)` };
  else if (kind === 3) tr = { scale: push - exit * 0.1, translate: `0 ${enter * 900}px`, rotate: `${enter * 6}deg`, filter: `blur(${enter * 16 + exit * 18}px)` };
  return (
    <AbsoluteFill>
      <Background hue={hue} light={light} />
      <AbsoluteFill style={{ ...tr, translate: tr.translate ?? shake, opacity: 1 - exit * 0.6 }}>
        {isHook ? <Hook s={s} c={c} /> : <Body s={s} c={c} />}
      </AbsoluteFill>
      <Caption text={s.say} t={t} keywords={p.spec.keywords ?? []} dark={light} hideUntil={isHook ? Math.round(((p.spec.cover_time ?? 1.5) + 0.4) * FPS) : 0} />
      {!isHook && <AbsoluteFill style={{ background: "white", opacity: ip(f, [0, 5], [0.3, 0]) }} />}
    </AbsoluteFill>
  );
};

const Header: React.FC<{ p: Props; total: number; hookLen: number }> = ({ p, total, hookLen }) => {
  const f = useCurrentFrame();
  const dark = hookIsLight(p.cover.variant) && f < hookLen;
  const fg = dark ? "#0b0b10" : "white";
  return (
    <>
      <div style={{ position: "absolute", top: 0, left: 0, height: 10, width: `${(f / total) * 100}%`, background: `linear-gradient(90deg,${PALETTES[p.cover.palette][0]},${YELLOW})` }} />
      {p.spec.header !== false && <div style={{ position: "absolute", top: 120, left: 80, padding: "14px 30px", borderRadius: 40, border: `2px solid ${dark ? "rgba(0,0,0,.2)" : "rgba(255,255,255,.25)"}`,
        background: dark ? "rgba(255,255,255,.7)" : "rgba(255,255,255,.08)", fontFamily: FONT, fontWeight: 800, fontSize: 34, color: fg, letterSpacing: 1 }}>
        <span style={{ color: PALETTES[p.cover.palette][0] }}>●</span> {p.spec.kicker ?? "APPLE XƏBƏRLƏRİ"}
      </div>}
      {p.spec.header !== false && p.spec.date && <div style={{ position: "absolute", top: 134, right: 80, fontFamily: FONT, fontSize: 34, color: dark ? "#334" : f < hookLen ? "white" : "#aab", fontWeight: 600, textShadow: dark ? "none" : "0 2px 10px rgba(0,0,0,.6)" }}>{p.spec.date}</div>}
    </>
  );
};

export const totalFrames = (tim: Timing[]) => tim.reduce((a, t) => a + t.frames, 0);

export const NewsVideo: React.FC<Props> = (p) => {
  const total = totalFrames(p.tim);
  let from = 0;
  return (
    <AbsoluteFill style={{ background: "#05060b" }}>
      {p.spec.scenes.map((s, i) => {
        const t = p.tim[i];
        const el = (
          <Sequence key={i} from={from} durationInFrames={t.frames} layout="absolute-fill">
            <SceneWrap s={s} idx={i} t={t} p={p} />
          </Sequence>
        );
        from += t.frames;
        return el;
      })}
      <Header p={p} total={total} hookLen={p.tim[0]?.frames ?? 0} />
    </AbsoluteFill>
  );
};
