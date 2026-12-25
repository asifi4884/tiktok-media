"""3D/motion renderer driver: voice (ElevenLabs) + timing, then frames from headless Chrome (tool3d/index.html).
usage:
  render3d.py spec.json outdir info                      -> JSON [{dur, audio}] per scene
  render3d.py spec.json outdir still T out.png           -> one frame at global time T
  render3d.py spec.json outdir video out.mp4 [workers]   -> silent video (1080x1920, 30 fps)
Without an ElevenLabs key (env ELEVENLABS_KEY), speech length is estimated: fine for stills, not for video.
"""
import sys, os, json, hashlib, subprocess, threading, functools, http.server, socketserver, math
from concurrent.futures import ProcessPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'tool'))
import render as R2  # reuse tts(), adur(), voice_key()

FPS, W, H = 30, 1080, 1920
LEAD = 0.25
MIN = {'hook': 3.2, 'cards': 4.0, 'bignum': 3.4, 'stats': 4.0, 'bars': 4.5, 'compare': 4.2, 'cta': 3.6, 'phone3d': 4.0, 'engage': 4.6, 'timeline': 4.5, 'checks': 4.5}


def plan(spec, outdir, need_audio):
    cfg = spec['voice']; tim = []; start = 0.0
    for s in spec['scenes']:
        say = ' '.join(s['say'])
        ap = os.path.join(outdir, 'tts_' + hashlib.sha1((cfg['voice_id'] + say).encode()).hexdigest()[:12] + '.mp3')
        if R2.voice_key(cfg) or os.path.exists(ap):
            R2.tts(say, ap, cfg); ad = R2.adur(ap)
        else:
            if need_audio: sys.exit('No ElevenLabs key (set ELEVENLABS_KEY): only stills work without it')
            ad = len(say) / 15.0; ap = None
        dur = max(MIN.get(s['type'], 4.0), LEAD + ad + 0.35)
        tim.append({'start': start, 'dur': dur, 'lead': LEAD, 'ad': ad, 'audio': ap})
        start += dur
    return tim


def serve():
    h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=HERE)
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    h = functools.partial(Q, directory=HERE)
    srv = socketserver.TCPServer(('127.0.0.1', 0), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv.server_address[1]


def chrome_path():
    for p in (os.environ.get('CHROME_PATH'), '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'):
        if p and os.path.exists(p): return p
    return None


def open_page(pw, spec, tim, port):
    args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
            '--disable-dev-shm-usage', '--font-render-hinting=none']
    exe = chrome_path()
    br = pw.chromium.launch(executable_path=exe, args=args) if exe else pw.chromium.launch(args=args)
    pg = br.new_page(viewport={'width': W, 'height': H}, device_scale_factor=1)
    pg.add_init_script(f'window.__SPEC={json.dumps(spec, ensure_ascii=False)};window.__TIM={json.dumps(tim)};')
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f'http://127.0.0.1:{port}/index.html')
    pg.wait_for_function('window.__ready !== undefined', timeout=60000)
    pg.evaluate('window.__ready')
    if errs: raise RuntimeError('page error: ' + errs[0])
    return br, pg


def render_range(spec, tim, a, b, out):
    from playwright.sync_api import sync_playwright
    port = serve()
    with sync_playwright() as pw:
        br, pg = open_page(pw, spec, tim, port)
        ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', str(FPS), '-c:v', 'mjpeg',
                               '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', out],
                              stdin=subprocess.PIPE)
        for f in range(a, b):
            pg.evaluate(f'window.renderAt({f / FPS})')
            ff.stdin.write(pg.screenshot(type='jpeg', quality=93))
        ff.stdin.close(); br.close()
        if ff.wait() != 0: raise RuntimeError('ffmpeg failed')
    return out


def main():
    spec = json.load(open(sys.argv[1])); outdir = sys.argv[2]; mode = sys.argv[3]
    os.makedirs(outdir, exist_ok=True)
    tim = plan(spec, outdir, need_audio=(mode == 'video'))
    if mode == 'info':
        print(json.dumps([{'dur': x['dur'], 'audio': x['audio']} for x in tim])); return
    if mode == 'still':
        from playwright.sync_api import sync_playwright
        port = serve()
        with sync_playwright() as pw:
            br, pg = open_page(pw, spec, tim, port)
            for k in range(4, len(sys.argv) - 1, 2):
                pg.evaluate(f'window.renderAt({float(sys.argv[k])})')
                pg.screenshot(path=sys.argv[k + 1])
            br.close()
        return
    if mode == 'video':
        out = sys.argv[4]; nw = int(sys.argv[5]) if len(sys.argv) > 5 else max(1, os.cpu_count() or 1)
        n = int(math.ceil(sum(x['dur'] for x in tim) * FPS))
        cuts = [round(n * k / nw) for k in range(nw + 1)]
        parts = [os.path.join(outdir, f'part{k}.mp4') for k in range(nw)]
        with ProcessPoolExecutor(nw) as ex:
            list(ex.map(render_range, [spec] * nw, [tim] * nw, cuts[:-1], cuts[1:], parts))
        lst = os.path.join(outdir, 'parts.txt')
        open(lst, 'w').write(''.join(f"file '{os.path.abspath(p)}'\n" for p in parts))
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', out], check=True)


if __name__ == '__main__':
    main()
