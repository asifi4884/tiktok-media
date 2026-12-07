import React from "react";
import { AbsoluteFill, Easing, Img, Sequence, staticFile, useCurrentFrame } from "remotion";
import { FONT, ip, pop } from "./kit";
import { Caption, Timing } from "./Video";

/* EventPulse daily video built from the site's event data: cover with a live counter, one scene per event
   (category colour, date tile, venue/time), an optional "Bilirdinizmi?" site feature, and an eventpulse.az call to action. */
type Ev = { title: string; cat: string; icon: string; catLabel: string; day: string; mon: string; wday: string; time?: string; venue: string; city: string; big?: boolean; range?: string };
type EScene =
  | { type: "cover"; say: string; kicker: string; title: string; sub: string; count: number; icons: string[] }
  | { type: "event"; say: string; ev: Ev; head?: string }
  | { type: "feature"; say: string; icon: string; title: string; text: string }
  | { type: "cta"; say: string; line: string };
export type EventsProps = { spec: { scenes: EScene[]; keywords?: string[] }; tim: Timing[] };

const BRAND = ["#5b2be0", "#00c2ad", "#1a0f4d"];
const CAT: Record<string, string> = { music: "#ff2d92", sport: "#30d158", culture: "#bf5af2", business: "#0a84ff", expo: "#ff9f0a", tech: "#3ec6ff", festival: "#ffc400", family: "#ff6b6b" };

const Bg: React.FC<{ c: string }> = ({ c }) => {
  const f = useCurrentFrame();
  const blob = (x: number, y: number, s: number, col: string, sp: number, o: number) => (
    <div style={{ position: "absolute", left: x + Math.sin(f / sp) * 110 - s * 0.4, top: y + Math.cos(f / (sp * 1.3)) * 130 - s * 0.4, width: s * 1.8, height: s * 1.8,
      background: `radial-gradient(circle, ${col} 0%, transparent 62%)`, opacity: o }} />
  );
  return (
    <AbsoluteFill style={{ background: `linear-gradient(165deg, ${BRAND[2]}, #0b0820 70%)`, overflow: "hidden" }}>
      {blob(-250, 150, 900, c, 40, 0.55)}
      {blob(450, 1150, 1000, BRAND[0], 55, 0.6)}
      {blob(350, 500, 600, BRAND[1], 70, 0.35)}
      <AbsoluteFill style={{ backgroundImage: "radial-gradient(rgba(255,255,255,.07) 2px, transparent 2px)", backgroundSize: "44px 44px", translate: `0 ${(-f * 0.6) % 44}px` }} />
    </AbsoluteFill>
  );
};

const T: React.FC<{ f: number; d?: number; children: React.ReactNode; style?: React.CSSProperties; from?: "left" | "right" | "up" | "zoom" }> = ({ f, d = 0, children, style, from = "up" }) => {
  const t = ip(f - d, [0, 12], [1, 0]);
  const move = from === "left" ? `${-t * 700}px 0` : from === "right" ? `${t * 700}px 0` : from === "up" ? `0 ${t * 120}px` : "0 0";
  return <div style={{ ...style, opacity: 1 - t, translate: move, scale: from === "zoom" ? 1 + t * 0.6 : 1, filter: `blur(${t * 10}px)` }}>{children}</div>;
};

const Cover: React.FC<{ s: Extract<EScene, { type: "cover" }> }> = ({ s }) => {
  const f = useCurrentFrame();
  const n = Math.round(ip(f, [8, 40], [0, s.count], Easing.out(Easing.cubic)));
  return (
    <>
      {s.icons.map((ic, i) => (
        <div key={i} style={{ position: "absolute", left: 90 + i * 240, top: 1200 + (i % 2) * 110 + Math.sin(f / 12 + i) * 24, fontSize: 130,
          scale: pop(f - 14 - i * 4), rotate: `${Math.sin(f / 20 + i) * 12}deg`, filter: "drop-shadow(0 20px 30px rgba(0,0,0,.5))" }}>{ic}</div>
      ))}
      <T f={f} style={{ position: "absolute", top: 300, left: 80 }} from="left">
        <span style={{ fontFamily: FONT, fontWeight: 800, fontSize: 40, color: "#0b0820", background: BRAND[1], padding: "12px 28px", borderRadius: 40, letterSpacing: 2 }}>{s.kicker}</span>
      </T>
      <T f={f} d={4} style={{ position: "absolute", top: 400, left: 80, right: 80, fontFamily: FONT, fontWeight: 900, fontSize: s.title.length > 22 ? 104 : 128, lineHeight: 1.0, color: "white", letterSpacing: -4 }} from="left">
        {s.title}
      </T>
      <div style={{ position: "absolute", top: 760, left: 80, display: "flex", alignItems: "baseline", gap: 24, fontFamily: FONT, opacity: ip(f, [6, 14], [0, 1]) }}>
        <span style={{ fontSize: 230, fontWeight: 900, lineHeight: 1, letterSpacing: -8, background: `linear-gradient(90deg, ${BRAND[1]}, #a98bff)`, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>{n}</span>
        <span style={{ fontSize: 70, fontWeight: 800, color: "white" }}>tədbir</span>
      </div>
      <T f={f} d={14} style={{ position: "absolute", top: 1030, left: 80, right: 80, fontFamily: FONT, fontSize: 50, fontWeight: 600, color: "#d9d3ff" }}>{s.sub}</T>
    </>
  );
};

const EventScene: React.FC<{ s: Extract<EScene, { type: "event" }>; idx: number; next?: Ev }> = ({ s, idx, next }) => {
  const f = useCurrentFrame();
  const c = CAT[s.ev.cat] ?? BRAND[1];
  const v = idx % 3;
  const dir = v === 0 ? "left" : v === 1 ? "right" : "zoom";
  const len = s.ev.title.length;
  return (
    <>
      {s.head && (
        <T f={f} style={{ position: "absolute", top: 250, left: 80, right: 80, fontFamily: FONT, fontWeight: 800, fontSize: 52, color: "#d9d3ff" }} from="left">{s.head}</T>
      )}
      <div style={{ position: "absolute", top: 400, left: 60, right: 60, display: "flex", flexDirection: "column", gap: 34 }}>
      <div style={{ borderRadius: 60, padding: 56, boxSizing: "border-box",
        background: "rgba(255,255,255,.08)", border: "2px solid rgba(255,255,255,.14)", boxShadow: `0 40px 120px rgba(0,0,0,.45), inset 0 0 120px ${c}22`,
        translate: dir === "left" ? `${ip(f, [0, 12], [-1100, 0])}px 0` : dir === "right" ? `${ip(f, [0, 12], [1100, 0])}px 0` : undefined,
        scale: dir === "zoom" ? ip(f, [0, 12], [0.6, 1]) : 1, opacity: ip(f, [0, 6], [0, 1]), rotate: `${ip(f, [0, 12], [v === 2 ? -6 : 0, 0])}deg` }}>
        <div style={{ display: "flex", alignItems: "center", gap: 34 }}>
          <div style={{ width: 250, height: 270, borderRadius: 46, background: c, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
            fontFamily: FONT, color: "#0b0820", scale: pop(f - 6), boxShadow: `0 20px 60px ${c}88` }}>
            <div style={{ fontSize: 140, fontWeight: 900, lineHeight: 0.95 }}>{s.ev.day}</div>
            <div style={{ fontSize: 46, fontWeight: 800, textTransform: "uppercase" }}>{s.ev.mon}</div>
          </div>
          <div style={{ fontFamily: FONT, color: "white" }}>
            <div style={{ fontSize: 52, fontWeight: 800, opacity: ip(f, [10, 18], [0, 1]) }}>{s.ev.wday}</div>
            {s.ev.time && <div style={{ fontSize: 96, fontWeight: 900, color: c, opacity: ip(f, [14, 22], [0, 1]) }}>{s.ev.time}</div>}
            {s.ev.range && <div style={{ fontSize: 46, fontWeight: 700, color: "#d9d3ff", opacity: ip(f, [14, 22], [0, 1]) }}>{s.ev.range}</div>}
          </div>
        </div>
        <div style={{ display: "flex", gap: 16, marginTop: 40, flexWrap: "wrap", opacity: ip(f, [12, 20], [0, 1]) }}>
          <span style={{ fontFamily: FONT, fontSize: 36, fontWeight: 800, color: "white", background: `${c}55`, border: `2px solid ${c}`, padding: "10px 24px", borderRadius: 30 }}>{s.ev.icon} {s.ev.catLabel}</span>
          {s.ev.big && <span style={{ fontFamily: FONT, fontSize: 36, fontWeight: 800, color: "#0b0820", background: "#ffd60a", padding: "10px 24px", borderRadius: 30 }}>🔥 Böyük tədbir</span>}
        </div>
        <div style={{ marginTop: 34, fontFamily: FONT, fontWeight: 900, color: "white", lineHeight: 1.06, letterSpacing: -2,
          fontSize: len > 70 ? 66 : len > 45 ? 80 : 98, opacity: ip(f, [8, 16], [0, 1]), translate: `0 ${ip(f, [8, 18], [40, 0])}px` }}>{s.ev.title}</div>
        <div style={{ marginTop: 34, display: "flex", alignItems: "center", gap: 18, fontFamily: FONT, fontSize: 46, fontWeight: 600, color: "#e6e1ff", opacity: ip(f, [18, 26], [0, 1]) }}>
          <span style={{ fontSize: 46 }}>📍</span>
          <span>{s.ev.venue}{s.ev.city ? ` · ${s.ev.city}` : ""}</span>
        </div>
      </div>
      {next && (
        <div style={{ display: "flex", alignItems: "center", gap: 20, padding: "22px 30px", borderRadius: 34,
          background: "rgba(0,0,0,.28)", border: "2px dashed rgba(255,255,255,.22)", fontFamily: FONT, color: "white", opacity: ip(f, [24, 34], [0, 1]), translate: `0 ${ip(f, [24, 36], [60, 0])}px` }}>
          <span style={{ fontSize: 34, fontWeight: 800, color: "#ffd60a", whiteSpace: "nowrap" }}>Növbəti →</span>
          <span style={{ fontSize: 34, fontWeight: 700, opacity: 0.9, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{next.icon} {next.wday} · {next.title}</span>
        </div>
      )}
      </div>
      <div style={{ position: "absolute", top: 420, right: 80, fontSize: 150, rotate: `${Math.sin(f / 14) * 10}deg`, scale: pop(f - 10), filter: "drop-shadow(0 20px 30px rgba(0,0,0,.5))" }}>{s.ev.icon}</div>
    </>
  );
};

const Feature: React.FC<{ s: Extract<EScene, { type: "feature" }> }> = ({ s }) => {
  const f = useCurrentFrame();
  return (
    <>
      <T f={f} style={{ position: "absolute", top: 330, left: 0, right: 0, textAlign: "center" }} from="zoom">
        <span style={{ fontFamily: FONT, fontWeight: 800, fontSize: 44, color: "#0b0820", background: "#ffd60a", padding: "14px 34px", borderRadius: 40 }}>⚡ Bilirdinizmi?</span>
      </T>
      <div style={{ position: "absolute", top: 470, left: 0, right: 0, textAlign: "center", fontSize: 220, scale: pop(f - 4), rotate: `${Math.sin(f / 12) * 8}deg` }}>{s.icon}</div>
      <T f={f} d={8} style={{ position: "absolute", top: 760, left: 80, right: 80, textAlign: "center", fontFamily: FONT, fontWeight: 900, fontSize: 92, color: "white", lineHeight: 1.05 }}>{s.title}</T>
      <T f={f} d={16} style={{ position: "absolute", top: 1010, left: 100, right: 100, textAlign: "center", fontFamily: FONT, fontWeight: 600, fontSize: 46, color: "#d9d3ff", lineHeight: 1.3 }}>{s.text}</T>
    </>
  );
};

const Cta: React.FC<{ s: Extract<EScene, { type: "cta" }>; len: number }> = ({ s, len }) => {
  const f = useCurrentFrame();
  const url = "eventpulse.az";
  const typed = url.slice(0, Math.round(ip(f, [10, 34], [0, url.length], Easing.linear)));
  return (
    <>
      <div style={{ position: "absolute", top: 380, left: "50%", translate: "-50% 0", width: 300, height: 300, scale: pop(f), rotate: `${ip(f, [0, 20], [-20, 0])}deg` }}>
        <Img src={staticFile("ep-logo.svg")} style={{ width: "100%", height: "100%", filter: "drop-shadow(0 30px 60px rgba(91,43,224,.7))" }} />
      </div>
      <T f={f} d={4} style={{ position: "absolute", top: 740, left: 60, right: 60, textAlign: "center", fontFamily: FONT, fontWeight: 900, fontSize: 84, color: "white", lineHeight: 1.05 }}>{s.line}</T>
      <div style={{ position: "absolute", top: 960, left: 40, right: 40, textAlign: "center", fontFamily: FONT, fontWeight: 900, fontSize: 140, letterSpacing: -4,
        background: `linear-gradient(90deg, ${BRAND[1]}, #a98bff, ${BRAND[1]})`, backgroundSize: "200% 100%", backgroundPosition: `${(f * 2) % 200}% 0`,
        WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
        {typed}<span style={{ WebkitTextFillColor: "white", opacity: f % 20 < 10 ? 1 : 0 }}>|</span>
      </div>
      <div style={{ position: "absolute", top: 1190, left: 0, right: 0, display: "flex", justifyContent: "center", gap: 18, flexWrap: "wrap", padding: "0 80px" }}>
        {["📅 Bütün tədbirlər", "🗺️ Xəritə", "🎛️ Filtrlər", "🌍 Bütün regionlar"].map((t, i) => (
          <span key={t} style={{ fontFamily: FONT, fontSize: 38, fontWeight: 700, color: "white", background: "rgba(255,255,255,.12)", border: "2px solid rgba(255,255,255,.2)",
            padding: "12px 26px", borderRadius: 30, scale: pop(f - 30 - i * 5) }}>{t}</span>
        ))}
      </div>
      <div style={{ position: "absolute", top: 1440, left: 0, right: 0, textAlign: "center", fontFamily: FONT, fontSize: 50, fontWeight: 800, color: "#ffd60a",
        opacity: ip(f, [len * 0.5, len * 0.5 + 10], [0, 1]) }}>Link profildə · İzləyin @eventpulse_az</div>
    </>
  );
};

export const EventsVideo: React.FC<EventsProps> = ({ spec, tim }) => {
  const f = useCurrentFrame();
  let from = 0;
  const starts = tim.map((t) => { const s = from; from += t.frames; return s; });
  const total = from;
  let evIdx = -1;
  return (
    <AbsoluteFill style={{ background: "#0b0820" }}>
      {spec.scenes.map((s, i) => {
        const t = tim[i];
        if (s.type === "event") evIdx++;
        const c = s.type === "event" ? CAT[s.ev.cat] ?? BRAND[1] : s.type === "feature" ? "#ffc400" : BRAND[0];
        const k = evIdx;
        return (
          <Sequence key={i} from={starts[i]} durationInFrames={t.frames} layout="absolute-fill">
            <Bg c={c} />
            {s.type === "cover" && <Cover s={s} />}
            {s.type === "event" && <EventScene s={s} idx={k} next={(spec.scenes[i + 1] as { ev?: Ev })?.ev} />}
            {s.type === "feature" && <Feature s={s} />}
            {s.type === "cta" && <Cta s={s} len={t.frames} />}
            {s.type !== "cta" && <Caption text={s.say} t={t} keywords={spec.keywords ?? []} dark={false} hideUntil={s.type === "cover" ? 40 : 0} />}
          </Sequence>
        );
      })}
      {/* persistent brand bar: logo + site address on every frame */}
      <div style={{ position: "absolute", top: 0, left: 0, height: 10, width: `${(f / total) * 100}%`, background: `linear-gradient(90deg, ${BRAND[0]}, ${BRAND[1]})` }} />
      <div style={{ position: "absolute", top: 120, left: 80, right: 80, display: "flex", alignItems: "center", justifyContent: "space-between", fontFamily: FONT }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 40, fontWeight: 800, color: "white" }}>
          <Img src={staticFile("ep-logo.svg")} style={{ width: 64, height: 64 }} /> EventPulse
        </div>
        <div style={{ fontSize: 36, fontWeight: 800, color: "white", background: "rgba(255,255,255,.12)", padding: "10px 24px", borderRadius: 30 }}>eventpulse.az</div>
      </div>
    </AbsoluteFill>
  );
};
