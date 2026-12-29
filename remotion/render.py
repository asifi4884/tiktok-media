"""Remotion engine driver (engine "remotion"): ElevenLabs voice + timing -> Remotion video -> voice/music/sfx mix -> cover.
usage:
  render.py spec.json outdir final.mp4 [manifest.json]   full build (needs ELEVENLABS_KEY); writes final.mp4,
                                                          final_cover.png and final_cover.json ({variant, palette})
  render.py spec.json outdir --props                      only write outdir/props.json (speech length estimated without a key)
  render.py spec.json outdir --still out.png [frame]      one still (default: the cover frame), no key needed
The cover (hook layout 0-4 + palette 0-5) is picked so it differs from the last videos in manifest.json.
"""
import sys, os, json, math, hashlib, random, subprocess, shutil, urllib.request, base64

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(ROOT, 'tool'))
import render as R2  # tts(), adur(), voice_key()

FPS = 30
LEAD = 0.25
MIN = {'hook': 3.4, 'device': 3.6, 'teardown': 4.2, 'timeline': 4.0, 'bignum': 3.4, 'checks': 4.0, 'versus': 3.8, 'surprise': 3.6, 'engage': 4.8, 'slide': 2.8, 'cover': 3.6, 'event': 3.4, 'feature': 4.2, 'cta': 5.2}
N_VARIANTS, N_PALETTES = 5, 6


def tts_ts(text_, path, cfg):
    """ElevenLabs with word timing: writes path (mp3) and path + '.json' (start second of every word)."""
    if os.path.exists(path) and os.path.exists(path + '.json'): return
    body = json.dumps({'text': text_, 'model_id': cfg.get('model', 'eleven_v4'), 'language_code': 'az'}).encode()
    req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{cfg['voice_id']}/with-timestamps?output_format=mp3_44100_128",
                                 data=body, headers={'xi-api-key': R2.voice_key(cfg), 'Content-Type': 'application/json'})
    d = json.loads(urllib.request.urlopen(req, timeout=120).read())
    open(path + '.part', 'wb').write(base64.b64decode(d['audio_base64'])); os.replace(path + '.part', path)
    al = d.get('alignment') or {}
    chars, starts = al.get('characters') or [], al.get('character_start_times_seconds') or []
    words, prev = [], ' '
    for ch, st in zip(chars, starts):
        if not ch.isspace() and prev.isspace(): words.append(round(st, 3))
        prev = ch
    json.dump(words, open(path + '.json', 'w'))


def word_starts(say, ap):
    """Word start seconds from the timing file, or None (captions then fall back to the estimate)."""
    try:
        w = json.load(open(ap + '.json'))
        return w if len(w) == len(say.split()) else None
    except Exception:
        return None


def plan(spec, outdir, need_audio):
    cfg = spec['voice']; tim = []
    for s in spec['scenes']:
        say = s['say'] if isinstance(s['say'], str) else ' '.join(s['say'])
        s['say'] = say
        ap = os.path.join(outdir, 'tts_' + hashlib.sha1((cfg['voice_id'] + say).encode()).hexdigest()[:12] + '.mp3')
        if R2.voice_key(cfg) or os.path.exists(ap):
            if R2.voice_key(cfg):
                try: tts_ts(say, ap, cfg)
                except Exception as e: print('timestamps failed, plain voice:', e); R2.tts(say, ap, cfg)
            ad = R2.adur(ap)
        else:
            if need_audio: sys.exit('No ElevenLabs key (set ELEVENLABS_KEY): only stills/props work without it')
            ad = len(say) / 15.0; ap = None
        dur = max(MIN.get(s['type'], 3.8), LEAD + ad + 0.35)
        tim.append({'frames': int(math.ceil(dur * FPS)), 'lead': LEAD, 'ad': ad, 'audio': ap, 'dur': dur, 'words': word_starts(say, ap) if ap else None})
    return tim


def pick_cover(spec, manifest):
    if isinstance(spec.get('cover'), dict):
        c = spec['cover']; return {'variant': int(c.get('variant', 0)) % N_VARIANTS, 'palette': int(c.get('palette', 0)) % N_PALETTES}
    recent = []
    if manifest and os.path.exists(manifest):
        recent = [v['cover'] for v in json.load(open(manifest)).get('videos', []) if isinstance(v.get('cover'), dict)]
    seed = hashlib.sha1(json.dumps(spec['scenes'][0], ensure_ascii=False).encode()).hexdigest()
    rng = random.Random(seed)
    used_v = {c['variant'] for c in recent[-3:]}; used_p = {c['palette'] for c in recent[-2:]}
    vs = [v for v in range(N_VARIANTS) if v not in used_v] or list(range(N_VARIANTS))
    ps = [p for p in range(N_PALETTES) if p not in used_p] or list(range(N_PALETTES))
    return {'variant': rng.choice(vs), 'palette': rng.choice(ps)}


def chrome():
    for p in (os.environ.get('CHROME_PATH'), '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'):
        if p and os.path.exists(p): return ['--browser-executable', p]
    return []


def is3d(spec):
    return any(s.get('type') == 'teardown' or s.get('real3d') for s in spec['scenes'])


def flat(spec):
    """The same spec without 3D scenes (used when a 3D render fails, so the daily video is still published)."""
    for s in spec['scenes']:
        s.pop('real3d', None)
        if s.get('type') == 'teardown': s['type'] = 'device'; s.setdefault('device', 'phone')
    return spec


def npx(*args):
    subprocess.run(['npx', 'remotion', *args, *chrome(), '--log=error'], cwd=HERE, check=True)


def main():
    spec = json.load(open(sys.argv[1])); outdir = os.path.abspath(sys.argv[2]); mode = sys.argv[3]
    os.makedirs(outdir, exist_ok=True)
    full = not mode.startswith('--')
    manifest = sys.argv[4] if full and len(sys.argv) > 4 else os.path.join(ROOT, 'manifest.json')
    tim = plan(spec, outdir, need_audio=full)
    T = [{k: t[k] for k in ('frames', 'lead', 'ad', 'words')} for t in tim]
    if spec.get('engine') == 'slides':  # EventPulse: animate ready-made 9:16 slides (see eventpulse/video_job.py)
        comp, cover = 'Slides', None
        tag = 'job-' + hashlib.sha1(outdir.encode()).hexdigest()[:8]
        pub = os.path.join(HERE, 'public', tag); os.makedirs(pub, exist_ok=True)
        imgs = []
        for i, s in enumerate(spec['scenes']):
            dst = os.path.join(pub, f'{i:02d}.jpg')
            if s['img'].startswith('http'):
                req = urllib.request.Request(s['img'], headers={'User-Agent': 'Mozilla/5.0 tiktok-media renderer'})
                open(dst, 'wb').write(urllib.request.urlopen(req, timeout=60).read())
            else:
                shutil.copy(s['img'], dst)
            imgs.append(f'{tag}/{i:02d}.jpg')
        props = {'images': imgs, 'tim': T, 'accent': spec.get('accent', '#7c5cff')}
        cover_frame = 20
    elif spec.get('engine') == 'events':  # EventPulse: video built from event data (see eventpulse/video_job.py)
        comp, cover = 'Events', None
        props = {'spec': spec, 'tim': T}
        cover_frame = 45
    else:
        comp, cover = 'News', pick_cover(spec, manifest)
        props = {'spec': spec, 'tim': T, 'cover': cover}
        cover_frame = int(spec.get('cover_time', 1.5) * FPS)
    pp = os.path.join(outdir, 'props.json')
    json.dump(props, open(pp, 'w'), ensure_ascii=False)
    if mode == '--props':
        print(pp, json.dumps(cover), 'frames:', [t['frames'] for t in T]); return
    if mode == '--still':
        fr = sys.argv[5] if len(sys.argv) > 5 else str(cover_frame)
        npx('still', comp, os.path.abspath(sys.argv[4]), f'--props={pp}', f'--frame={fr}', *(['--gl=swangle'] if comp == 'News' and is3d(spec) else [])); return

    final = os.path.abspath(mode); out = outdir
    rargs = ('render', comp, f'{out}/vj.mp4', f'--props={pp}', '--codec=h264', '--crf=18', '--x264-preset=veryfast', f'--concurrency={os.cpu_count() or 2}')
    gl = ['--gl=swangle'] if comp == 'News' and is3d(spec) else []  # only 3D videos need software WebGL
    try:
        npx(*rargs, *gl)
    except subprocess.CalledProcessError:
        if not gl: raise
        print('3D render failed, rendering the same video without 3D'); gl = []
        flat(spec); json.dump(props, open(pp, 'w'), ensure_ascii=False); npx(*rargs)
    # voice: each scene's speech starts LEAD s into its scene, padded to the scene length
    lst = []
    for i, t in enumerate(tim):
        w = f'{out}/w{i}.wav'
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', t['audio'], '-af', f'adelay={int(LEAD * 1000)},apad', '-t', str(t['frames'] / FPS),
                        '-ar', '44100', '-ac', '1', w], check=True)
        lst.append(f"file '{w}'\n")
    open(f'{out}/alist.txt', 'w').write(''.join(lst))
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', f'{out}/alist.txt', '-c', 'copy', f'{out}/voice.wav'], check=True)
    tot = sum(t['frames'] for t in tim) / FPS
    subprocess.run(['python3', os.path.join(ROOT, 'tool', 'music.py'), f'{out}/bed.wav', str(tot + 1)], check=True, stdout=subprocess.DEVNULL)
    subprocess.run(['python3', os.path.join(ROOT, 'tool', 'sfx.py'), f'{out}/sfx.wav', *[str(t['frames'] / FPS) for t in tim]], check=True)
    fc = ("[0:a]aformat=channel_layouts=stereo,asplit=2[v1][v2];[1:a]volume=0.07[m];[m][v2]sidechaincompress=threshold=0.02:ratio=6:attack=30:release=500[md];"
          f"[2:a]volume=0.14[fx];[v1][md][fx]amix=inputs=3:duration=first:normalize=0,afade=t=out:st={tot - 1.0}:d=1.0,loudnorm=I=-14:TP=-1.5:LRA=11[a]")
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'{out}/voice.wav', '-i', f'{out}/bed.wav', '-i', f'{out}/sfx.wav', '-filter_complex', fc,
                    '-map', '[a]', '-ar', '44100', f'{out}/mix.wav'], check=True)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'{out}/vj.mp4', '-i', f'{out}/mix.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'copy',
                    '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', final + '.part.mp4'], check=True)
    os.replace(final + '.part.mp4', final)
    npx('still', comp, final[:-4] + '_cover.png', f'--props={pp}', f'--frame={cover_frame}', *gl)
    if cover:
        json.dump(cover, open(final[:-4] + '_cover.json', 'w'))
    print('done', final, json.dumps(cover))


if __name__ == '__main__':
    main()
