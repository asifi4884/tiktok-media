"""Data-driven TikTok news video renderer.
usage: render.py spec.json outdir [still IDX T out.png]
"""
import sys, os, json, math, hashlib, subprocess, urllib.request
from PIL import Image, ImageDraw, ImageFont, ImageFilter

W, H, FPS = 1080, 1920, 30
# TikTok safe area (keeps clear of top tabs, right action icons, bottom caption)
SL, SR_, ST, SB = 60, 930, 340, 1460
CX = (SL + SR_) / 2
CW = SR_ - SL
SUB_TOP = 1262
FD = '/usr/share/fonts/opentype/inter/'
_fc = {}
def F(w, s):
    k = (w, int(s))
    if k not in _fc: _fc[k] = ImageFont.truetype(FD + f'Inter-{w}.otf', int(s))
    return _fc[k]

BG = (9, 9, 14); WHITE = (245, 245, 247); GRAY = (150, 150, 160); DIM = (110, 110, 120)
COL = {'red': (255, 69, 58), 'orange': (255, 159, 10), 'blue': (10, 132, 255), 'green': (48, 209, 88),
       'purple': (191, 90, 242), 'teal': (100, 210, 255), 'white': WHITE, 'gray': GRAY}
CARD = (28, 28, 36)
def C(name): return COL.get(name, name) if isinstance(name, str) else tuple(name)

def clamp(x, a=0, b=1): return max(a, min(b, x))
def ease(x): x = clamp(x); return 1 - (1 - x) ** 3
def eio(x): x = clamp(x); return x * x * (3 - 2 * x)
def prog(t, s, d=0.45): return ease((t - s) / d)

# ---------- primitives ----------
def paste(base, L, xy, a=1.0):
    if a <= 0.003: return
    if a < 1:
        L = L.copy(); L.putalpha(L.getchannel('A').point(lambda v: int(v * a)))
    base.alpha_composite(L, dest=(int(round(xy[0])), int(round(xy[1]))))

def fit_font(txt, w, size, maxw):
    f = F(w, size)
    while f.getlength(txt) > maxw and size > 24:
        size -= 2; f = F(w, size)
    return f

def text(base, txt, font, fill, x, y, a=1.0, anchor='l', dy=0):
    bb = font.getbbox(txt)
    L = Image.new('RGBA', (bb[2] - bb[0] + 6, bb[3] - bb[1] + 6), (0, 0, 0, 0))
    ImageDraw.Draw(L).text((-bb[0] + 3, -bb[1] + 3), txt, font=font, fill=fill)
    if anchor == 'c': x -= L.width / 2
    elif anchor == 'r': x -= L.width
    paste(base, L, (x, y + bb[1] - 3 + dy), a)

def wrap(txt, font, maxw):
    lines, cur = [], ''
    for wd in txt.split():
        t = (cur + ' ' + wd).strip()
        if font.getlength(t) <= maxw: cur = t
        else: lines.append(cur); cur = wd
    if cur: lines.append(cur)
    return lines

def rrect(w, h, r, fill, outline=None, width=0):
    L = Image.new('RGBA', (max(int(w), 1), max(int(h), 1)), (0, 0, 0, 0))
    ImageDraw.Draw(L).rounded_rectangle((0, 0, int(w) - 1, int(h) - 1), r, fill=fill, outline=outline, width=width)
    return L

_glow = {}
def glow_bg(color, cy):
    k = (color, cy)
    if k not in _glow:
        g = Image.new('RGB', (W, H), BG)
        r = 620
        ImageDraw.Draw(g).ellipse((CX - r, cy - r, CX + r, cy + r),
                                  fill=tuple(int(BG[i] + (color[i] - BG[i]) * 0.22) for i in range(3)))
        _glow[k] = g.filter(ImageFilter.GaussianBlur(220)).convert('RGBA')
    return _glow[k]

# ---------- "glass" style (spec "style": "glass"): moving aurora background + frosted-glass panels ----------
STYLE = {'glass': False, 'idx': 0, 'n': 1, 'blur': None}
GRAD2 = {(255, 69, 58): (255, 55, 150), (255, 159, 10): (255, 70, 140), (10, 132, 255): (175, 82, 255),
         (48, 209, 88): (40, 200, 210), (191, 90, 242): (255, 70, 170), (100, 210, 255): (120, 110, 255)}
def acc2(A): return GRAD2.get(tuple(A), (255, 70, 170))

_blob = {}
def blob(col, r, alpha):
    k = (col, r, alpha)
    if k not in _blob:
        # radial falloff computed directly (no clipped blur edges)
        s = int(r * 3.2); q = 4
        sm = Image.radial_gradient('L').resize((s // q, s // q), Image.BILINEAR)
        lut = [int(alpha * max(0.0, 1 - (v / 255 * 1.6) ** 1.0) ** 2.2) for v in range(256)]
        A_ = sm.point(lut).resize((s, s), Image.BICUBIC).filter(ImageFilter.GaussianBlur(4))
        L = Image.new('RGBA', (s, s), col + (0,)); L.putalpha(A_)
        _blob[k] = L
    return _blob[k]

def aurora(gt, A):
    """Dark base with three soft colour blobs drifting slowly (continuous across scenes)."""
    base = Image.new('RGBA', (W, H), (8, 6, 16, 255))
    B2 = acc2(A)
    deep = tuple(int(c * 0.55) for c in A)
    for col, r, al, cx, cy, ax, ay, sp, ph in (
            (deep, 700, 190, 0.10, 0.22, 0.10, 0.06, 0.21, 0.0),
            (B2, 640, 175, 0.98, 0.70, 0.08, 0.07, 0.17, 1.7),
            (A, 560, 160, 0.40, 1.00, 0.12, 0.04, 0.25, 3.1)):
        x = W * (cx + ax * math.sin(gt * sp + ph)); y = H * (cy + ay * math.cos(gt * sp * 0.8 + ph))
        L = blob(col, r, al)
        base.alpha_composite(L, dest=(int(x - L.width / 2), int(y - L.height / 2)))
    return base

def blurred(bg):
    sm = bg.resize((W // 6, H // 6), Image.BILINEAR).filter(ImageFilter.GaussianBlur(6))
    return sm.resize((W, H), Image.BILINEAR)

def glass_panel(base, x, y, w, h, r, a=1.0, tint=(255, 255, 255), strength=1.0):
    """Frosted glass: blurred background, light tint, thin bright edge, top sheen."""
    if a <= 0.003: return
    x, y, w, h = int(round(x)), int(round(y)), max(int(w), 2), max(int(h), 2)
    src = STYLE['blur'] if STYLE['blur'] is not None else base
    P = src.crop((x, y, x + w, y + h)).convert('RGBA')
    P.alpha_composite(Image.new('RGBA', (w, h), tint + (int(22 * strength),)))
    sheen = Image.new('L', (1, h))
    for j in range(h): sheen.putpixel((0, j), int(26 * strength * max(0, 1 - j / (h * 0.55))))
    P.alpha_composite(Image.merge('RGBA', [Image.new('L', (w, h), 255)] * 3 + [sheen.resize((w, h))]))
    m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, w - 1, h - 1), r, fill=255)
    P.putalpha(m)
    ImageDraw.Draw(P).rounded_rectangle((0, 0, w - 1, h - 1), r, outline=(255, 255, 255, 70), width=2)
    paste(base, P, (x, y), a)

def card(base, x, y, w, h, r, a=1.0):
    if STYLE['glass']: glass_panel(base, x, y, w, h, r, a)
    else: paste(base, rrect(w, h, r, CARD + (255,)), (x, y), a)

def gtext(base, txt, font, A, x, y, a=1.0, anchor='l', dy=0):
    """Accent text; in glass style a horizontal gradient accent -> second colour with a soft glow."""
    if not STYLE['glass']: return text(base, txt, font, A, x, y, a, anchor, dy)
    bb = font.getbbox(txt); w, h = bb[2] - bb[0] + 6, bb[3] - bb[1] + 6
    M = Image.new('L', (w, h), 0); ImageDraw.Draw(M).text((-bb[0] + 3, -bb[1] + 3), txt, font=font, fill=255)
    g = Image.linear_gradient('L').rotate(90).resize((w, h))
    G = Image.composite(Image.new('RGB', (w, h), acc2(A)), Image.new('RGB', (w, h), tuple(A)), g).convert('RGBA')
    G.putalpha(M)
    pad = 30
    GL = Image.new('RGBA', (w + 2 * pad, h + 2 * pad), (0, 0, 0, 0))
    GL.paste(Image.new('RGBA', (w, h), tuple(A) + (150,)), (pad, pad), M)
    GL = GL.filter(ImageFilter.GaussianBlur(16))
    if anchor == 'c': x -= w / 2
    elif anchor == 'r': x -= w
    paste(base, GL, (x - pad, y + bb[1] - 3 + dy - pad), a * 0.8)
    paste(base, G, (x, y + bb[1] - 3 + dy), a)

_wall = {}
def wallpaper(w, h, key='warm'):
    k = (int(w), int(h), key)
    if k not in _wall:
        pal = {'warm': [(255, 120, 60), (200, 40, 120), (60, 30, 140)],
               'cool': [(40, 140, 255), (90, 60, 220), (20, 200, 200)],
               'green': [(40, 200, 120), (20, 120, 160), (200, 230, 90)],
               'dark': [(40, 40, 70), (20, 30, 60), (70, 40, 90)]}[key]
        im = Image.new('RGB', (int(w), int(h)), (15, 15, 30))
        d = ImageDraw.Draw(im)
        for i, c in enumerate(pal):
            cx = w * (0.25 + 0.5 * (i % 2)); cy = h * (0.2 + 0.35 * i); r = max(w, h) * 0.45
            d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=c)
        _wall[k] = im.filter(ImageFilter.GaussianBlur(max(w, h) * 0.18)).convert('RGBA')
    return _wall[k]

def mask_round(im, r):
    m = Image.new('L', im.size, 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, im.width - 1, im.height - 1), r, fill=255)
    out = im.copy(); out.putalpha(m); return out

# ---------- device illustrations (generic, no logos) ----------
def draw_phone(base, cx, cy, h, a=1.0, wall='cool', crack=0.0, glow=None, dim=0.0):
    w = h * 0.485
    x0, y0 = cx - w / 2, cy - h / 2
    L = Image.new('RGBA', (int(w + 40), int(h + 40)), (0, 0, 0, 0))
    o = 20
    d = ImageDraw.Draw(L)
    if glow:
        G = Image.new('RGBA', L.size, (0, 0, 0, 0))
        ImageDraw.Draw(G).rounded_rectangle((o, o, o + w, o + h), w * 0.16, fill=C(glow) + (170,))
        L.alpha_composite(G.filter(ImageFilter.GaussianBlur(14)))
        d = ImageDraw.Draw(L)
    # side buttons
    d.rounded_rectangle((o - 4, o + h * 0.2, o + 2, o + h * 0.27), 2, fill=(90, 90, 100))
    d.rounded_rectangle((o - 4, o + h * 0.3, o + 2, o + h * 0.37), 2, fill=(90, 90, 100))
    d.rounded_rectangle((o + w - 2, o + h * 0.25, o + w + 4, o + h * 0.36), 2, fill=(90, 90, 100))
    d.rounded_rectangle((o, o, o + w, o + h), w * 0.16, fill=(70, 70, 80), outline=(140, 140, 150), width=2)
    bz = max(4, w * 0.035)
    scr = mask_round(wallpaper(w - 2 * bz, h - 2 * bz, wall), w * 0.13)
    L.alpha_composite(scr, dest=(int(o + bz), int(o + bz)))
    d = ImageDraw.Draw(L)
    iw, ih = w * 0.28, w * 0.075
    d.rounded_rectangle((o + w / 2 - iw / 2, o + bz + h * 0.02, o + w / 2 + iw / 2, o + bz + h * 0.02 + ih), ih / 2, fill=(0, 0, 0))
    if crack > 0:
        draw_crack(L, (o + bz, o + bz, o + w - bz, o + h - bz), crack, seed=1)
    if dim > 0:
        DM = rrect(w, h, w * 0.16, (0, 0, 0, int(200 * dim)))
        L.alpha_composite(DM, dest=(o, o))
    paste(base, L, (x0 - o, y0 - o), a)

CRACK = [(0.52, 0.0), (0.6, 0.12), (0.55, 0.24), (0.7, 0.36), (0.63, 0.5), (0.78, 0.62), (0.7, 0.76), (0.85, 0.9), (0.8, 1.0)]
def draw_crack(L, box, p, seed=0):
    x0, y0, x1, y1 = box
    pts = [(x0 + (x1 - x0) * u, y0 + (y1 - y0) * v) for u, v in CRACK]
    n = len(pts) - 1; seg = clamp(p) * n
    dr = [pts[0]]
    for i in range(n):
        if seg >= i + 1: dr.append(pts[i + 1])
        elif seg > i:
            f = seg - i
            dr.append((pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f)); break
    if len(dr) < 2: return
    sc = (x1 - x0) / 300
    G = Image.new('RGBA', L.size, (0, 0, 0, 0))
    ImageDraw.Draw(G).line(dr, fill=(255, 69, 58, 255), width=int(16 * sc) + 4, joint='curve')
    L.alpha_composite(G.filter(ImageFilter.GaussianBlur(10 * sc + 2)))
    d = ImageDraw.Draw(L)
    d.line(dr, fill=(255, 240, 235), width=max(2, int(4 * sc)), joint='curve')
    if len(dr) > 4:
        bx, by = dr[3]
        d.line([(bx, by), (bx - 60 * sc, by + 30 * sc), (bx - 90 * sc, by + 70 * sc)], fill=(255, 210, 205), width=max(1, int(2 * sc)))
    if len(dr) > 6:
        bx, by = dr[5]
        d.line([(bx, by), (bx + 40 * sc, by + 50 * sc)], fill=(255, 210, 205), width=max(1, int(2 * sc)))

def draw_foldable(base, cx, cy, h, unfold=1.0, a=1.0, crack=0.0, wall='warm'):
    pw = h * 0.72
    u = clamp(unfold)
    rw = max(pw * u, 1)
    total = pw + rw + 8
    x0 = cx - total / 2; y0 = cy - h / 2
    o = 24
    L = Image.new('RGBA', (int(total + 2 * o), int(h + 2 * o)), (0, 0, 0, 0))
    d = ImageDraw.Draw(L)
    # shadow
    S = Image.new('RGBA', L.size, (0, 0, 0, 0))
    ImageDraw.Draw(S).rounded_rectangle((o + 10, o + 18, o + total - 10, o + h + 10), 40, fill=(0, 0, 0, 160))
    L.alpha_composite(S.filter(ImageFilter.GaussianBlur(18)))
    d = ImageDraw.Draw(L)
    r = h * 0.075
    bz = max(5, h * 0.022)
    full = wallpaper(2 * pw, h - 2 * bz, wall)
    # left half
    d.rounded_rectangle((o, o, o + pw, o + h), r, fill=(70, 70, 80), outline=(150, 150, 160), width=2)
    left = full.crop((0, 0, int(pw - bz), int(h - 2 * bz)))
    L.alpha_composite(mask_round(left, r * 0.8), dest=(int(o + bz), int(o + bz)))
    # right half (squeezed while unfolding)
    rx = o + pw + 8
    d = ImageDraw.Draw(L)
    d.rounded_rectangle((rx, o, rx + rw, o + h), min(r, rw / 2), fill=(70, 70, 80), outline=(150, 150, 160), width=2)
    if rw > 2 * bz + 4:
        right = full.crop((int(pw), 0, int(2 * pw - bz), int(h - 2 * bz))).resize((int(rw - bz), int(h - 2 * bz)))
        shade = Image.new('RGBA', right.size, (0, 0, 0, int(150 * (1 - u))))
        right.alpha_composite(shade)
        L.alpha_composite(mask_round(right, min(r * 0.8, right.width / 2)), dest=(int(rx), int(o + bz)))
        d = ImageDraw.Draw(L)
        cam = h * 0.018
        d.ellipse((rx + rw * 0.5 - cam, o + bz + h * 0.03, rx + rw * 0.5 + cam, o + bz + h * 0.03 + 2 * cam), fill=(0, 0, 0))
    # hinge
    d.rectangle((o + pw, o + 6, o + pw + 8, o + h - 6), fill=(45, 45, 52))
    d.line((o + pw + 4, o + 10, o + pw + 4, o + h - 10), fill=(110, 110, 120), width=1)
    if crack > 0 and u > 0.95:
        draw_crack(L, (rx, o + bz, rx + rw - bz, o + h - bz), crack)
    paste(base, L, (x0 - o, y0 - o), a)

def draw_arrow_down(base, cx, y, s, col, a):
    A = Image.new('RGBA', (int(240 * s), int(260 * s)), (0, 0, 0, 0))
    d = ImageDraw.Draw(A)
    d.rounded_rectangle((85 * s, 0, 155 * s, 140 * s), 10 * s, fill=col + (255,))
    d.polygon([(20 * s, 130 * s), (220 * s, 130 * s), (120 * s, 250 * s)], fill=col + (255,))
    paste(base, A, (cx - 120 * s, y), a)

def draw_conveyor(base, t, y, a, reduce=True):
    d = ImageDraw.Draw(base)
    if a <= 0: return
    belt = rrect(CW, 26, 13, (60, 60, 70, 255))
    paste(base, belt, (SL, y + 150), a)
    for i in range(8):
        rx = SL + 40 + i * (CW - 80) / 7
        R = Image.new('RGBA', (30, 30), (0, 0, 0, 0))
        ImageDraw.Draw(R).ellipse((0, 0, 29, 29), fill=(40, 40, 48, 255), outline=(120, 120, 130, 255), width=3)
        paste(base, R, (rx - 15, y + 148), a)
    sp = 150; spacing = 210
    off = (t * sp) % spacing
    k = 0
    for i in range(-1, 6):
        x = SL - 60 + i * spacing + off
        if x < SL - 30 or x > SR_ - 40: continue
        idx = int((t * sp) // spacing) - i
        gone = reduce and idx % 3 == 0
        fade = 1.0
        if x > SR_ - 140: fade = clamp((SR_ - 40 - x) / 100)
        if x < SL + 40: fade = min(fade, clamp((x - (SL - 30)) / 70))
        draw_phone(base, x + 30, y + 75, 140, a * fade * (0.25 if gone else 1), wall='cool', dim=0.5 if gone else 0)

# ---------- chrome & subtitles ----------
def chrome_glass(base, gt, total, spec, src, accent):
    d = ImageDraw.Draw(base)
    d.rectangle((0, 0, W, 8), fill=(255, 255, 255, 30))
    pw = int(W * gt / total)
    if pw > 0:
        g = Image.linear_gradient('L').rotate(90).resize((max(pw, 1), 8))
        bar = Image.composite(Image.new('RGB', g.size, acc2(accent)), Image.new('RGB', g.size, tuple(accent)), g)
        base.paste(bar, (0, 0))
    pill = spec.get('kicker', 'iPHONE XƏBƏRLƏRİ')
    f = F('Bold', 28); tw = f.getlength(pill)
    glass_panel(base, SL, ST, tw + 54, 56, 28, strength=1.3)
    d = ImageDraw.Draw(base)
    d.ellipse((SL + 20, ST + 23, SL + 30, ST + 33), fill=accent)
    text(base, pill, f, WHITE, SL + 40, ST + 15)
    text(base, spec.get('date', ''), F('Medium', 28), GRAY, SR_, ST + 15, anchor='r')
    # scene steps (like "1 · 2 · 3" pills in the reference): current one long and glowing
    n, i = STYLE['n'], STYLE['idx']
    x = SR_
    for k in reversed(range(n)):
        wk = 46 if k == i else 14
        x -= wk
        col = tuple(accent) + (255,) if k == i else ((255, 255, 255, 150) if k < i else (255, 255, 255, 55))
        base.alpha_composite(rrect(wk, 14, 7, col), dest=(int(x), ST + 86))
        x -= 10
    if src: text(base, 'Mənbə: ' + src, F('Regular', 25), DIM, SL + 2, ST + 76)

def chrome(base, gt, total, spec, src, accent):
    if STYLE['glass']: return chrome_glass(base, gt, total, spec, src, accent)
    d = ImageDraw.Draw(base)
    d.rectangle((0, 0, W, 8), fill=(40, 40, 48))
    d.rectangle((0, 0, int(W * gt / total), 8), fill=accent)
    pill = spec.get('kicker', 'iPHONE XƏBƏRLƏRİ')
    f = F('Bold', 28)
    tw = f.getlength(pill)
    base.alpha_composite(rrect(tw + 44, 54, 27, accent + (40,), outline=accent + (200,), width=2), dest=(SL, ST))
    text(base, pill, f, accent, SL + 22, ST + 15)
    text(base, spec.get('date', ''), F('Medium', 28), GRAY, SR_, ST + 15, anchor='r')
    if src: text(base, 'Mənbə: ' + src, F('Regular', 25), DIM, SL + 2, ST + 76)

def sub_chunks(txt, maxc=40):
    import re
    segs, out = [x.strip() for x in re.split(r'(?<=[,:;])\s+', txt) if x.strip()], []
    # merge short comma pieces
    merged = []
    for sg in segs:
        if merged and len(merged[-1]) + len(sg) + 1 <= maxc: merged[-1] += ' ' + sg
        else: merged.append(sg)
    for sg in merged:
        if len(sg) <= maxc: out.append(sg); continue
        words = sg.split(); n = math.ceil(len(sg) / maxc)
        target = len(sg) / n; cur = ''; made = 0
        for w_ in words:
            if cur and made < n - 1 and len(cur) + len(w_) / 2 > target:
                out.append(cur); cur = w_; made += 1
            else: cur = (cur + ' ' + w_).strip()
        if cur: out.append(cur)
    return out

def draw_sub(base, sched, t):
    cur = None
    for st, c in sched:
        if t >= st: cur = (st, c)
    if not cur: return
    st, c = cur
    a = clamp((t - st) / 0.12)
    f = F('Bold', 52)
    lines = wrap(c, f, CW - 70)
    if len(lines) > 2:
        f = F('Bold', 44); lines = wrap(c, f, CW - 70)
    lh = int(f.size * 1.32)
    bh = len(lines) * lh + 40
    if STYLE['glass']:
        glass_panel(base, SL, SUB_TOP, CW, bh, 26, strength=0.6)
        base.alpha_composite(rrect(CW, bh, 26, (0, 0, 0, 105)), dest=(SL, SUB_TOP))
    else:
        base.alpha_composite(rrect(CW, bh, 26, (0, 0, 0, 190)), dest=(SL, SUB_TOP))
    for j, ln in enumerate(lines):
        text(base, ln, f, WHITE, CX, SUB_TOP + 24 + j * lh, a, 'c', dy=(1 - a) * 8)

# ---------- scene types ----------
def glass_ring(base, cx, cy, r, a, t):
    """Large thin glass ring behind the hook object (reference-style intro)."""
    if a <= 0: return
    s = int(r * 2 + 80)
    L = Image.new('RGBA', (s, s), (0, 0, 0, 0)); d = ImageDraw.Draw(L)
    o = 40
    d.ellipse((o, o, s - o, s - o), outline=(255, 255, 255, 90), width=3)
    G = L.filter(ImageFilter.GaussianBlur(10))
    G.alpha_composite(L)
    rr = r * (0.96 + 0.04 * ease(t / 0.9))
    G = G.resize((int(s * rr / r), int(s * rr / r)))
    paste(base, G, (cx - G.width / 2, cy - G.height / 2), a)

def sc_hook(base, t, s, A):
    dev = s.get('device', 'phone')
    a = prog(t, 0.0, 0.5)
    if STYLE['glass']: glass_ring(base, CX, 800, 345, a * 0.9, t)
    if dev == 'foldable':
        u = eio((t - 0.15) / 0.9)
        draw_foldable(base, CX, 820 + (1 - a) * 30, 470, unfold=u, a=a,
                      crack=prog(t, 1.15, 0.7) if s.get('effect') == 'crack' else 0, wall=s.get('wall', 'warm'))
    elif dev == 'phone':
        sw = math.sin(t * 1.6) * 6
        draw_phone(base, CX, 800 + (1 - a) * 30 + sw, 500, a, wall=s.get('wall', 'cool'),
                   crack=prog(t, 1.1, 0.7) if s.get('effect') == 'crack' else 0,
                   glow=A if s.get('effect') == 'glow' else None)
    ta = prog(t, 0.45, 0.5)
    f1 = fit_font(s['title1'], 'ExtraBold', 96, CW)
    f2 = fit_font(s['title2'], 'ExtraBold', 96, CW)
    text(base, s['title1'], f1, WHITE, CX, 1140, ta, 'c', dy=(1 - ta) * 30)
    gtext(base, s['title2'], f2, A, CX, 1253, ta, 'c', dy=(1 - ta) * 30)

def sc_cards(base, t, s, A):
    ha = prog(t, 0.0)
    text(base, s['heading'], fit_font(s['heading'], 'ExtraBold', 80, CW), WHITE, SL, 470, ha, dy=(1 - ha) * 20)
    its = s['items']
    step = s.get('_step', 0.55)
    for i, it in enumerate(its):
        a = prog(t, 0.4 + i * step, 0.45)
        y = 590 + i * 190
        x = SL + (1 - a) * 80
        card(base, x, y, CW, 170, 30, a)
        paste(base, rrect(10, 104, 5, C(it.get('color', 'orange')) + (255,)), (x + 32, y + 33), a)
        text(base, it['t1'], fit_font(it['t1'], 'SemiBold', 42, CW - 110), GRAY, x + 74, y + 35, a)
        text(base, it['t2'], fit_font(it['t2'], 'Bold', 50, CW - 110), WHITE, x + 74, y + 93, a)

def sc_bignum(base, t, s, A):
    a = prog(t, 0.0, 0.5)
    text(base, s['label'], fit_font(s['label'], 'Bold', 54, CW), GRAY, CX, 470, a, 'c')
    if s.get('visual') == 'swap':
        pa = prog(t, 0.2, 0.5)
        sh = eio((t - 0.8) / 0.6) * 14
        draw_phone(base, CX - 190, 720, 290, pa, wall='dark', crack=1.0)
        draw_phone(base, CX + 190, 720 - sh, 290, prog(t, 0.6, 0.5), wall='cool', glow='green')
        aa = prog(t, 0.9, 0.4)
        if aa > 0:
            Ar = Image.new('RGBA', (150, 120), (0, 0, 0, 0)); ad = ImageDraw.Draw(Ar); g = C('green') + (255,)
            ad.line((10, 38, 125, 38), fill=g, width=9); ad.polygon([(140, 38), (112, 18), (112, 58)], fill=g)
            ad.line((25, 82, 140, 82), fill=g, width=9); ad.polygon([(10, 82), (38, 62), (38, 102)], fill=g)
            paste(base, Ar, (CX - 75, 660 + math.sin(t * 4) * 4), aa)
    num = s['number']; pre, suf = s.get('prefix', ''), s.get('suffix', '')
    v = num * ease((t - 0.3) / 1.1)
    shown = f"{pre}{int(round(v)) if float(num).is_integer() else round(v, 1)}{suf}"
    if t > 0.3: text(base, shown, F('Black', 200), WHITE, CX, 890, a, 'c')
    if s.get('pill'):
        pa = prog(t, 1.2)
        f = F('Bold', 44)
        pw = f.getlength(s['pill']) + 80
        paste(base, rrect(pw, 92, 46, C('green') + (45,), outline=C('green') + (220,), width=3), (CX - pw / 2, 1135), pa)
        text(base, s['pill'], f, C('green'), CX, 1158, pa, 'c')

def sc_stats(base, t, s, A):
    a = prog(t, 0.0)
    text(base, s['heading1'], fit_font(s['heading1'], 'ExtraBold', 78, CW), WHITE, SL, 460, a)
    gtext(base, s['heading2'], fit_font(s['heading2'], 'ExtraBold', 78, CW), A, SL, 550, a)
    if s.get('visual') == 'conveyor':
        draw_conveyor(base, t, 640, prog(t, 0.3, 0.5))
    elif s.get('visual') == 'arrow':
        draw_arrow_down(base, SR_ - 110, 450 + prog(t, 0.4, 0.6) * 30, 0.7, A, prog(t, 0.4, 0.6))
    for i, st in enumerate(s['stats']):
        ca = prog(t, 0.9 + i * 0.45)
        y = 855 + i * 185 + (1 - ca) * 30
        card(base, SL, y, CW, 168, 30, ca)
        text(base, st['big'], fit_font(st['big'], 'ExtraBold', 62, CW - 80), C(st.get('color', 'white')), SL + 40, y + 30, ca)
        text(base, st['small'], fit_font(st['small'], 'Medium', 36, CW - 80), GRAY, SL + 40, y + 110, ca)

def sc_bars(base, t, s, A):
    a = prog(t, 0.0)
    text(base, s['title'], fit_font(s['title'], 'ExtraBold', 70, CW), WHITE, CX, 470, a, 'c')
    if s.get('subtitle'): text(base, s['subtitle'], F('Medium', 42), GRAY, CX, 556, a, 'c')
    base_y = 1180
    mx = max(b['hi'] for b in s['bars'])
    scale = 390 / mx
    d = ImageDraw.Draw(base)
    if a > 0: d.line((SL + 40, base_y, SR_ - 40, base_y), fill=(70, 70, 80), width=3)
    n = len(s['bars'])
    for i, b in enumerate(s['bars']):
        x = CX + (i - (n - 1) / 2) * 400
        st = 0.4 + i * 0.8
        g = prog(t, st, 0.8)
        if g <= 0: continue
        col = C(b.get('color', 'gray'))
        bw = 210
        hlo, hhi = b['lo'] * scale * g, b['hi'] * scale * g
        base.alpha_composite(rrect(bw, max(hhi, 2), 18, col + (90,)), dest=(int(x - bw / 2), int(base_y - hhi)))
        base.alpha_composite(rrect(bw, max(hlo, 2), 18, col + (255,)), dest=(int(x - bw / 2), int(base_y - hlo)))
        text(base, b['value'], F('ExtraBold', 62), WHITE, x, base_y - hhi - 92, prog(t, st + 0.6), 'c')
        text(base, b['label'], F('SemiBold', 42), GRAY, x, base_y + 26, g, 'c')
    if s.get('badge'):
        ba = prog(t, 2.2)
        f = F('ExtraBold', 48); bw = f.getlength(s['badge']) + 60
        paste(base, rrect(bw, 92, 46, A + (255,)), (SR_ - bw, 615), ba)
        text(base, s['badge'], f, WHITE, SR_ - bw / 2, 637, ba, 'c')

def sc_compare(base, t, s, A):
    a = prog(t, 0.0)
    text(base, s['label'], fit_font(s['label'], 'Bold', 52, CW), GRAY, CX, 475, a, 'c')
    la = prog(t, 0.3, 0.5); ra = prog(t, 0.9, 0.5); pa = prog(t, 1.3, 0.5)
    fl = fit_font(s['left']['num'], 'Black', 240, 320); fr = fit_font(s['right']['num'], 'Black', 240, 320)
    text(base, s['left']['num'], fl, WHITE, CX - 250, 590 + (240 - fl.size) * 0.7, la, 'c')
    text(base, '→', F('Bold', 150), GRAY, CX, 645, ra, 'c')
    gtext(base, s['right']['num'], fr, A, CX + 250, 590 + (240 - fr.size) * 0.7, pa, 'c', dy=(1 - pa) * -40)
    text(base, s['left']['cap'], F('Medium', 34), GRAY, CX - 250, 885, la, 'c')
    text(base, s['right']['cap'], F('Medium', 34), GRAY, CX + 250, 885, pa, 'c')
    if s.get('note'):
        ca = prog(t, 2.0); y = 965 + (1 - ca) * 30
        card(base, SL, y, CW, 190, 30, ca)
        text(base, s['note']['t1'], fit_font(s['note']['t1'], 'SemiBold', 42, CW - 60), GRAY, CX, y + 40, ca, 'c')
        text(base, s['note']['t2'], fit_font(s['note']['t2'], 'Bold', 50, CW - 60), WHITE, CX, y + 106, ca, 'c')

def sc_cta(base, t, s, A):
    a = prog(t, 0.0)
    text(base, s['q1'], fit_font(s['q1'], 'ExtraBold', 92, CW), WHITE, CX, 560, a, 'c', dy=(1 - a) * 30)
    gtext(base, s['q2'], fit_font(s['q2'], 'ExtraBold', 92, CW), A, CX, 672, a, 'c', dy=(1 - a) * 30)
    b = prog(t, 0.6)
    opts = s.get('options', [['BƏLİ', 'green'], ['XEYR', 'red']])
    for i, (lab, col) in enumerate(opts):
        x = CX - 395 + i * 430
        col = C(col)
        paste(base, rrect(360, 128, 64, col + (40,), outline=col + (230,), width=4), (x, 870 + (1 - b) * 30), b)
        text(base, lab, F('ExtraBold', 54), col, x + 180, 906 + (1 - b) * 30, b, 'c')
    c = prog(t, 1.2)
    text(base, s.get('line', 'Fikrini şərhdə yaz'), F('Bold', 50), WHITE, CX, 1070, c, 'c')
    gtext(base, s.get('handle', '@asifi4884'), F('ExtraBold', 58), A, CX, 1148, c, 'c')

TYPES = {'hook': (sc_hook, 4.2), 'cards': (sc_cards, 5.0), 'bignum': (sc_bignum, 4.2), 'stats': (sc_stats, 5.0),
         'bars': (sc_bars, 5.5), 'compare': (sc_compare, 5.0), 'cta': (sc_cta, 4.2)}
GLOWY = {'hook': 820, 'cards': 800, 'bignum': 760, 'stats': 760, 'bars': 900, 'compare': 760, 'cta': 800}

# ---------- audio ----------
LEAD = 0.3
def voice_key(cfg):
    """ElevenLabs key: env ELEVENLABS_KEY (GitHub Actions secret) or the spec's key_file. None = preview mode."""
    k = os.environ.get('ELEVENLABS_KEY', '').strip()
    if k: return k
    kf = cfg.get('key_file')
    if kf and os.path.exists(kf): return open(kf).read().strip()
    return None

def tts(text_, path, cfg):
    if os.path.exists(path): return
    key = voice_key(cfg)
    body = json.dumps({'text': text_, 'model_id': cfg.get('model', 'eleven_v4'), 'language_code': 'az'}).encode()
    req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{cfg['voice_id']}?output_format=mp3_44100_128",
                                 data=body, headers={'xi-api-key': key, 'Content-Type': 'application/json'})
    data = urllib.request.urlopen(req, timeout=120).read()
    open(path + '.part', 'wb').write(data); os.replace(path + '.part', path)

def adur(p):
    return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p],
                                capture_output=True, text=True).stdout)

def plan(spec, outdir):
    cfg = spec['voice']
    scenes = []
    for i, s in enumerate(spec['scenes']):
        say = ' '.join(s['say'])
        ap = os.path.join(outdir, 'tts_' + hashlib.sha1((cfg['voice_id'] + say).encode()).hexdigest()[:12] + '.mp3')
        if voice_key(cfg) or os.path.exists(ap):
            tts(say, ap, cfg); ad = adur(ap)
        else:  # preview (no key): estimate speech length, only for still-image checks
            ad = len(say) / 14.0
            if len(sys.argv) > 3 and sys.argv[3] != 'still':
                sys.exit('No ElevenLabs key (set ELEVENLABS_KEY): only "still" previews work without it')
        dur = max(TYPES[s['type']][1], LEAD + ad + 0.55)
        cs = [c for p in s['say'] for c in sub_chunks(p)]
        tot = sum(len(c) for c in cs); acc = 0; sch = []
        for c in cs:
            sch.append((LEAD + ad * acc / tot, c)); acc += len(c)
        # spread card reveals across the narration
        if s['type'] == 'cards':
            s['_step'] = clamp((ad * 0.75) / max(len(s['items']), 1), 0.55, 2.5)
        scenes.append({'s': s, 'dur': dur, 'audio': ap, 'sched': sch})
    return scenes

def frame(spec, scenes, idx, t):
    sc = scenes[idx]; s = sc['s']
    A = C(s.get('accent', spec.get('accent', 'orange')))
    gt = sum(x['dur'] for x in scenes[:idx]) + t
    total = sum(x['dur'] for x in scenes)
    STYLE['glass'] = spec.get('style') == 'glass'
    STYLE['idx'], STYLE['n'] = idx, len(scenes)
    if STYLE['glass']:
        bg = aurora(gt, C(spec.get('accent', 'blue')))
        STYLE['blur'] = blurred(bg)
    else:
        bg = glow_bg(A, GLOWY[s['type']])
    base = bg.copy()
    chrome(base, gt, total, spec, s.get('source'), C(spec.get('accent', 'orange')))
    TYPES[s['type']][0](base, t, s, A)
    if s['type'] != 'hook': draw_sub(base, sc['sched'], t)
    k = min(clamp(t / 0.2), clamp((sc['dur'] - t) / 0.2)) if idx > 0 else clamp((sc['dur'] - t) / 0.2)
    if k < 1: base = Image.blend(bg, base, k)
    return base.convert('RGB')

def render_scene(spec, scenes, idx, out):
    dur = scenes[idx]['dur']; n = int(round(dur * FPS))
    tmp = out[:-4] + '.part.mp4'
    p = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}',
                          '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18',
                          '-pix_fmt', 'yuv420p', tmp], stdin=subprocess.PIPE)
    for i in range(n): p.stdin.write(frame(spec, scenes, idx, i / FPS).tobytes())
    p.stdin.close()
    if p.wait() != 0: sys.exit(1)
    os.replace(tmp, out)

if __name__ == '__main__':
    spec = json.load(open(sys.argv[1])); outdir = sys.argv[2]
    os.makedirs(outdir, exist_ok=True)
    scenes = plan(spec, outdir)
    if len(sys.argv) > 3 and sys.argv[3] == 'still':
        frame(spec, scenes, int(sys.argv[4]), float(sys.argv[5])).save(sys.argv[6]); sys.exit()
    if len(sys.argv) > 3 and sys.argv[3] == 'scene':
        render_scene(spec, scenes, int(sys.argv[4]), os.path.join(outdir, f'v{sys.argv[4]}.mp4')); sys.exit()
    if len(sys.argv) > 3 and sys.argv[3] == 'info':
        print(json.dumps([{'dur': x['dur'], 'audio': x['audio']} for x in scenes])); sys.exit()
