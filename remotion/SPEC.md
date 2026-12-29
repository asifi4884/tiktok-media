# Remotion video format (engine "remotion") — the standard format for @asifi4884

A video = one spec JSON with `"engine": "remotion"`, rendered by GitHub Actions via `remotion/render.py`:
ElevenLabs voice (secret ELEVENLABS_KEY) per scene → scene lengths follow the speech → Remotion renders 1080x1920/30 fps →
voice + own music bed + whooshes are mixed → cover PNG. Full approved example: `remotion/example_spec.json`.

## Covers are different every video (automatic)
The hook scene IS the TikTok cover (frame at `cover_time` 1.5 s; Buffer `thumbnailOffset` 1500).
render.py picks one of 5 hook layouts × 6 colour palettes, never the layout of the last 3 videos nor the palette of the
last 2 (stored as `"cover"` in manifest.json). Layouts: 0 spotlight (device + glow, title under it), 1 big type on a
colour gradient, 2 yellow banner with black title, 3 light/white background, 4 giant number (`big`) with the title under it.
Do not set `"cover"` yourself (only to force one: `{"variant": 0-4, "palette": 0-5}`). For layout 4 give the hook a short
`big` ("27.3", "$999", "2x", "4K"); otherwise the screen's big text is used.

## Goal: views
- Hook in the first 1.5 s: `title1` / `title2` <= 14 chars each (big type!), `say` = one curious sentence + "Ən maraqlısı sonda."
- 30-40 s total; 50-70 words before the engage scene; short sentences; numbers written as words in `say`.
- Promised payoff in the last fact scene ("Ən maraqlısı isə: ..." → `surprise` scene works well), then a `versus` cta
  (a question people argue about), then ALWAYS `engage` last with say exactly
  "Faydalıdırsa, izlə, bəyən, yadda saxla və dostunla paylaş!".
- SHOW WHAT YOU SAY: the device on screen is the product being talked about (`phone`, `watch`, `tablet`, `laptop`);
  AirPods/AirTag/services → a graphic scene (`bignum`, `checks`, `surprise`) or the device it runs on with the name big on
  its screen. Prices, %, sales → `bignum`; dates → `timeline`; new vs missing → `checks`.
- KEEP IT MOVING: never two scenes in a row of the same type with the same screen kind; at least 2 graphic scenes per video.
  Rumors are called "şayiə" on screen and in narration.

## Spec
```
{ "engine": "remotion", "date": "7 dekabr 2026", "kicker": "APPLE XƏBƏRLƏRİ" | "iPHONE XƏBƏRLƏRİ" | "BİLİRDİNMİ?",
  "cover_time": 1.5, "voice": {"voice_id": "ZQJv3hwvRAIC7fvWZ1Qr", "model": "eleven_v4"},
  "keywords": ["words", "shown in cyan"], "scenes": [ ... ] }
```
Every scene has `"say"` (one string). Types:
- `hook`: `title1`, `title2`, `device`, `color`, `screen`, optional `big`.
- `device`: `device`, `color`, `screen`, `title` (<= 14 chars), optional `title2` (small line).
- `teardown`: a REAL 3D phone (three.js, `src/Teardown.tsx`). `title`, optional `title2`, `color`, `screen` (only kind `big`), and `mode`:
  `"open"` = the phone opens in layers (display, battery, board, back) with `"part": "BATAREYA"` labelling the battery;
  `"charge"` = close-up of the battery filling to 100% and turning red (place it right after an `open` scene).
- `hook` with `"real3d": true` (phone only, screen kind `big`): the 3D phone spins in from its back.
  When to use 3D: ONLY when the story is about the inside of a phone — battery, charging, heat, repair, parts. At most one `open` and
  one `charge` per video; every other story uses the normal scenes. The label works for the battery only; do not claim the model is
  the exact layout of a real iPhone. If 3D fails to render, render.py builds the same video with normal `device` scenes.
  Example: `example_spec_3d.json`.
- `timeline`: `title`, `points`: 2-4 × `{label (<= 8 chars), sub}`.
- `bignum`: `value` (short: "4", "$999", "30%"), `label`, optional `sub`, optional `blocks` (1-6 filling bars).
- `checks`: `title`, `items`: 2-4 × `{t (<= 18 chars), ok: true|false}`.
- `surprise`: `kicker` ("SÜRPRİZ", "ŞAYİƏ"…), `big` (1-2 short words), `sub`.
- `versus`: `title` ("SƏN HANSINI?"), `a`, `b` (<= 10 chars each).
- `engage`: only `say`.

`device`: phone | tablet | watch | laptop. `color`: silver, black, white, gold, blue, red, orange, purple, pink, green,
titanium, yellow, teal or "#hex".
`screen` (what is on the device display):
- `{"kind": "big", "top": "iOS", "big": "27.3", "sub": "optional"}`
- `{"kind": "chat", "msgs": [{"t": "...", "me": true}, {"t": "..."}]}` (Siri / Messages; <= 4 msgs, <= 26 chars)
- `{"kind": "list", "title": "Settings", "rows": ["General", "Accessibility", ...], "hi": 1}` (menus; real English menu
  names; `hi` = row index to tap, highlighted blue; <= 6 rows, <= 22 chars) — use for "Bilirdinmi?" steps.
- `{"kind": "checks", "items": [{"t": "...", "ok": true}]}` (toggles / feature lists on the screen)
- `{"kind": "wipe"}` (light → dark animation), `{"kind": "rings", "labels": ["Ürək", "Addım"]}` (health/fitness).

## Check before publishing (no key needed)
```
cd remotion && npm ci            # once
python3 render.py ~/work/spec.json ~/work/out --props          # estimates timing, picks the cover
python3 render.py ~/work/spec.json ~/work/out --still ~/work/out/s0.png          # cover frame
python3 render.py ~/work/spec.json ~/work/out --still ~/work/out/s3.png 300      # any frame number (30 fps)
```
Chrome: /usr/bin/google-chrome (or CHROME_PATH). Combine stills into one grid and look at it: no overflowing text,
Azerbaijani letters correct, the right product on screen, scenes visibly different.
