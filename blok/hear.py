import json,os,whisper
# transcript + accent: which language the clip sounds like (az/tr high = native, ru/en/uk high = foreign accent)
J=json.load(open('blok/job.json')); w=whisper.load_model('medium'); H={}; A={}
for l in J.get('lines',[])+[dict(id=i,text='') for i in J.get('also',[])]:
    p=f"blok/out/{l['id']}.mp3"
    if not os.path.exists(p): continue
    H[l['id']]=[l['text'],w.transcribe(p,language='az',fp16=False)['text']]
    m=whisper.log_mel_spectrogram(whisper.pad_or_trim(whisper.load_audio(p)),n_mels=w.dims.n_mels).to(w.device)
    q=w.detect_language(m)[1]; A[l['id']]={k:round(v,2) for k,v in sorted(q.items(),key=lambda x:-x[1])[:4]}
json.dump(H,open(f"blok/out/heard_{J['name']}.json",'w'),ensure_ascii=False,indent=1)
json.dump(A,open(f"blok/out/accent_{J['name']}.json",'w'),ensure_ascii=False)
