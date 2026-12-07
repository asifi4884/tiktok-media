"""Make render jobs for EventPulse daily videos (voice-over + animated slides) from the day's post.json.

usage: python3 eventpulse/video_job.py --ep-root ~/eventpulse [--date YYYY-MM-DD] [--slot morning|evening|both]
Writes jobs/<YYYYMMDD>-ep-<slot>.json in this repo (tiktok-media). Pushing them makes the "Render video" workflow
render v/<YYYYMMDD>-ep-<slot>.mp4 (engine "slides": the 9:16 tt-NN.jpg slides from eventpulse.az, animated by
remotion/src/Slides.tsx, ElevenLabs voice reading a short script per slide, own music) on GitHub Pages:
https://asifi4884.github.io/tiktok-media/v/<YYYYMMDD>-ep-<slot>.mp4
The narration is rebuilt from the same plan() that built the slides, so slide i and its sentence always match.
"""
import argparse, json, re, sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent
VOICE = {"voice_id": "ZQJv3hwvRAIC7fvWZ1Qr", "model": "eleven_v4"}
ACCENT = {"morning": "#ff9f0a", "evening": "#7c5cff"}

ONES = ["", "bir", "iki", "üç", "dörd", "beş", "altı", "yeddi", "səkkiz", "doqquz"]
TENS = ["", "on", "iyirmi", "otuz", "qırx", "əlli", "altmış", "yetmiş", "səksən", "doxsan"]


def words(n):
    n = int(n)
    if n == 0: return "sıfır"
    out = []
    if n >= 1000:
        k = n // 1000; out.append(("" if k == 1 else words(k) + " ") + "min"); n %= 1000
    if n >= 100:
        h = n // 100; out.append(("" if h == 1 else ONES[h] + " ") + "yüz"); n %= 100
    if n >= 10: out.append(TENS[n // 10]); n %= 10
    if n: out.append(ONES[n])
    return " ".join(out)


MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avqust", "sentyabr", "oktyabr", "noyabr", "dekabr"]
ROMAN = {"I": 1, "II": 2, "III": 3, "IV": 4, "V": 5, "VI": 6, "VII": 7, "VIII": 8, "IX": 9, "X": 10}


def ordinal(w):
    v = [c for c in w if c in "aıoueəiöü"][-1]
    suf = {"a": "ıncı", "ı": "ıncı", "o": "uncu", "u": "uncu", "ö": "üncü", "ü": "üncü"}.get(v, "inci")
    return w + (suf[1:] if w[-1] in "aıoueəiöü" else suf)


def speak(s):
    """Text as it should be read aloud: times, date ranges, ordinals and numbers in words, symbols out."""
    M = "|".join(MONTHS)
    s = re.sub(r"\b(\d{1,2}):(\d{2})\b", lambda m: "saat " + words(m.group(1)) + ("" if m.group(2) == "00" else " " + words(m.group(2))), s)
    s = re.sub(rf"(\d+) ({M}) [–—-] (\d+) ({M})",
               lambda m: f"{words(m.group(1))} {m.group(2)}{'dən' if m.group(2) == 'aprel' else 'dan'} {words(m.group(3))} {m.group(4)}{'ə' if m.group(4) == 'aprel' else 'a'} qədər", s)
    s = re.sub(r"\b(I{1,3}|IV|VI{0,3}|IX|X)\b(?= [A-ZÇƏĞİÖŞÜ])", lambda m: ordinal(words(ROMAN[m.group(1)])), s)
    s = re.sub(r"(\d{1,3}(?:[ ,.]\d{3})+|\d+)(?:-(n?c[iıuü]))?(?:-([a-zəöüığşç]+))?",
               lambda m: (ordinal(words(re.sub(r"\D", "", m.group(1)))) if m.group(2) else words(re.sub(r"\D", "", m.group(1)))) + (m.group(3) or ""), s)
    s = re.sub(r"\s*·\s*", ", ", s).replace(" – ", ", ").replace(" — ", ", ")
    s = re.sub(r"[«»\"“”()]", "", s)
    return re.sub(r"\s+", " ", s).strip(" ,.")


def short(title, limit=46):
    t = title.strip()
    if len(t) > limit and " — " in t: t = t.split(" — ")[0]
    if len(t) > limit and ", " in t: t = t.split(", ")[0]
    if len(t) > limit: t = t[:limit].rsplit(" ", 1)[0]
    return t


HOOK = {"today": "Bu gün hara gedək?", "week": "Həftəni birlikdə planlayaq.", "tomorrow": "Sabahı indidən planlayın.",
        "weekend": "Həftəsonu planınız hazırdır?", "family": "Uşaqlarla həftəsonu üçün ideyalar.",
        "regions": "Bakıdan kənarda da həyat qaynayır.", "nextweek": "Gələn həftəyə hazırlaşaq.", "big": "Bu tədbirləri qaçırmayın!"}
OUTRO = ["Hamısı EventPulse saytında, link profildədir. Bizi izləyin!",
         "Tam siyahı və xəritə saytımızda. İzləyin ki, heç nəyi qaçırmayasınız!",
         "Hər gün yeni tədbirlər. Yadda saxlayın və dostunuzla paylaşın!",
         "Daha çoxu üçün profildəki linkə keçin. Bizi izləyin!"]


def narration(bs, slot, day):
    cities = bs.city_names(); events = bs.load_events()
    kind, title, sub, sections = bs.plan(slot, day, events, cities)
    says = [f"{title}! {speak(sub)}. {HOOK.get(kind, '')}"]
    for head, evs, sday in sections:
        names = [speak(short(e["title"]["az"])) for e in evs[:2]]
        lead = speak(head) + ": " if head else ""
        first = evs[0]
        t = first.get("time") if kind == "today" else None
        line = lead + (names[0] + (f", {speak(t)}" if t else ""))
        if len(names) > 1: line += f". Həmçinin {names[1]}"
        says.append(line + (", və daha çoxu." if len(evs) > 2 else "."))
    if slot == "evening":
        up = [e for e in events if e["_e"] >= day]
        feat = bs.fill(bs.feature_for(day), {"total": len(up), "cities": len({e["city"] for e in up})})
        says.append(f"Bilirdinizmi? {speak(feat['title'])}. {speak(feat['text'].split('. ')[0])}.")
    says.append(OUTRO[day.toordinal() % len(OUTRO)])
    return title, sub, says


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ep-root", required=True)
    ap.add_argument("--date")
    ap.add_argument("--slot", choices=["morning", "evening", "both"], default="both")
    a = ap.parse_args()
    ep = Path(a.ep_root).expanduser().resolve()
    sys.path.insert(0, str(ep / "scripts" / "social"))
    import build_social as bs
    day = date.fromisoformat(a.date) if a.date else datetime.now(timezone(timedelta(hours=4))).date()
    (REPO / "jobs").mkdir(exist_ok=True)
    for slot in (["morning", "evening"] if a.slot == "both" else [a.slot]):
        pj = ep / "public" / "social" / f"{day.isoformat()}-{slot}" / "post.json"
        if not pj.exists():
            print(f"{slot}: no post.json ({pj}) — skipped"); continue
        post = json.loads(pj.read_text(encoding="utf-8"))
        title, sub, says = narration(bs, slot, day)
        imgs = post["images_tt"]
        if len(imgs) != len(says):
            sys.exit(f"{slot}: {len(imgs)} slides but {len(says)} narration lines — events.json changed since the slides were built; rebuild the slides first")
        spec = {"engine": "slides", "accent": ACCENT[slot], "voice": VOICE,
                "scenes": [{"type": "slide", "img": u, "say": s} for u, s in zip(imgs, says)]}
        name = f"{day.strftime('%Y%m%d')}-ep-{slot}"
        job = {"file": f"v/{name}.mp4", "date": day.isoformat(), "slot": "ep",
               "topic": f"EventPulse {slot}: {title} — {sub}", "spec": spec}
        out = REPO / "jobs" / f"{name}.json"
        out.write_text(json.dumps(job, ensure_ascii=False, indent=1), encoding="utf-8")
        print(f"{slot}: {len(says)} slides → {out.relative_to(REPO)}")
        for s in says: print("   ", s)


if __name__ == "__main__":
    main()
