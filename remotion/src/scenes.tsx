import React from "react";
import { AbsoluteFill } from "remotion";
import { Big, FONT, grad, Icon, ip, PALETTES, YELLOW } from "./kit";
import { Device, DeviceName, ScreenSpec } from "./devices";
import { Phone3D } from "./Teardown";

export type SceneSpec = {
  type: "hook" | "device" | "teardown" | "timeline" | "bignum" | "checks" | "versus" | "surprise" | "engage";
  say: string;
  title?: string; title1?: string; title2?: string;
  device?: DeviceName; color?: string; screen?: ScreenSpec;
  big?: string; value?: string; label?: string; sub?: string; blocks?: number;
  points?: { label: string; sub?: string }[];
  items?: { t: string; ok?: boolean }[];
  a?: string; b?: string; kicker?: string;
  real3d?: boolean; mode?: "open" | "charge"; part?: string;
};
export type Ctx = { f: number; idx: number; pal: number; variant: number; len?: number };

/* ================= HOOK = the TikTok cover (frame at cover_time). 5 layouts, picked per video. ================= */
export const Hook: React.FC<{ s: SceneSpec; c: Ctx }> = ({ s, c }) => {
  const { f, pal, variant } = c;
  const [c1, c2] = PALETTES[pal];
  const t1 = s.title1 ?? "", t2 = s.title2 ?? "";
  const dev = (props: Partial<React.ComponentProps<typeof Device>>) => {
    const flat = <Device f={f} device={s.device} color={s.color} screen={s.screen} accent={c1} {...props} />;
    if (!s.real3d || (s.device ?? "phone") !== "phone") return flat;
    return <Phone3D f={f} mode="spin" color={s.color} accent={c1} screen={"screen" in props ? props.screen : s.screen} len={c.len} x={props.x} y={props.y} scale={props.scale} fallback={flat} />;
  };
  switch (variant % 5) {
    case 1: // BIG TYPE: huge left-aligned headline on a saturated gradient, device cropped bottom-right
      return (
        <>
          <AbsoluteFill style={{ background: `linear-gradient(160deg,${c1},${c2})`, opacity: 0.92 }} />
          <AbsoluteFill style={{ background: "radial-gradient(circle at 80% 90%, rgba(0,0,0,.55), transparent 60%)" }} />
          <Big f={f} text={t1} top={300} size={150} align="left" color="#0b0b10" />
          <Big f={f} text={t2} top={460} size={150} align="left" color="white" delay={5} />
          {dev({ x: 760, y: 820, scale: 1.05, side: -1 })}
        </>
      );
    case 2: // SPLIT: yellow banner with black text on top, device rising from the bottom
      return (
        <>
          <div style={{ position: "absolute", left: -60, right: -60, top: 270, height: 470, background: YELLOW, rotate: "-4deg",
            translate: `${ip(f, [0, 10], [-1200, 0])}px 0`, boxShadow: "0 30px 80px rgba(0,0,0,.5)" }} />
          <Big f={f} text={t1} top={350} size={120} color="#0b0b10" delay={6} />
          <Big f={f} text={t2} top={500} size={120} color="#0b0b10" delay={10} />
          {dev({ y: 820, scale: 0.95, side: 1 })}
        </>
      );
    case 3: // LIGHT: bright background, black heavy type, colourful device (stands out in a dark feed)
      return (
        <>
          <Big f={f} text={t1} top={300} size={124} color="#0b0b10" />
          <Big f={f} text={t2} top={440} size={124} bg={grad(pal)} delay={5} />
          <div style={{ position: "absolute", top: 590, left: 340, width: ip(f, [8, 22], [0, 400]), height: 14, borderRadius: 7, background: grad(pal) }} />
          {dev({ y: 700, scale: 0.95, side: -1 })}
        </>
      );
    case 4: // NUMBER: one giant number/word (s.big or screen.big) with the headline under it
      return (
        <>
          {dev({ y: 560, scale: 0.8, side: 1, screen: undefined })}
          <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(5,6,11,.2) 30%, rgba(5,6,11,.85) 62%)" }} />
          <Big f={f} text={s.big ?? (s.screen && "big" in s.screen ? s.screen.big : t1)} top={560} size={330} bg={grad(pal, 180)} />
          <Big f={f} text={t1} top={1000} size={96} delay={6} />
          <Big f={f} text={t2} top={1110} size={96} bg={grad(pal)} delay={10} />
        </>
      );
    default: // SPOTLIGHT: device centred with a coloured glow, two-line headline below
      return (
        <>
          <div style={{ position: "absolute", left: 140, top: 420, width: 800, height: 800, borderRadius: "50%", background: c1, filter: "blur(180px)", opacity: ip(f, [0, 20], [0, 0.45]) }} />
          {dev({ y: 300, scale: 0.95, side: 1 })}
          <Big f={f} text={t1} top={1290} size={112} delay={4} />
          <Big f={f} text={t2} top={1410} size={112} bg={grad(pal)} delay={8} />
        </>
      );
  }
};
export const hookIsLight = (variant: number) => variant % 5 === 3;

/* ================= body scenes ================= */
const Headline: React.FC<{ s: SceneSpec; c: Ctx; top?: number }> = ({ s, c, top = 1300 }) => (
  <>
    {s.title && <Big f={c.f} text={s.title} top={top} size={s.title.length > 12 ? 96 : 118} bg={grad((c.pal + c.idx) % 6)} delay={4} />}
    {s.title2 && <Big f={c.f} text={s.title2} top={top + 120} size={60} color="#dde" delay={10} />}
  </>
);

export const Body: React.FC<{ s: SceneSpec; c: Ctx }> = ({ s, c }) => {
  const { f, idx, pal } = c;
  const P = PALETTES[(pal + idx) % 6];
  const side = idx % 2 ? -1 : 1;
  switch (s.type) {
    case "device":
      return (
        <>
          <Device f={f} device={s.device} color={s.color} screen={s.screen} accent={P[0]} side={side} y={s.device === "laptop" ? 520 : 290} />
          <Headline s={s} c={c} />
        </>
      );
    case "teardown":
      return (
        <>
          <Phone3D f={f} mode={s.mode ?? "open"} color={s.color} accent={P[0]} screen={s.screen} len={c.len} label={s.part}
            fallback={<Device f={f} device="phone" color={s.color} screen={s.screen} accent={P[0]} side={side} y={290} />} />
          <Headline s={s} c={c} />
        </>
      );
    case "timeline": {
      const pts = s.points ?? [];
      const n = Math.max(pts.length, 2);
      const L = 160, R = 920;
      const p = ip(f, [8, 60], [0, 1]);
      return (
        <>
          <Big f={f} text={s.title ?? "NƏ VAXT?"} top={460} size={124} />
          <div style={{ position: "absolute", left: L, top: 845, width: R - L, height: 6, background: "#333", borderRadius: 3 }} />
          <div style={{ position: "absolute", left: L, top: 845, width: (R - L) * p, height: 6, background: YELLOW, borderRadius: 3, boxShadow: `0 0 30px ${YELLOW}` }} />
          {pts.map((pt, i) => {
            const x = L + ((R - L) * i) / (n - 1);
            const on = p >= i / (n - 1) - 0.01;
            return (
              <div key={i} style={{ position: "absolute", left: x, top: 820, translate: "-50% 0", textAlign: "center", fontFamily: FONT, width: 300 }}>
                <div style={{ width: 54, height: 54, margin: "0 auto", borderRadius: 30, background: on ? YELLOW : "#333", boxShadow: on ? `0 0 50px ${YELLOW}` : "none", scale: on ? 1 : 0.8 }} />
                <div style={{ marginTop: 30, fontSize: pts.length > 3 ? 46 : 60, fontWeight: 900, color: "white" }}>{pt.label}</div>
                {pt.sub && <div style={{ fontSize: 36, color: "#aab" }}>{pt.sub}</div>}
              </div>
            );
          })}
        </>
      );
    }
    case "bignum": {
      const blocks = s.blocks ?? 0;
      return (
        <>
          <Big f={f} text={s.value ?? ""} top={(s.value ?? "").length > 4 ? 470 : 360} size={(s.value ?? "").length > 4 ? 260 : 480} bg={`linear-gradient(180deg,${P[1]},${P[0]})`} />
          <Big f={f} text={s.label ?? ""} top={900} size={90} delay={6} />
          {s.sub && <Big f={f} text={s.sub} top={1010} size={52} color="#ccd" delay={10} />}
          {blocks > 0 && (
            <div style={{ position: "absolute", top: 1100, left: 140, right: 140, display: "flex", gap: 24 }}>
              {Array.from({ length: blocks }).map((_, i) => (
                <div key={i} style={{ flex: 1, height: 190, borderRadius: 30, background: "rgba(255,255,255,.08)", overflow: "hidden", position: "relative" }}>
                  <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: `${ip(f, [16 + i * 9, 32 + i * 9], [0, 100])}%`, background: `linear-gradient(0deg,${P[0]},${P[1]})` }} />
                </div>
              ))}
            </div>
          )}
        </>
      );
    }
    case "checks":
      return (
        <>
          <Big f={f} text={s.title ?? ""} top={420} size={110} />
          <div style={{ position: "absolute", top: 640, left: 110, right: 110 }}>
            {(s.items ?? []).map((it, i) => {
              const d = 8 + i * 9;
              return (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 30, marginBottom: 34, padding: "26px 32px", borderRadius: 34, background: "rgba(255,255,255,.07)",
                  fontFamily: FONT, fontSize: 52, fontWeight: 800, color: "white", opacity: ip(f, [d, d + 6], [0, 1]), translate: `${ip(f, [d, d + 10], [side * 500, 0])}px 0` }}>
                  <div style={{ width: 84, height: 84, borderRadius: 44, flexShrink: 0, background: it.ok === false ? "#ff453a" : "#30d158", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <Icon name={it.ok === false ? "no" : "ok"} size={54} />
                  </div>
                  {it.t}
                </div>
              );
            })}
          </div>
        </>
      );
    case "versus": {
      const card = (t: string, g: string, sd: number, d: number) => (
        <div style={{ position: "absolute", top: 640, left: sd < 0 ? 90 : 570, width: 420, height: 520, borderRadius: 50, background: g, fontFamily: FONT, padding: 20, boxSizing: "border-box",
          display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", fontSize: t.length > 8 ? 60 : 76, fontWeight: 900, color: "white",
          rotate: `${sd * ip(f, [d, d + 14], [25, 6])}deg`, translate: `${sd * ip(f, [d, d + 14], [600, 0])}px 0`, boxShadow: "0 40px 90px rgba(0,0,0,.6)" }}>{t}</div>
      );
      return (
        <>
          <Big f={f} text={s.title ?? "SƏN HANSINI?"} top={400} size={110} />
          {card(s.a ?? "", `linear-gradient(160deg,${P[0]},#5e5ce6)`, -1, 6)}
          {card(s.b ?? "", `linear-gradient(160deg,#0a84ff,${P[1]})`, 1, 14)}
          <Big f={f} text="VS" top={830} size={130} bg={`linear-gradient(90deg,${YELLOW},#ff9f0a)`} delay={26} />
          <div style={{ position: "absolute", top: 1240, left: 0, right: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 14, fontFamily: FONT, fontSize: 48, fontWeight: 700, color: "#ccd", opacity: ip(f, [40, 50], [0, 1]) }}>
            Şərhdə yaz <Icon name="down" size={48} color="#ccd" />
          </div>
        </>
      );
    }
    case "surprise": {
      const shake = f > 18 && f < 28 ? Math.sin(f * 3) * 12 : 0;
      return (
        <div style={{ position: "absolute", inset: 0, translate: `${shake}px 0` }}>
          <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 40%, ${P[1]}${Math.round(ip(f, [16, 24, 60], [0, 150, 50])).toString(16).padStart(2, "0")}, transparent 60%)` }} />
          <Big f={f} text={s.kicker ?? "SÜRPRİZ"} top={420} size={110} bg={`linear-gradient(90deg,${YELLOW},#ff9f0a)`} />
          <Big f={f} text={s.big ?? ""} top={(s.big ?? "").length > 5 ? 680 : 600} size={(s.big ?? "").length > 5 ? 220 : 400} bg={`linear-gradient(180deg,#ffffff,${P[1]})`} delay={16} />
          {s.sub && <Big f={f} text={s.sub} top={1100} size={58} delay={34} />}
        </div>
      );
    }
    case "engage": {
      const items = [
        { icon: "plus", label: "İzlə", c: "#ff2d55", t: 0.2 },
        { icon: "heart", label: "Bəyən", c: "#ff2d55", t: 0.36 },
        { icon: "save", label: "Saxla", c: YELLOW, t: 0.55 },
        { icon: "share", label: "Paylaş", c: "#30d158", t: 0.8 },
      ];
      return (
        <>
          <Big f={f} text="FAYDALIDIRSA" top={380} size={104} />
          <div style={{ position: "absolute", top: 620, left: 0, right: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 34 }}>
            {items.map((it) => {
              const tf = Math.round(it.t * (c.len ?? 150));
              const on = f >= tf;
              const sc = on ? 1 + Math.max(0, 0.35 - (f - tf) * 0.035) : 1;
              return (
                <div key={it.label} style={{ display: "flex", alignItems: "center", gap: 36, width: 620, fontFamily: FONT, opacity: ip(f, [4, 14], [0, 1]) }}>
                  <div style={{ width: 150, height: 150, borderRadius: 80, display: "flex", alignItems: "center", justifyContent: "center", scale: sc, position: "relative",
                    background: on ? it.c : "rgba(255,255,255,.1)", boxShadow: on ? `0 0 60px ${it.c}` : "none" }}>
                    <Icon name={it.icon} size={76} color={on && it.c === YELLOW ? "#111" : "white"} />
                    {on && f - tf < 14 ? <div style={{ position: "absolute", inset: -(f - tf) * 6, borderRadius: "50%", border: `4px solid ${it.c}`, opacity: 1 - (f - tf) / 14 }} /> : null}
                  </div>
                  <div style={{ fontSize: 72, fontWeight: 900, color: on ? "white" : "#667" }}>{it.label}</div>
                </div>
              );
            })}
          </div>
        </>
      );
    }
    default:
      return null;
  }
};
