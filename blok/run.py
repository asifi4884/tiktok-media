import json,os,urllib.request,urllib.error,base64
K=os.environ['KEY']; os.makedirs('blok/out',exist_ok=True); J=json.load(open('blok/job.json'))
def call(u,body=None):
    q=urllib.request.Request('https://api.elevenlabs.io'+u,data=json.dumps(body).encode() if body is not None else None,headers={'xi-api-key':K,'Content-Type':'application/json'})
    try: return json.loads(urllib.request.urlopen(q,timeout=120).read())
    except urllib.error.HTTPError as e: return {'ERR':e.code,'msg':e.read().decode()[:400]}
def credits():
    d=call('/v1/user/subscription'); return {k:d.get(k) for k in('tier','character_count','character_limit','voice_slots_used','voice_limit','ERR','msg')}
R={'before':credits()}
if J['mode']=='list':
    v=call('/v1/voices'); R['mine']=[{k:x.get(k) for k in('voice_id','name','category','labels','description')} for x in v.get('voices',[])] or v
    for q in J['queries']:
        s=call('/v1/shared-voices?page_size=60&'+q); R[q]=[{k:x.get(k) for k in('voice_id','public_owner_id','name','gender','age','accent','language','descriptive','use_case','description','free_users_allowed','rate','cloned_by_count')} for x in s.get('voices',[])] or s
else:
    R['lines']={}
    for l in J['lines']:
        if J['mode']=='check': break
        b={'text':l['text'],'model_id':J['model'],'language_code':'az'}
        if l.get('settings'): b['voice_settings']=l['settings']
        d=call(f"/v1/text-to-speech/{l['voice']}/with-timestamps?output_format=mp3_44100_128",b)
        if 'audio_base64' not in d and l['voice'] not in R.setdefault('added',{}):
            print('direct use failed',d); R['added'][l['voice']]=call(f"/v1/voices/add/{l['owner']}/{l['voice']}",{'new_name':'Bizim Blok - '+l['vname'][:40]}); print(R['added'])
            d=call(f"/v1/text-to-speech/{l['voice']}/with-timestamps?output_format=mp3_44100_128",b)
        if 'audio_base64' in d:
            open(f"blok/out/{l['id']}.mp3",'wb').write(base64.b64decode(d['audio_base64'])); R['lines'][l['id']]=d.get('alignment')
        else: R['lines'][l['id']]=d; print(l['id'],d)
    R['after']=credits()
    try:
        from faster_whisper import WhisperModel
        w=WhisperModel('medium',device='cpu',compute_type='int8'); R['heard']={}
        for l in J['lines']:
            p=f"blok/out/{l['id']}.mp3"
            if os.path.exists(p): R['heard'][l['id']]=' '.join(x.text for x in w.transcribe(p,language='az')[0])
    except Exception as e: R['heard']=str(e)
R['after']=credits()
json.dump(R,open(f"blok/out/{J['name']}.json",'w'),ensure_ascii=False,indent=1); print(R['before'],R['after'])
