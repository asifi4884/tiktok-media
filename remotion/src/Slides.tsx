import React from "react";
import { AbsoluteFill, Easing, Img, Sequence, staticFile, useCurrentFrame } from "remotion";
import { ip } from "./kit";
import { Timing } from "./Video";

/* EventPulse daily video: the day's 9:16 slides (already designed by build_social.py) animated with
   Ken Burns motion, varied transitions, a light sweep and a story-style progress bar; voice is mixed in afterwards. */
export type SlidesProps = { images: string[]; tim: Timing[]; accent?: string };

const Slide: React.FC<{ src: string; idx: number; len: number; accent: string }> = ({ src, idx, len, accent }) => {
  const f = useCurrentFrame();
  const kind = idx === 0 ? 0 : 1 + ((idx - 1) % 3);
  const t = ip(f, [0, 10], [1, 0]);
  const zoom = 1 + ip(f, [0, len + 12], [0, 0.07], Easing.linear);
  const pan = (idx % 2 ? -1 : 1) * ip(f, [0, len + 12], [0, 24], Easing.linear);
  const enter: React.CSSProperties =
    kind === 0 ? { scale: 1 + t * 0.25, filter: `blur(${t * 20}px)` }
    : kind === 1 ? { translate: `${t * 1080}px 0`, rotate: `${t * 6}deg` }
    : kind === 2 ? { translate: `0 ${t * 1920}px` }
    : { transform: `perspective(2200px) rotateY(${t * -70}deg)`, transformOrigin: "left center" };
  const glare = ip(f, [6, 30], [-40, 140]);
  return (
    <AbsoluteFill style={{ ...enter, boxShadow: t > 0.01 ? "0 0 80px rgba(0,0,0,.6)" : undefined }}>
      <AbsoluteFill style={{ overflow: "hidden", borderRadius: t > 0.01 ? 40 : 0 }}>
        <Img src={staticFile(src)} style={{ width: "100%", height: "100%", objectFit: "cover", scale: zoom, translate: `${pan}px 0` }} />
        <AbsoluteFill style={{ background: `linear-gradient(110deg, transparent ${glare - 20}%, rgba(255,255,255,.18) ${glare}%, transparent ${glare + 15}%)` }} />
      </AbsoluteFill>
      {idx > 0 && <AbsoluteFill style={{ background: accent, opacity: ip(f, [0, 6], [0.25, 0]) }} />}
    </AbsoluteFill>
  );
};

export const SlidesVideo: React.FC<SlidesProps> = ({ images, tim, accent = "#7c5cff" }) => {
  const f = useCurrentFrame();
  let from = 0;
  const starts = tim.map((t) => { const s = from; from += t.frames; return s; });
  return (
    <AbsoluteFill style={{ background: "#0b0b14" }}>
      {images.map((src, i) => (
        <Sequence key={i} from={starts[i]} durationInFrames={tim[i].frames + (i < images.length - 1 ? 12 : 0)} layout="absolute-fill">
          <Slide src={src} idx={i} len={tim[i].frames} accent={accent} />
        </Sequence>
      ))}
      <div style={{ position: "absolute", top: 14, left: 24, right: 24, display: "flex", gap: 8 }}>
        {images.map((_, i) => (
          <div key={i} style={{ flex: 1, height: 7, borderRadius: 4, background: "rgba(255,255,255,.3)", overflow: "hidden" }}>
            <div style={{ height: "100%", background: "white", width: `${ip(f, [starts[i], starts[i] + tim[i].frames], [0, 100], Easing.linear)}%` }} />
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};
