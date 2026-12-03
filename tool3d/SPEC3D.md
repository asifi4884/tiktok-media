# 3D video format (engine "3d") — the standard format for @asifi4884

A video = one spec JSON with `"engine": "3d"`. Rendered by GitHub Actions (tool3d/build3d.sh): real 3D phone
(Three.js in headless Chrome), word-by-word captions with yellow highlight, 3D transitions, whooshes, music.
Full example: tool3d/example_spec3d.json (copy its structure).

## Goal: views
- HOOK in the first 1.5 s: one short shocking/curious question in `say` (one sentence, max ~8 words) plus a teaser
  ("Ən maraqlısı sonda."). title1/title2 <= 18 chars each; the hook frame at `cover_time` (1.5) is the TikTok cover.
- Total 25-35 s, 55-80 words of narration. Short sentences. Something new on screen every 2-3 s.
- Keep a promised payoff for the last fact scene ("Ən maraqlısı isə: ..."), then the cta.
- cta: a question people will argue about in comments (BƏLİ/XEYR or two options).
- SHOW WHAT YOU SAY: every fact scene should be a `phone3d` scene whose visual matches the narration
  (see focus/fx/screen below). Use cards/stats/bars/bignum/compare only when the phone cannot show it.

## Top level
`engine` "3d", `date` ("3 dekabr 2026"), `kicker` ("iPHONE XƏBƏRLƏRİ" | "APPLE XƏBƏRLƏRİ" | "iPHONE SİRLƏRİ"),
`accent` (purple | blue | red | orange | green | teal — vary between videos), `cover_time` 1.5,
`voice` {"voice_id": "ZQJv3hwvRAIC7fvWZ1Qr", "model": "eleven_v4"} (no key here — the key is a repo secret),
`keywords`: words in the narration to colour yellow in captions (numbers are coloured automatically), `scenes`.

## Scene types (every scene: `type`, `say` [sentences], optional `source` short name shown on screen)
- `hook`: `title1` (white), `title2` (gradient). Phone flies in spinning. No captions.
- `phone3d`: `title` (white), optional `title2` (gradient), plus:
  - `focus`: `right` (phone right, callouts left — use with callouts) | `front` (centred, big) | `corner` (close-up of the
    frame/bezel) | `island` (close-up of the top of the screen) | `back` (camera side) | `spin` (slow spin)
  - `fx`: `edges` (edges glow — curved/edge-to-edge display, frame, design) | `bezel` (frame glow; use with `measure`)
    | `island` (Dynamic Island shrinks, old size dashed)
  - `measure`: label of a measurement marker on the frame (e.g. "~1 mm"), with focus `corner`
  - `udc`: true → crossed camera mark on screen ("no under-display camera", "feature removed")
  - `screen`: {"big": "2027", "small": "PAYIZ"} → big text on the phone's screen (dates, prices "$999", "iOS 27",
    percentages, "5G", storage "1 TB" …) — very good for numbers
  - `callouts`: up to 2-3 × {"t": bold line, "s": small line, "color" (optional), "anchor": edgeL | edgeR | top | island |
    corner | screen | bottom | camera, "y": px top of the box, 700-1100}. Short texts (≤ 16 chars).
- `cards`: `heading`, `items` up to 3 × {color, t1, t2}
- `bignum`: `label`, `number`, optional `prefix`/`suffix`, `pill`, `pill_color`
- `stats`: `heading1`, `heading2`, `stats` 1-2 × {big, small, color}
- `bars`: `title`, `subtitle`, `bars` 2-3 × {label, lo, hi, value, color}, `badge`
- `compare`: `label`, `left` {num, cap}, `right` {num, cap}, `note` {t1, t2}
- `cta`: `q1`, `q2`, optional `options` [["BƏLİ","green"],["XEYR","red"]], `handle` "@asifi4884". No captions.

## Layout (enforced by the engine; keep texts short so it holds)
Header 340-460 px, content 470-1215 px, captions 1250-1450 px. Nothing important below 1460 px or in the right
150 px (TikTok UI). Titles ≤ 2 lines.

## Checking before publishing (no key needed)
`python3 tool3d/render3d.py spec.json out still T1 a.png T2 b.png …` renders frames at global times (speech length is
estimated without the key, so pick a time ~60 % into each scene; `info` prints scene durations).
Needs: pip install --break-system-packages playwright; Google Chrome (/usr/bin/google-chrome) or CHROME_PATH.

## Publishing
Same as SPEC.md "Publishing": put the spec in jobs/<name>.json and push; the workflow renders (~10 min) and
publishes v/<file>.mp4 and previews/<name>.png (the cover).
