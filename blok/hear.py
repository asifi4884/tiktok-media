import json,os,whisper
# transcript of the new lines + accent of all: which language the clip sounds like (az/tr high = native, ru/uk/en high = foreign accent)
J=json.load(open('blok/job.json')); w=whisper.load_model('medium'); H={}; A={}; new=[l['id'] for l in J.get('lines',[])]
save=lambda:[json.dump(D,open(f"blok/out/{n}_{J['name']}.json",'w'),ensure_ascii=False,indent=1) for n,D in(('heard',H),('accent',A))]
for l in J.get('lines',[]):
    p=f"blok/out/{l['id']}.mp3"
    if os.path.exists(p): H[l['id']]=[l['text'],w.transcribe(p,language='az',fp16=False)['text']]
save()
for i in new+J.get('also',[]):
    p=f"blok/out/{i}.mp3"
    if not os.path.exists(p): continue
    m=whisper.log_mel_spectrogram(whisper.pad_or_trim(whisper.load_audio(p)),n_mels=w.dims.n_mels).to(w.device)
    q=w.detect_language(m)[1]; A[i]={k:round(v,2) for k,v in sorted(q.items(),key=lambda x:-x[1])[:4]}; save()
