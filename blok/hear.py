import json,os,whisper
J=json.load(open('blok/job.json')); w=whisper.load_model('medium'); H={}
for l in J.get('lines',[]):
    p=f"blok/out/{l['id']}.mp3"
    if os.path.exists(p): H[l['id']]=[l['text'],w.transcribe(p,language='az',fp16=False)['text']]
json.dump(H,open(f"blok/out/heard_{J['name']}.json",'w'),ensure_ascii=False,indent=1)
