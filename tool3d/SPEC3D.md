# 3D video format (engine "3d") — the standard format for @asifi4884

A video = one spec JSON with `"engine": "3d"`. Rendered by GitHub Actions (tool3d/build3d.sh): real 3D phone
(Three.js in headless Chrome), word-by-word captions with yellow highlight, 3D transitions, whooshes, music.
Full examples: tool3d/example_spec3d.json (iPhone story) and tool3d/example_devices3d.json (every device and graphic
scene; its numbers are layout demo values, not facts).

## Goal: views
- HOOK in the first 1.5 s: one short shocking/curious question in `say` (one sentence, max ~8 words) plus a teaser
  ("Ən maraqlısı sonda."). title1/title2 <= 18 chars each; the hook frame at `cover_time` (1.5) is the TikTok cover.
- Total 30-40 s including the engage ending (50-70 words before it). Short sentences. Something new on screen every 2-3 s.
- Keep a promised payoff for the last fact scene ("Ən maraqlısı isə: ..."), then the cta.
- cta: a question people will argue about in comments (BƏLİ/XEYR or two options).
- ALWAYS end with the `engage` scene (after the cta), exactly as in the examples: follow / like / save / share
  buttons are tapped as the narration says them. Its `say` must contain the words izlə, bəyən, yadda saxla, paylaş
  in that order (standard: "Faydalıdırsa, izlə, bəyən, yadda saxla və dostunla paylaş!").
- With the engage scene the video is 30-40 s: keep the news part to 50-70 words.
- SHOW WHAT YOU SAY — THE OBJECT ON SCREEN IS THE THING BEING TALKED ABOUT (owner's rule):
  - talking about a watch → `"device": "watch"`; AirPods → `airpods`; Mac → `laptop`; iPad → `tablet`; AirTag → `tag`;
    old vs new / two models / two colours → `duo`; iPhone → `phone`. Never show an iPhone while the narration is about
    another product. Use `"color"` to show the product colour (e.g. "red", "orange", "blue", "#c0c0c8").
  - Topics that are not a device still get a matching picture: an iOS / app / service update → the device it runs on
    with the version or name big on its screen ("iOS 27.3", "Siri"); money, sales, market share → `bignum`/`bars`/
    `compare`; dates and plans → `timeline`; features gained or lost → `checks`. Ask for every sentence: "what would
    the viewer expect to SEE here?" and show that, as realistically as the engine allows.
  - Prices, percentages, dates, sales figures → a graphic scene (`bignum`, `bars`, `compare`, `stats`) or the number big
    on the device screen. Release history / "when" → `timeline`. What is new vs missing, pros/cons → `checks`.
- KEEP IT MOVING (owner's rule: "not one iPhone with changing words"):
  - every scene must look different from the one before: change the device, OR the focus (front/right/spin/back/corner/
    island), OR switch to a graphic scene. Never two scenes in a row with the same device + focus.
  - every news video has at least 2 different visual kinds: e.g. device scenes + at least one graphic scene
    (`bignum`/`bars`/`compare`/`timeline`/`checks`). If the story is about several products, show each one.
  - at most 2 `phone3d` scenes in a row; then a graphic scene or a different device.

## Top level
`engine` "3d", `date` ("3 dekabr 2026"), `kicker` ("iPHONE XƏBƏRLƏRİ" | "APPLE XƏBƏRLƏRİ" | "iPHONE SİRLƏRİ"),
`accent` (purple | blue | red | orange | green | teal — vary between videos), `cover_time` 1.5,
`voice` {"voice_id": "ZQJv3hwvRAIC7fvWZ1Qr", "model": "eleven_v4"} (no key here — the key is a repo secret),
`keywords`: words in the narration to colour yellow in captions (numbers are coloured automatically), `scenes`.

## Scene types (every scene: `type`, `say` [sentences], optional `source` short name shown on screen)
- `hook`: `title1` (white), `title2` (gradient), optional `device` + `color` (the product of the story). The device flies
  in spinning. No captions.
- `phone3d` (any 3D device, not only the phone): `title` (white), optional `title2` (gradient), plus:
  - `device`: `phone` (default) | `watch` | `airpods` | `laptop` | `tablet` | `tag` | `duo` (two phones side by side).
    All are the renderer's own logo-free models. Changing device between scenes = old one flies out, new one flies in.
  - `color`: body colour of the device (for `duo` a list of two, e.g. ["gray","orange"]).
  - `screens` (duo only): [{"big","small"}, {"big","small"}] — one text per phone (e.g. "17" / "18", "$799" / "$999").
  - airpods / tag have no screen: `screen.big/small` is shown as a big glass price tag on the left instead.
  - extra callout anchors: watch `crown`, `band`; airpods `case`, `bud`; laptop `keyboard`; duo `left`, `right`.
  - `corner`/`island`/`screen` focus only for phone/tablet (others fall back to front/right).
  - `focus`: `screen` (large readable screen, for `screen.ui` how-to steps) | `right` (phone right, callouts left — use with callouts) | `front` (centred, big) | `corner` (close-up of the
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
- `timeline`: `title`, optional `title2`, `items` 2-4 × {"date", "t", "color"?} — a line grows, dates pop in one by one.
- `checks`: `title`, optional `title2`, `items` 2-4 × {"t", "s"?, "ok": true|false} — ✓ green / ✕ red rows stamp in.
- `cta`: optional `device`/`color` (small spinning product), `q1`, `q2`, optional `options` [["BƏLİ","green"],["XEYR","red"]], `handle` "@asifi4884". No captions.
- `engage`: `title` "Faydalı idi?", `title2` "Dəstək ol!", `handle` "@asifi4884", `say` as above. Always last.

## "Bilirdinmi?" how-to videos (kicker "BİLİRDİNMİ?") — example: tool3d/example_tip3d.json
Goal: the viewer can do it themselves while watching. Hook = the surprising result ("iPhone-un arxası gizli düymədir!").
Then ONE scene per tap/step: `phone3d` with `focus` "screen", `title` "1-ci addım" / "2-ci addım" … (no title2), and
`screen.ui` = {"path": "‹ <previous screen>", "header": <screen name>, "items": [{"t": ...}, {"t": ..., "value": "Off"},
{"t": ..., "toggle": true}], "hl": <index of the row to tap>, optional "note": "Hazırdır!" on the last step}.
Use the REAL menu names exactly as on an English-language iPhone (Settings, Accessibility, …) and the real order of
the path; show 3-5 rows around the target row (rows must exist on that screen). The row is tapped about 1 s into the
scene (a toggle row switches on). Narration names each step in Azerbaijani + the English menu name. Verify the path on
support.apple.com for the current iOS version. Then cta ("Bunu bilirdin?" BİLİRDİM / YOX) and the engage scene.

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
