import json,os,urllib.request,urllib.error,base64,hashlib
K=os.environ['KEY']; os.makedirs('blok/out',exist_ok=True); J=json.load(open('blok/job.json'))
def call(u,body=None):
    q=urllib.request.Request('https://api.elevenlabs.io'+u,data=json.dumps(body).encode() if body is not None else None,headers={'xi-api-key':K,'Content-Type':'application/json'})
    try: return json.loads(urllib.request.urlopen(q,timeout=120).read())
    except urllib.error.HTTPError as e: return {'ERR':e.code,'msg':e.read().decode()[:400]}
def credits():
    d=call('/v1/user/subscription'); return {k:d.get(k) for k in('tier','character_count','character_limit','voice_slots_used','voice_limit','ERR','msg')}
def scribe(i):   # second listener: ElevenLabs speech recognition
    p=f'blok/out/{i}.mp3'
    if not os.path.exists(p): return None
    B='----blok'; f=lambda n,v:f'--{B}\r\nContent-Disposition: form-data; name="{n}"\r\n\r\n{v}\r\n'.encode()
    d=f('model_id',J.get('stt_model','scribe_v2'))+f('language_code','aze')+f('tag_audio_events','false')+f'--{B}\r\nContent-Disposition: form-data; name="file"; filename="a.mp3"\r\nContent-Type: audio/mpeg\r\n\r\n'.encode()+open(p,'rb').read()+f'\r\n--{B}--\r\n'.encode()
    q=urllib.request.Request('https://api.elevenlabs.io/v1/speech-to-text',data=d,headers={'xi-api-key':K,'Content-Type':f'multipart/form-data; boundary={B}'})
    try: return json.loads(urllib.request.urlopen(q,timeout=120).read()).get('text')
    except urllib.error.HTTPError as e: return {'ERR':e.code,'msg':e.read().decode()[:300]}
R={'before':credits()}
if J['mode']=='list':
    v=call('/v1/voices'); R['mine']=[{k:x.get(k) for k in('voice_id','name','category','labels','description')} for x in v.get('voices',[])] or v
    for q in J['queries']:
        s=call('/v1/shared-voices?page_size=60&'+q); R[q]=[{k:x.get(k) for k in('voice_id','public_owner_id','name','gender','age','accent','language','descriptive','use_case','description','free_users_allowed','rate','cloned_by_count')} for x in s.get('voices',[])] or s
elif J['mode']=='stt': pass
else:
    R['lines']={}
    for l in J['lines']:
        if J['mode']=='check': break
        # cache: same text+voice+model+settings => reuse the saved mp3 instead of paying for it again
        k=hashlib.sha256(json.dumps([J['model'],l['voice'],l['text'],l.get('settings')],sort_keys=True,ensure_ascii=False).encode()).hexdigest()
        mp,kf,af=f"blok/out/{l['id']}.mp3",f"blok/out/{l['id']}.key",f"blok/out/{l['id']}.align.json"
        if os.path.exists(mp) and os.path.exists(kf) and os.path.exists(af) and open(kf).read().strip()==k:
            R['lines'][l['id']]=json.load(open(af)); R.setdefault('cached',[]).append(l['id']); continue
        b={'text':l['text'],'model_id':J['model'],'language_code':'az'}
        if l.get('settings'): b['voice_settings']=l['settings']
        d=call(f"/v1/text-to-speech/{l['voice']}/with-timestamps?output_format=mp3_44100_128",b)
        if 'audio_base64' not in d and l['voice'] not in R.setdefault('added',{}):
            print('direct use failed',d); R['added'][l['voice']]=call(f"/v1/voices/add/{l['owner']}/{l['voice']}",{'new_name':'Bizim Blok - '+l['vname'][:40]}); print(R['added'])
            d=call(f"/v1/text-to-speech/{l['voice']}/with-timestamps?output_format=mp3_44100_128",b)
        if 'audio_base64' in d:
            open(mp,'wb').write(base64.b64decode(d['audio_base64'])); R['lines'][l['id']]=d.get('alignment')
            json.dump(R['lines'][l['id']],open(af,'w',encoding='utf-8'),ensure_ascii=False); open(kf,'w').write(k)
            R.setdefault('generated',[]).append(l['id'])
        else: R['lines'][l['id']]=d; print(l['id'],d)
    R['after']=credits()
ids=J.get('stt') or [l['id'] for l in J.get('lines',[])]
if J['mode'] in('tts','stt') and ids: json.dump({i:scribe(i) for i in ids},open(f"blok/out/scribe_{J['name']}.json",'w'),ensure_ascii=False,indent=1)
R['after']=credits()
json.dump(R,open(f"blok/out/{J['name']}.json",'w'),ensure_ascii=False,indent=1); print(R['before'],R['after'])
