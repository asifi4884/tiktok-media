import json,os,subprocess,sys
# 1) phones: a model that writes down SOUNDS (IPA), not words, so a "c" said as "k" cannot hide  2) a bigger recogniser as second listener
J=json.load(open('blok/job.json')); IDS=J.get('stt') or [l['id'] for l in J.get('lines',[])]
def listen():
    subprocess.run([sys.executable,'-m','pip','install','-q','transformers','faster-whisper'],check=True)
    import torch,numpy as np
    from huggingface_hub import hf_hub_download
    from transformers import Wav2Vec2ForCTC
    n='facebook/wav2vec2-xlsr-53-espeak-cv-ft'; m=Wav2Vec2ForCTC.from_pretrained(n).eval(); V={v:k for k,v in json.load(open(hf_hub_download(n,'vocab.json'))).items()}
    P={}
    for i in IDS:
        f=f'blok/out/{i}.mp3'
        if not os.path.exists(f): continue
        x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar','16000','-f','f32le','-'],capture_output=True,check=True).stdout,np.float32); x=(x-x.mean())/(x.std()+1e-7)
        with torch.no_grad(): y=m(torch.tensor(x)[None]).logits[0].softmax(-1)
        o=[];last=None
        for t,(q,k) in enumerate(zip(*y.max(-1))):
            k=int(k)
            if k!=last and not V[k].startswith('<'): o.append([V[k],round(t*.02,2),round(float(q),2)])
            last=k
        P[i]=o
    json.dump(P,open(f"blok/out/phones_{J['name']}.json",'w'),ensure_ascii=False); print('phones',len(P)); del m
    from faster_whisper import WhisperModel
    w=WhisperModel('large-v3',device='cpu',compute_type='int8'); L={}
    for i in P:
        L[i]=' '.join(s.text for s in w.transcribe(f'blok/out/{i}.mp3',language='az',beam_size=3)[0]).strip()
        json.dump(L,open(f"blok/out/large_{J['name']}.json",'w'),ensure_ascii=False,indent=1)
try: listen()
except Exception as e: print('listen failed',repr(e))
if J['mode']=='stt': sys.exit()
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
