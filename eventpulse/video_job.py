"""Make render jobs for EventPulse daily videos (voiced, built from the event data) from the day's post.json.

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
    s = re.sub(r"\b([A-Z])-(?=\d)", r"\1 ", s)
    s = re.sub(r"([A-ZÇƏĞİÖŞÜ])(?=\d)", r"\1 ", s)  # "O2" -> "O iki", "U19" -> "U on doqquz"
    s = re.sub(r"\b(\d{1,2}):(\d{2})\b", lambda m: "saat " + words(m.group(1)) + ("" if m.group(2) == "00" else " " + words(m.group(2))), s)
    s = re.sub(rf"(\d+) ({M}) [–—-] (\d+) ({M})",
               lambda m: f"{words(m.group(1))} {m.group(2)}{'dən' if m.group(2) == 'aprel' else 'dan'} {words(m.group(3))} {m.group(4)}{'ə' if m.group(4) == 'aprel' else 'a'} qədər", s)
    s = re.sub(r"\b(I{1,3}|IV|VI{0,3}|IX|X)\b(?= [A-ZÇƏĞİÖŞÜ])", lambda m: ordinal(words(ROMAN[m.group(1)])), s)
    s = re.sub(r"(\d{1,3}(?:[ ,.]\d{3})+|\d+)(?:-(n?c[iıuü]))?(?:-([a-zəöüığşç]+))?",
               lambda m: (ordinal(words(re.sub(r"\D", "", m.group(1)))) if m.group(2) else words(re.sub(r"\D", "", m.group(1)))) + (m.group(3) or ""), s)
    s = re.sub(r"\s*·\s*", ", ", s).replace(" – ", ", ").replace(" — ", ", ")
    s = re.sub(r"[«»\"“”()]", "", s)
    return re.sub(r"\s+", " ", s).strip(" ,.")


def short(title, limit=50):
    t = title.strip()
    if len(t) > limit and " və " in t[:limit]: t = t[:t[:limit].rindex(" və ")]
    if len(t) > limit and " — " in t: t = t.split(" — ")[0]
    if len(t) > limit and ", " in t: t = t.split(", ")[0]
    if len(t) > limit: t = t[:limit].rsplit(" ", 1)[0]
    return t


KICK = {"week": "BU HƏFTƏ", "today": "BU GÜN", "tomorrow": "SABAH", "weekend": "HƏFTƏSONU", "family": "UŞAQLARLA",
        "regions": "REGİONLAR", "nextweek": "GƏLƏN HƏFTƏ", "big": "ƏN BÖYÜKLƏR"}
COVER_SAY = {
    "week": "Bu həftə Azərbaycanda {n} tədbir var! Ən maraqlılarını sizin üçün seçdik.",
    "today": "Bu gün Azərbaycanda {n} tədbir var. Gəlin baxaq, hara gedək!",
    "tomorrow": "Sabah {n} tədbir var. Planınızı indidən qurun!",
    "weekend": "Həftəsonu {n} tədbir gözləyir. Hara gedəcəksiniz?",
    "family": "Həftəsonu uşaqlarla hara getmək olar? Sizin üçün seçdik.",
    "regions": "Bu həftə Bakıdan kənarda {n} tədbir var! Bölgələrdə nələr olur, baxaq.",
    "nextweek": "Gələn həftənin ən maraqlı tədbirləri. Qaçırmayın!",
    "big": "Qarşıdakı otuz günün ən böyük tədbirləri. Bunları qaçırmayın!"}
OPENERS = ["Sonra", "Həmçinin", "Ardınca", "Bir də"]
CTA_LINE = ["Heç bir tədbiri qaçırmayın", "Bütün tədbirlər bir yerdə", "Həftənizi indidən planlayın"]
CTA_SAY = ["Bütün tədbirlər, xəritə və filtrlər Event Pulse nöqtə a zet saytında. Link profildədir, bizi izləyin!",
           "Daha çox tədbir üçün Event Pulse nöqtə a zet saytına keçin. Hər gün yenilənir, izləməyi unutmayın!",
           "Azərbaycanın bütün tədbirləri Event Pulse nöqtə a zet saytında. Yadda saxlayın və dostunuzla paylaşın!"]


def loc(phrase, poss=True):
    """Locative case: 'Baku Arena' -> 'Baku Arenada', 'Muğam Mərkəzi' -> 'Muğam Mərkəzində', 'Gəncə' -> 'Gəncədə'."""
    p = phrase.strip()
    v = [c for c in p.lower() if c in "aıoueəiöü"]
    suf = "da" if (v and v[-1] in "aıou") else "də"
    if poss and " " in p and p[-1] in "ıiuü":
        suf = "n" + suf
    return p + suf


def loc_say(venue):
    """Spoken locative; numbers are read as words: 'Teatr O2' -> 'Teatr O ikidə', 'Passage 1901' -> '... birdə'."""
    if re.search(r"\d", venue):
        return loc(speak(venue), poss=not venue.strip()[-1].isdigit())
    return loc(venue)


def genitive(name):
    """'Həbib Bayramov' -> 'Həbib Bayramovun', 'Ramiz Rövşən' -> 'Ramiz Rövşənin'."""
    v = [c for c in name.replace("I", "ı").replace("İ", "i").lower() if c in "aıoueəiöü"]
    suf = {"a": "ın", "ı": "ın", "o": "un", "u": "un", "ö": "ün", "ü": "ün"}.get(v[-1] if v else "", "in")
    return name + ("n" if name[-1].lower() in "aıoueəiöü" else "") + suf


def jubilee(e):
    """'Həbib Bayramov – 100' (person – round age) -> 'Həbib Bayramovun yüz illik yubiley konserti', else None."""
    m = re.fullmatch(r"(\D+?)\s+[–—-]\s+(\d{2,3})", re.sub(r"[«»\"“”]", "", e["title"]["az"]).strip())
    if not m or int(m.group(2)) % 5: return None
    name = m.group(1)
    if not (2 <= len(name.split()) <= 3 and all(w[:1].isupper() for w in name.split())): return None
    return f"{genitive(name)} {words(m.group(2))} illik yubiley {'konserti' if e['category'] == 'music' else 'gecəsi'}"


# Instagram stories take videos up to 60 s. Same timing as remotion/render.py, with a speech rate slower than the
# voice's measured 13.7-14.5 characters/s, so the real video ends up shorter than the estimate.
MAX_SECONDS = 58
CHARS_PER_SECOND = 13.0
MIN_SCENE = {"cover": 3.6, "event": 3.4, "feature": 4.2, "cta": 5.2}


def seconds(scenes):
    return sum(max(MIN_SCENE[s["type"]], 0.6 + len(s["say"]) / CHARS_PER_SECOND) for s in scenes)


def when_say(e, kind, day, bs, first):
    s, en = e["_s"], e["_e"]
    t = e.get("time")
    tm = ""
    if t and re.fullmatch(r"\d{1,2}:\d{2}", t):
        h, m = t.split(":")
        tm = "saat " + loc(words(h) + ("" if m == "00" else " " + words(m)), poss=False)
    if kind == "today":
        if s < day:
            return f"{words(en.day)} {bs.MONTHS[en.month - 1]}{'ə' if en.month == 4 else 'a'} qədər davam edir"
        return tm or "bu gün"
    d = max(s, day)
    wd = bs.WDAYS[d.weekday()]
    if kind != "week":
        wd = f"{wd}, {words(d.day)} {bs.MONTHS[d.month - 1]}"
    out = f"{wd} {tm}".strip()
    return out if first else out[0].lower() + out[1:]


def event_say(e, kind, day, bs, cities, i):
    title = e["title"]["az"]
    city = cities.get(e["city"], "")
    venue = e["venue"]["az"].split(",")[0].strip()
    place = loc_say(venue) if len(venue) <= 38 else (loc(city) if city else "")
    when = when_say(e, kind, day, bs, first=(i == 0))
    lead = ("" if i == 0 else OPENERS[(i - 1 + day.toordinal()) % len(OPENERS)] + " ")
    core = title.split(", ")[0]
    core = core.split(": ", 1)[1] if ": " in core else core
    teams = re.split(r"\s+[–—-]\s+", re.sub(r"[«»\"“”]", "", core).strip())  # basketball titles have quoted team names
    is_team = lambda x: len(x) < 30 and len(x.split()) <= 3 and all(w[:1].isupper() for w in x.split())
    if e["category"] == "sport" and len(teams) == 2 and all(is_team(x) for x in teams):
        return f"{lead}{when} {place} {speak(teams[0])} ilə {speak(teams[1])} qarşılaşır.".replace("  ", " ")
    if "davam edir" in when:
        return f"{lead}{speak(short(title))} {place} {when}.".replace("  ", " ")
    return f"{lead}{when} {place}: {jubilee(e) or speak(short(title))}.".replace("  ", " ").replace(" :", ":")


def build_spec(bs, slot, day):
    """The day's video; while it could be longer than a story allows, the least attended event is left out."""
    skip = set()
    while True:
        title, sub, spec, picked = build_scenes(bs, slot, day, skip)
        if seconds(spec["scenes"]) <= MAX_SECONDS or len(picked) <= 2:
            return title, sub, spec
        skip.add(min(picked, key=lambda e: e.get("attendance") or 0)["id"])


def build_scenes(bs, slot, day, skip):
    cities = bs.city_names(); events = bs.load_events()
    kind, title, sub, sections = bs.plan(slot, day, events, cities)
    if kind == "week":
        picked = [evs[0] for _, evs, _ in sections if evs][:6]
    else:
        picked = sorted([e for _, evs, _ in sections for e in evs][:5], key=lambda e: (max(e["_s"], day), e.get("time") or "99"))
    picked = [e for e in picked if e["id"] not in skip]
    m = re.search(r"(\d+)\s*tədbir", sub)
    n = int(m.group(1)) if m else len({e["id"] for _, evs, _ in sections for e in evs})
    icons = []
    for e in picked:
        ic = bs.CATS.get(e["category"], ("", "🎉"))[1]
        if ic not in icons: icons.append(ic)
    scenes = [{"type": "cover", "kicker": KICK.get(kind, "TƏDBİRLƏR"), "title": title, "sub": sub, "count": n, "icons": icons[:4],
               "say": COVER_SAY.get(kind, "Ən maraqlı tədbirləri sizin üçün seçdik.").format(n=words(n))}]
    for i, e in enumerate(picked):
        d = max(e["_s"], day) if kind == "today" else e["_s"]
        label, icon = bs.CATS.get(e["category"], ("Tədbir", "🎉"))
        ev = {"title": e["title"]["az"], "cat": e["category"], "icon": icon, "catLabel": label,
              "day": str(d.day), "mon": bs.MONTHS[d.month - 1][:3], "wday": bs.WDAYS[d.weekday()],
              "time": e.get("time") or None, "venue": e["venue"]["az"], "city": cities.get(e["city"], ""),
              "big": e.get("attendance", 0) >= 5000,
              "range": f"{bs.dstr(e['_s'])} – {bs.dstr(e['_e'])}" if e["_s"] != e["_e"] else None}
        scenes.append({"type": "event", "ev": ev, "say": event_say(e, kind, day, bs, cities, i)})
    if slot == "evening":
        up = [e for e in events if e["_e"] >= day]
        feat = bs.fill(bs.feature_for(day), {"total": len(up), "cities": len({e["city"] for e in up})})
        first = feat["text"].split(". ")[0].rstrip(".")
        scenes.append({"type": "feature", "icon": feat["icon"], "title": feat["title"], "text": first + ".",
                       "say": f"Bilirdinizmi? {speak(feat['title'])}. {speak(first)}."})
    k = day.toordinal() + (0 if slot == "morning" else 1)
    scenes.append({"type": "cta", "line": CTA_LINE[k % len(CTA_LINE)], "say": CTA_SAY[k % len(CTA_SAY)]})
    for sc in scenes:  # capital letter after every sentence end
        sc["say"] = re.sub(r"(^|[.!?] )([a-zçəğıöşü])", lambda m: m.group(1) + m.group(2).upper(), sc["say"])
    return title, sub, {"engine": "events", "voice": VOICE, "keywords": ["Event", "Pulse"], "scenes": scenes}, picked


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
        title, sub, spec = build_spec(bs, slot, day)
        name = f"{day.strftime('%Y%m%d')}-ep-{slot}"
        job = {"file": f"v/{name}.mp4", "date": day.isoformat(), "slot": "ep",
               "topic": f"EventPulse {slot}: {title} — {sub}", "spec": spec}
        out = REPO / "jobs" / f"{name}.json"
        out.write_text(json.dumps(job, ensure_ascii=False, indent=1), encoding="utf-8")
        print(f"{slot}: {len(spec['scenes'])} scenes, at most ~{seconds(spec['scenes']):.0f} s → {out.relative_to(REPO)}")
        for sc in spec["scenes"]: print("   ", sc["say"])


if __name__ == "__main__":
    main()
