"""Run by GitHub Actions for every jobs/*.json: render the video, publish it to v/, update manifest.json.

job JSON: {"file": "v/YYYYMMDD-<slot>-<slug>.mp4", "date": "YYYY-MM-DD", "slot": "am"|"pm",
           "topic": "<one line, Azerbaijani, with source>", "spec": {<render spec, see SPEC.md>}}
The ElevenLabs key comes from the ELEVENLABS_KEY secret (environment), never from the repo.
"""
import json, os, re, shutil, subprocess, sys, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TOOL = os.path.join(ROOT, 'tool')


def run(job_path):
    job = json.load(open(job_path))
    f = job['file']
    if not re.fullmatch(r'v/\d{8}-(am|pm|noon|tip|sample|ep)-[a-z0-9-]+\.mp4', f):
        sys.exit(f'bad file name: {f}')
    work = os.path.join('/tmp', 'build-' + os.path.basename(job_path)[:-5])
    os.makedirs(work, exist_ok=True)
    spec = job['spec']
    spec.setdefault('voice', {}).pop('key_file', None)
    sp = os.path.join(work, 'spec.json')
    json.dump(spec, open(sp, 'w'), ensure_ascii=False)
    out = os.path.join(work, 'out')
    final = os.path.join(work, 'final.mp4')
    if spec.get('engine') in ('remotion', 'slides', 'events'):
        subprocess.run(['python3', os.path.join(ROOT, 'remotion', 'render.py'), sp, out, final, os.path.join(ROOT, 'manifest.json')], check=True)
    elif spec.get('engine') == '3d':
        subprocess.run(['bash', os.path.join(ROOT, 'tool3d', 'build3d.sh'), sp, out, final], check=True)
    else:
        subprocess.run(['bash', os.path.join(TOOL, 'build.sh'), sp, out, final], check=True)
    shutil.copy(final, os.path.join(ROOT, f))
    # cover for checking: previews/<name>.png (overwritten, last 7 days kept)
    os.makedirs(os.path.join(ROOT, 'previews'), exist_ok=True)
    shutil.copy(final[:-4] + '_cover.png', os.path.join(ROOT, 'previews', os.path.basename(f)[:-4] + '.png'))

    mp = os.path.join(ROOT, 'manifest.json')
    m = json.load(open(mp))
    vids = [v for v in m['videos'] if v.get('file') != f]
    entry = {'file': f, 'date': job['date'], 'slot': job['slot'], 'topic': job['topic']}
    cj = final[:-4] + '_cover.json'
    if os.path.exists(cj):  # remotion engine: remember the cover layout/palette so the next videos pick different ones
        entry['cover'] = json.load(open(cj))
    vids.append(entry)
    # drop videos older than 7 days (keep topic lines), keep last 60 entries
    cutoff = (datetime.date.fromisoformat(job['date']) - datetime.timedelta(days=7)).isoformat()
    for v in vids:
        if v.get('file') and v['date'] < cutoff:
            for p in (v['file'], 'previews/' + os.path.basename(v['file'])[:-4] + '.png'):
                if os.path.exists(os.path.join(ROOT, p)):
                    subprocess.run(['git', 'rm', '-q', p], cwd=ROOT, check=True)
            v['file'] = None
    m['videos'] = vids[-60:]
    json.dump(m, open(mp, 'w'), ensure_ascii=False, indent=1)
    subprocess.run(['git', 'rm', '-q', job_path], cwd=ROOT, check=True)
    print('published', f)


if __name__ == '__main__':
    for p in sys.argv[1:]:
        run(p)
