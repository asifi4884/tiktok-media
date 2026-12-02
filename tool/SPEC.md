# Video spec format (render.py)

A video = one JSON spec. Each scene shows a visual and has narration (`say`, list of sentences, Azerbaijani).
Narration is voiced by ElevenLabs (voice Arif) and also drives the on-screen subtitles.
Scene length follows the narration automatically.

Top level:
- `date`: e.g. "3 dekabr 2026"
- `kicker`: pill text, e.g. "iPHONE XƏBƏRLƏRİ" or "APPLE XƏBƏRLƏRİ" or "iPHONE SİRLƏRİ"
- `accent`: main colour name: red, orange, blue, green, purple, teal
- `voice`: {"voice_id": "ZQJv3hwvRAIC7fvWZ1Qr", "model": "eleven_v4", "key_file": "el.key"}
- `cover_time`: 2.6 (seconds into the hook scene used as TikTok cover)
- `scenes`: list, 5-7 scenes, first must be `hook`, last must be `cta`

Every scene may have `accent` (colour) and `source` (short source name shown on screen).
Keep every on-screen text line short (it auto-shrinks, but aim for <= 22 characters for big titles).

Scene types:
- `hook`: `device` ("phone" | "foldable" | "none"), `effect` ("crack" | "glow" | "none"), `wall` ("warm" | "cool" | "green" | "dark"), `title1` (white), `title2` (accent colour). No subtitles shown here (it is the cover).
- `cards`: `heading`, `items`: up to 3 x {"color", "t1" (small grey line), "t2" (bold white line)}
- `bignum`: `label`, `number` (numeric), optional `prefix`/`suffix`, optional `pill`, optional `visual`: "swap"
- `stats`: `heading1`, `heading2` (accent), optional `visual` ("conveyor" | "arrow"), `stats`: 1-2 x {"big", "small", optional "color"}
- `bars`: `title`, optional `subtitle`, `bars`: 2-3 x {"label", "lo", "hi", "value" (text), "color"}, optional `badge`
- `compare`: `label`, `left` {"num", "cap"}, `right` {"num", "cap"}, optional `note` {"t1", "t2"}
- `cta`: `q1`, `q2` (question, accent), optional `options` [["BƏLİ","green"],["XEYR","red"]], `line`, `handle` "@asifi4884"

Narration tips: spell numbers as words in `say` ("doxsan doqquz dollar"), whole video ~35-45 s
(~70-90 words total). Each sentence <= ~80 characters.

Build: `bash build.sh spec.json out final.mp4` -> final.mp4 + final_cover.png
