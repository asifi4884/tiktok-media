#!/usr/bin/env python3
"""Bizim Blok studio.  python3 blok/studio/make.py <cmd> <ep.json> [...]   (see SPEC.md)
 check  - text safety + structure check          job    - write blok/job.json (voice lines not made yet)
 build  - timeline from the voices               stills - one picture per beat -> grid.png (or: stills ep t1 t2 ..)
 render - full.mp4, story.mp4, cover.png         all    - build + render"""
import sys,os,json,re,hashlib,glob,subprocess,wave,unicodedata
import numpy as np
from scipy.signal import lfilter,butter
H=os.path.dirname(os.path.abspath(__file__)); BLOK=os.path.dirname(H); SR=44100
CMD,EPF=sys.argv[1],os.path.abspath(sys.argv[2]); EP=json.load(open(EPF)); W=os.environ.get('BLOK_WORK') or f"/tmp/blok_{EP['id']}"; os.makedirs(W,exist_ok=True)
VO=json.load(open(f'{H}/voices.json'))
# ---- text safety -----------------------------------------------------------
BAD=r"""siyas|prezident|hökum|nazir\b|nazirl|deputat|partiya|seçki|millət vəkil|müxalif|iqtidar|parlament|müharib|cəbhə|erməni|qarabağ|düşmən|terror|silah|bomba|tüfəng|güllə|əsgər|ordu\b|polis|məhkəmə|həbs|türmə|rüşvət|korrups|məmur|devalvas|inflyas|manatın məzənnə
|allah|vallah|billah|quran|peyğəmbər|namaz|azan\b|oruc|iftar|imam|məscid|molla|axund|kilsə|xaç\b|şəhid
|araq\b|arağ|pivə|şərab|viski|konyak|sərxoş|içki|siqaret|qəlyan|narkot|qumar|mərc\b|kazino|bukmeyker|lotereya
|axmaq|gic\b|gicb|səfeh|sarsaq|eşşək|heyvan oğlu|köpək|küçük|it oğlu|donuz|lənət|cəhənnəm|zibil|şərəfsiz|namussuz|alçaq|əclaf|qəhbə|fahişə|götver|sik\w*|poxu?\b|peysər|oğraş|dəyyus|qoduq|gijdıllaq
|intihar|özünü öldür|öldürərəm|qan tök|döyərəm|zorla|seks|çılpaq|kök arvad|şikəst|kor\b|keçəl\b|xəstəxana ölü"""
BAD=re.compile(r'\b(?:'+'|'.join(x for x in BAD.replace('\n','').split('|') if x)+')',re.I)
low=lambda s:s.replace('İ','i').replace('I','ı').lower()
def texts():
    for si,s in enumerate(EP['scenes']):
        for bi,b in enumerate(s['beats']):
            for k in('say','stamp'):
                v=b.get(k); v=v if isinstance(v,list) else [v] if v else []
                for x in v: yield f's{si+1}b{bi+1}.{k}',x
            c=b.get('card') or {}
            for x in [c.get('title'),c.get('text')]+[y for r in (c.get('rows') or c.get('steps') or []) for y in r[:2]]:
                if x: yield f's{si+1}b{bi+1}.card',str(x)
        for d in [s.get('props') or {}]+[b.get('props') or {} for b in s['beats']]:
            for p in d.values():
                if p and p.get('text'): yield f's{si+1}.prop',p['text']
    yield 'end.say',EP['end']['say']; yield 'caption',EP['caption']; yield 'hook',EP.get('hook','')
    for x in EP['end']['ask']+EP['cover']['title']: yield 'title',x
def check():
    bad=[(w,x,m.group()) for w,x in texts() for m in [BAD.search(low(x))] if m]
    err=[]
    for w,x in texts():
        if re.search(r'[wW]\b',x) or re.search('[а-яА-Я]',x): err.append((w,x,'latin only'))
        if w.endswith('.say') and re.search(r'\d',x): err.append((w,x,'write numbers as words'))
        if w.endswith('.say') and len(x)>110: err.append((w,x,'line too long'))
    for s in EP['scenes']:
        ids=set(s.get('cast') or {}); [ids.update(b.get('set') or {}) for b in s['beats']]
        for b in s['beats']:
            if b.get('say') and b['who'] in 'NBRFJ' and re.search('camaat|vicdan',low(b['say'])): err.append(('voice',b['say'],'this voice says c as k here: use another word'))
            if b.get('say') and b['who'] not in VO: err.append(('voice',b['who'],'no voice'))
            if b.get('say') and b['who'] not in ids and b['who']!='D' and not b.get('off') and not b.get('card'): err.append(('cast',b['say'],f"{b['who']} not on stage"))
    n=sum(len(b['say']) for _,b in lines())
    for x in bad: print('BANNED',x)
    for x in err: print('ERROR',x)
    print(f'check: {len(bad)} banned, {len(err)} errors, {n} letters of speech (~{int(n*.45)} credits)')
    return not bad and not err
# ---- voice -----------------------------------------------------------------
def lines():
    for si,s in enumerate(EP['scenes']):
        for bi,b in enumerate(s['beats']):
            if b.get('say'): yield (si,bi),b
    yield ('end',0),dict(EP['end'],who='D')
SAY=json.load(open(f'{H}/pronounce.json'))   # [regex, spelling sent to the voice]; the screen keeps the normal spelling
def tts(b):
    x=b.get('tts') or b['say']; B=EP.get('talk')=='B' and b['who']!='D'; t=b.get('tone') or ''
    if B and '“' not in x:      # neighbours' speech: the screen keeps the correct spelling, the voice says it the way people talk
        for a,c in SAY['talk']: x=re.sub(a,c,x)
    if B: t=(t[:-1]+', casual]') if t else '[casual]'
    for a,c in SAY['rules']: x=re.sub(a,c,x)
    return (t+' ' if t else '')+x
SHOW=str.maketrans(SAY['show'])
SET=lambda b:dict(stability=.3,similarity_boost=.75) if EP.get('talk')=='B' and b['who']!='D' else None
def vid(b): return 'v'+hashlib.md5((VO[b['who']]['voice']+'|'+tts(b)+('|B' if SET(b) else '')).encode()).hexdigest()[:12]
def job():
    L=[];seen=set()
    for _,b in lines():
        i=vid(b)
        if i in seen or os.path.exists(f'{BLOK}/out/{i}.mp3'): continue
        seen.add(i); v=VO[b['who']]; L.append(dict(id=i,who=b['who'],voice=v['voice'],owner=v['owner'],vname=v['name'],text=tts(b),**({'settings':SET(b)} if SET(b) else {})))
    # lines that exist but were never letter-checked go along (cached: they cost nothing)
    K={k for f in glob.glob(f'{BLOK}/out/accent_*.json') for k in json.load(open(f))}&{k for f in glob.glob(f'{BLOK}/out/phones_*.json') for k in json.load(open(f))}
    for _,b in lines():
        i=vid(b)
        if i in seen or i in K or not os.path.exists(f'{BLOK}/out/{i}.key'): continue
        seen.add(i); v=VO[b['who']]; L.append(dict(id=i,who=b['who'],voice=v['voice'],owner=v['owner'],vname=v['name'],text=tts(b),**({'settings':SET(b)} if SET(b) else {})))
    if not L: print('job: all voices exist'); return
    f=f'{BLOK}/job.json'; J=json.load(open(f)) if '--add' in sys.argv and os.path.exists(f) else {}
    old=[x for x in J.get('lines',[]) if x['id'].startswith('v') and x['id'] not in seen and not os.path.exists(f"{BLOK}/out/{x['id']}.mp3")]
    n=(J.get('name','ep')+'_' if old else 'ep_')+EP['id']
    m=n;k=1
    while os.path.exists(f'{BLOK}/out/{n}.json'): k+=1; n=f'{m}r{k}'      # never overwrite an earlier round: its timing and checks are still needed
    json.dump(dict(mode='tts',name=n,model='eleven_v4',lines=old+L),open(f,'w'),ensure_ascii=False,indent=1); print('job:',n,len(old+L),'lines',sum(len(x['text']) for x in old+L),'letters')
def align():
    A={}
    for f in sorted(glob.glob(f'{BLOK}/out/*.json'),key=os.path.getmtime):
        d=json.load(open(f))
        if isinstance(d,dict) and isinstance(d.get('lines'),dict): A.update({k:v for k,v in d['lines'].items() if isinstance(v,dict) and 'characters' in v})
    return A
def load(i,k):
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f'{BLOK}/out/{i}.mp3','-af',f'atempo={k}','-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout,np.float32).astype(float)
    e=np.convolve(x**2,np.ones(882)/882,'same')**.5; loud=e>.035*e.max(); on=np.where(loud)[0]; m=int(.03*SR)
    keep=np.convolve(loud,np.ones(2*m+1),'same')>0; idx=np.flatnonzero(np.diff(np.r_[1,keep.astype(int),1]))
    for a,z in zip(idx[::2],idx[1::2]): keep[a:min(z,a+int(.16*SR))]=True      # long pauses shrink
    keep[:max(0,on[0]-500)]=False; keep[on[-1]+2000:]=False
    y=x[keep].copy(); cs=np.cumsum(keep)
    for p in np.flatnonzero(np.diff(keep.astype(int))!=0):
        n=cs[p]; w=np.arange(max(0,n-90),min(len(y),n+90)); y[w]*=np.abs(w-n)/90
    y[-1200:]*=np.linspace(1,0,1200); v=y[np.abs(y)>.02]
    return y*(.11/np.sqrt((v**2).mean())),cs/SR
def build():
    A=align(); TL=[];C=[];t=0;out=[]
    def speak(b,s0):
        i=vid(b); k=(b.get('speed') or VO[b['who']].get('speed',1.06))*(1.04 if SET(b) else 1); a=A[i]; y,cs=load(i,k); y=lfilter(*butter(2,1500/(SR/2)),y)*1.35 if b.get('muf') else y; d=len(y)/SR; mp=lambda x:s0+float(cs[min(len(cs)-1,max(0,int(x/k*SR)))])
        dep=0;ws=[];vis=[];cur=None
        for c,p,q in zip(a['characters'],a['character_start_times_seconds'],a['character_end_times_seconds']):
            if c=='[':dep=1
            if dep:
                if c==']':dep=0;cur=None
                continue
            if c.isspace(): cur=None;continue
            c=c.translate(SHOW); p,q=mp(p),mp(q)
            if cur is None: cur=[c,round(p,3),round(q,3)];ws.append(cur)
            else: cur[0]+=c;cur[2]=round(q,3)
            if c.isalpha(): vis.append([c.replace('I','ı').replace('İ','i').lower(),round(p,3),round(max(q,p+.04),3)])
        S=b['say'].split()
        if len(S)==len(ws):
            for q,w in zip(ws,S): q[0]=w      # captions always show the written form
        elif b.get('tts') or SET(b):      # captions show `say`, timed over the spoken text
            S=b['say'].split(); n=len(S); ws=[[w,round(s0+d*j/n,3),round(s0+d*(j+1)/n,3)] for j,w in enumerate(S)]
        TL.append(dict(id=i,who=b['who'],cap=0 if b.get('nocap') or b.get('endline') else 1,t0=round(s0,3),t1=round(s0+d,3),words=ws,vis=vis)); C.append((y*b.get('vol',1),s0)); return d
    for si,s in enumerate(EP['scenes']):
        a=t; p=a+s.get('lead',.12 if si else .05); B=[]
        for bi,b in enumerate(s['beats']):
            b=json.loads(json.dumps(b)); s0=max(a,p+b.get('gap',.06 if bi else 0)); b['t0']=round(a if bi==0 else s0,3)
            d=speak(b,s0+b.get('delay',0))+b.get('delay',0) if b.get('say') else 0
            p=s0+max(d,b.get('min',0))+b.get('wait',0 if b.get('say') else .8)
            if b.get('card'): b['card']['dur']=round(p-s0,3)
            b['t1']=round(p,3); B.append(b)
        t=p+s.get('tail',.22); out.append(dict(s,a=round(a,3),z=round(t,3),beats=B))
    E=dict(EP['end'],who='D',endline=1); s0=t+.35; d=speak(E,s0); w=TL[-1]['words']; k=[j for j in range(1,len(w)) if re.search(r'[.!?…]$',w[j-1][0])]
    cta=w[k[-1]][1] if k else s0+d*.7; z=s0+d+1.0; out.append(dict(end=1,a=round(t,3),z=round(z,3),cta=round(cta,3),beats=[dict(t0=round(t,3),t1=round(z,3))]))
    n=int(np.ceil(z*30)); D=n/30; out[-1]['z']=D
    v=np.zeros(int(SR*D)+SR)
    for y,s0 in C: k=int(s0*SR); v[k:k+len(y)]+=y
    json.dump(dict(EP=dict(EP,scenes=out),TL=TL,D=D,n=n),open(f'{W}/tl.json','w'),ensure_ascii=False); sound(out,TL,D,v[:int(SR*D)])
    print(f"build: {D:.1f}s, {len(TL)} lines"); [print(f"  scene {i+1}: {s['a']:.2f}-{s['z']:.2f}",[b['t0'] for b in s['beats']]) for i,s in enumerate(out)]
# ---- sound -----------------------------------------------------------------
def sound(SC,TL,D,voice):
    N=int(SR*D); mix=np.zeros(N); rng=np.random.default_rng(int(re.sub(r'\D','',EP['id']) or 4)%9999)
    def add(x,t,g=1.):
        i=int(t*SR)
        if i<0: x=x[-i:];i=0
        n=min(len(x),N-i)
        if n>0: mix[i:i+n]+=x[:n]*g
    env=lambda n,k:np.exp(-np.arange(n)/SR*k)
    def tone(f,d,k): n=int(d*SR);q=np.arange(n)/SR;return(np.sin(2*np.pi*f*q)+.3*np.sin(4*np.pi*f*q))*env(n,k)
    def noise(d,lo,hi): n=int(d*SR);b,a=butter(2,[lo/(SR/2),hi/(SR/2)],'band');return lfilter(b,a,rng.standard_normal(n)*np.hanning(n))
    def reson(x,f,bw): r=np.exp(-np.pi*bw/SR);return lfilter([1-r],[1,-2*r*np.cos(2*np.pi*f/SR),r*r],x)
    def boom(t,g=.6): n=int(.8*SR);add(np.sin(2*np.pi*np.cumsum(np.linspace(90,38,n))/SR)*env(n,5),t,g)
    saw=lambda f:2*((np.cumsum(f)/SR)%1)-1
    def sweep(t,f0,f1,d,g): n=int(d*SR);add(np.sin(2*np.pi*np.cumsum(np.linspace(f0,f1,n))/SR)*np.hanning(n),t,g)
    def meow(t): n=int(.55*SR);x=np.arange(n)/SR;f=520+330*np.sin(np.pi*x/.55)**.8;y=saw(f);y=(reson(y,1100,180)+.6*reson(y,2300,250))*np.sin(np.pi*x/.55);add(y/np.abs(y).max(),t,.12)
    def rooster(t):
        for a,d,f0,f1 in((0,.16,600,800),(.2,.14,760,900),(.38,.6,900,520)):
            n=int(d*SR);y=saw(np.linspace(f0,f1,n)+25*np.sin(np.linspace(0,60*d,n)));y=reson(y,1500,300)*np.hanning(n)**.5;add(y/np.abs(y).max(),t+a,.17)
    def snore(t): n=int(.9*SR);y=saw(np.full(n,62.)+6*np.sin(np.linspace(0,30,n)));y=reson(y,300,200)*np.hanning(n);add(y/np.abs(y).max(),t,.16);add(noise(.7,1500,4000),t+.95,.10)
    def cheer(t,g=.10): add(noise(2.2,500,3500),t,g*1.6);[add(tone(rng.uniform(500,1100),.25,9),t+rng.uniform(0,1.4),g*.25) for _ in range(14)]
    S={'boom':lambda t:boom(t),'slam':lambda t:(boom(t,.6),add(noise(.22,900,7000),t-.02,.28)),'whoosh':lambda t:add(noise(.26,500,4500),t-.1,.32),'pop':lambda t:sweep(t,400,1100,.09,.22),
     'ding':lambda t:(add(tone(1318,.6,6),t,.16),add(tone(1760,.6,6),t+.09,.13)),'tick':lambda t:[add(tone(1500 if q%2 else 1150,.04,70),t+q*.25,.16) for q in range(4)],'ring':lambda t:[add((np.sin(2*np.pi*880*np.arange(int(.09*SR))/SR)+np.sin(2*np.pi*1108*np.arange(int(.09*SR))/SR))*np.hanning(int(.09*SR)),t+q*.1,.13) for q in(0,1,2,3,7,8,9,10)],
     'doorbell':lambda t:(add(tone(660,.7,5),t,.2),add(tone(523,.9,4),t+.38,.2)),'knock':lambda t:[boom(t+q*.17,.35) or add(tone(210,.06,60),t+q*.17,.3) for q in range(3)],'meow':meow,'rooster':rooster,'snore':snore,'cheer':cheer,
     'sad':lambda t:[add(saw(np.linspace(f,f*.97,int(d*SR)))*np.hanning(int(d*SR))**.5,t+a,.07) for a,f,d in((0,233,.3),(.3,220,.3),(.6,208,.3),(.9,196,.8))],'drum':lambda t:(boom(t,.4),boom(t+.16,.4),add(noise(.5,4000,12000),t+.36,.25),boom(t+.36,.4)),
     'cash':lambda t:(add(noise(.08,2000,9000),t,.25),add(tone(2093,.7,6),t+.09,.13),add(tone(2637,.7,6),t+.13,.11)),'horn':lambda t:add(np.sign(np.sin(2*np.pi*392*np.arange(int(.35*SR))/SR))+np.sign(np.sin(2*np.pi*494*np.arange(int(.35*SR))/SR)),t,.04),
     'crash':lambda t:(boom(t,.7),add(noise(.7,1500,11000),t,.4),[add(tone(rng.uniform(1500,3500),.2,18),t+q*.05,.06) for q in range(9)]),'boing':lambda t:add(np.sin(2*np.pi*np.cumsum(220+160*np.sin(np.linspace(0,40,int(.5*SR)))*np.linspace(1,.1,int(.5*SR)))/SR)*env(int(.5*SR),5),t,.25),
     'write':lambda t:[add(noise(.07,2500,8000),t+q*.09,.16) for q in range(6)],'splash':lambda t:add(noise(.6,300,6000),t,.35),'fireworks':lambda t:[(sweep(t+q*.7,500,1500,.3,.05),boom(t+.32+q*.7,.35),add(noise(.7,2500,9000),t+.32+q*.7,.14)) for q in range(4)],
     'door':lambda t:(add(tone(170,.12,25),t,.3),sweep(t-.25,300,380,.25,.05)),'beep':lambda t:add(tone(1000,.08,20),t,.16),'gasp':lambda t:add(noise(.35,900,3500),t,.22),'steps':lambda t:[add(tone(150,.05,55),t+q*.2,.16) for q in range(4)],'laugh':lambda t:[add(reson(saw(np.full(int(.11*SR),f*(1-.03*q))),900,250)*np.hanning(int(.11*SR)),t+q*.15+o,.5) for o,f in((0,190),(.05,260),(.02,330)) for q in range(6)]}
    S['power']=lambda t:(boom(t,.5),sweep(t,420,45,.7,.3)); S['light']=lambda t:(add(tone(2400,.05,70),t,.2),boom(t,.5))
    S['rewind']=lambda t:[sweep(t+q*.09,500+q*130,1500+q*90,.08,.12) for q in range(9)]
    S['munch']=lambda t:[add(noise(.09,900,5000),t+q*.23,.42) for q in range(5)]
    S['tiptoe']=lambda t:[add(tone(190,.05,50),t+q*.27,.34) for q in range(4)]+[add(noise(.09,900,5000),t+1.05+q*.17,.4) for q in range(3)]+[add(tone(190,.05,50),t+1.75+q*.16,.34) for q in range(4)]
    S['sting']=lambda t:[add(saw(np.full(int(1.1*SR),f))*env(int(1.1*SR),3),t,.09) for f in(110,130.8,155.6,220)]
    steps=lambda a,z:[add(tone(150,.05,55),q,.16) for q in np.arange(a,z,.21)]
    for si,s in enumerate(SC):
        S['whoosh'](s['a']) if si else (boom(.02,.5),S['pop'](.08))
        if s.get('end'): S['slam'](s['a']+.12); S['ding'](s['cta']); continue
        for b in s['beats']:
            t=b['t0']; fx=b.get('fx') or []; c=b.get('card')
            for q in (b.get('sfx') if isinstance(b.get('sfx'),list) else [b['sfx']] if b.get('sfx') else []): S[q](t+b.get('sfxAt',.03))
            if 'shake' in fx: boom(t,.6)
            if 'confetti' in fx: cheer(t)
            if 'fireworks' in fx: S['fireworks'](t)
            if b.get('stamp'): [S['slam'](t+b.get('stampAt',0)+k*.4) for k in range(len(b['stamp']) if isinstance(b['stamp'],list) else 1)]
            if b.get('emote'): S['pop'](t)
            if any(p and (p.get('t') or p.get('e')) for p in (b.get('props') or {}).values()): S['pop'](t+.02)
            if any(p and (p.get('fromX') is not None or (p.get('x') is not None and b is not s['beats'][0])) for p in (b.get('set') or {}).values()): steps(t,t+b.get('move',.45))
            if c:
                S['whoosh'](t)
                if c['type']=='clock': S['tick'](t+.15); add(tone(784,1.2,3),t+.7,.16)
                if c['type']=='calc': n=len(c['steps']); d=(c['dur']-.5)/n; [S['beep'](t+.25+k*d) for k in range(n)]; S['slam'](t+.25+(n-1)*d)
                if c['type']=='list': [S['write'](t+.25+k*c.get('step',.3)) for k in range(min(8,len(c['rows'])))]
                if c['type']=='chat': [S['pop'](t+.2+k*c.get('step',.55)) for k in range(len(c['rows']))]
                if c['type']=='text': S['slam'](t)
    sfx=mix.copy(); mix[:]=0
    M=[62,None,65,66,69,None,66,65,62,65,66,65,62,None,57,None,62,None,65,66,69,70,69,66,65,66,65,63,62,None,62,None]; M2=[62,65,None,69,67,None,65,62,60,None,62,65,64,None,62,None,57,None,60,62,65,None,64,62,60,62,60,58,57,None,57,None]; Bs=[38,45,38,45,43,38,45,38]
    tune={'toy':(M,.165,0),'play':(M,.18,0),'calm':(M2,.24,0),'sneak':(M2,.2,-12),'none':(None,.2,0)}; shift=[0,2,-2,3,-3][int(rng.integers(5))]
    gar=lambda m,t,d,g:add((lambda y:lfilter(*butter(1,3000/(SR/2)),y)*np.minimum(1,np.arange(len(y))/SR/.01)*np.minimum(1,np.arange(len(y))[::-1]/SR/.03))(sum(np.sign(np.sin(2*np.pi*440*2**((m-69)/12)*r*np.arange(int(d*SR))/SR)) for r in(1,1.006))),t,g)
    hush=[(b['t0'],b['t1']) for s in SC for b in s['beats'] if b.get('quiet')]
    for s in SC:
        mel,e8,oc=tune[s.get('music','toy' if s.get('end') else 'play')]
        if not mel: continue
        for k in range(int((s['z']-s['a']-.05)/e8)):
            t=s['a']+k*e8
            if any(a<=t<b for a,b in hush): continue
            n=mel[k%32]; on=s.get('music')=='toy' or s.get('end')
            if n: gar(n+12+shift,t,e8*.85,.05) if on else add(tone(440*2**((n+12+oc+shift-69)/12),.32,11),t,.075)
            if k%2==0: add(tone(440*2**((Bs[(k//4)%8]+shift+(12 if k%4 else 0)-69)/12),.32,11),t,.17)
            if k%4==0: q=int(.15*SR);add(np.sin(2*np.pi*np.linspace(150,80,q)*np.arange(q)/SR)*env(q,24),t,.3 if on else .15)
            if k%2==1: q=int(.04*SR);add(rng.standard_normal(q)*env(q,110),t,.08 if on else .04)
    mus=mix.copy(); b,a=butter(1,6/(SR/2)); en=np.clip(lfilter(b,a,np.abs(voice))*14,0,1); g2=np.ones(N)*1.5
    for l in TL: g2[max(0,int((l['t0']-.12)*SR)):int((l['t1']+.08)*SR)]=1
    g2=lfilter(*butter(1,4/(SR/2)),g2); bed=sfx*.46*(1-.68*en)+mus*.45*(1-.72*en)*g2; o=np.tanh((voice*1.55+bed)*1.3)*.85; nv=np.tanh((sfx*.48+mus*.65)*1.3)*.85
    fade=lambda y,s:np.r_[y[:-int(s*SR)],y[-int(s*SR):]*np.linspace(1,0,int(s*SR))]
    def save(f,y): w=wave.open(f'{W}/{f}','wb');w.setparams((1,2,SR,0,'NONE',''));w.writeframes((np.clip(y,-1,1)*32767).astype('<i2').tobytes());w.close()
    save('a.wav',fade(o,.4)); low=[(l['id'],round(20*np.log10(np.std(voice[int(l['t0']*SR):int(l['t1']*SR)]*1.55)/(np.std(bed[int(l['t0']*SR):int(l['t1']*SR)])+1e-6)))) for l in TL]
    q=[x for x in low if x[1]<6]; print('sound: voice over bed min',min(x[1] for x in low),'dB',('LOW '+str(q)) if q else '')
    R=story(SC); cutf=[]
    for a,z,st in R:
        y=(nv if st else o)[int(a/30*SR):int(z/30*SR)].copy(); f=int(.012*SR); y[:f]*=np.linspace(0,1,f); y[-f:]*=np.linspace(1,0,f); cutf.append(y)
    save('st.wav',fade(np.concatenate(cutf),.4))
def story(SC):
    F=lambda x:int(np.ceil(x*30-1e-6)); R=[];tot=0
    for s in SC[:-1]:
        if s.get('story') and tot<34: R.append((F(s['a']),F(s['z']),0)); tot+=s['z']-s['a']
    e=SC[-1]; R.append((F(e['a']),min(F(e['z']),F(e['a'])+84),1)); return R
# ---- picture ---------------------------------------------------------------
def page():
    J=json.load(open(f'{W}/tl.json')); f=f'{W}/p.html'
    open(f,'w').write("<meta charset=utf8><style>*{font-family:Montserrat}body{margin:0;width:1080px;height:1920px;overflow:hidden;background:#000}</style><body></body><script>const TL="+json.dumps(J['TL'],ensure_ascii=False)+",EP="+json.dumps(J['EP'],ensure_ascii=False)+";\n"+open(f'{H}/chars.js').read()+"\n"+open(f'{H}/stage.js').read()+"\n"+open(f'{H}/v2.js').read()+"</script>")
    return J,f
def browser():
    from playwright.sync_api import sync_playwright
    p=sync_playwright().start(); ch='/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') and os.environ.get('CI') else None
    b=p.chromium.launch(executable_path=ch) if ch else p.chromium.launch(); g=b.new_page(viewport=dict(width=1080,height=1920)); g.on('pageerror',lambda e:print('JS ERROR',e)); return p,b,g
def stills(ts=None):
    J,f=page(); p,b,g=browser(); g.goto('file://'+f)
    if not ts:
        ts=[]
        for s in J['EP']['scenes']:
            if s.get('end'): ts+=[s['cta']+.6]
            else: ts+=[round(q['t0']+min(max(.45,(q['t1']-q['t0'])*.6),q['t1']-q['t0']-.02),2) for q in s['beats']]
    for o in glob.glob(f'{W}/s_*.jpg'): os.remove(o)
    g.evaluate('cover()'); g.wait_for_timeout(150); g.screenshot(path=f'{W}/s_00.jpg',type='jpeg',quality=85)
    for i,t in enumerate(ts): g.evaluate(f'frame({t})'); g.wait_for_timeout(60); g.screenshot(path=f'{W}/s_{i+1:02d}.jpg',type='jpeg',quality=85)
    b.close(); p.stop(); n=len(ts)+1; c=min(8,n); subprocess.run(f"ffmpeg -v error -y -i {W}/s_%02d.jpg -vf 'drawbox=0:0:1080:270:red@0.12:fill,scale=250:-1,tile={c}x{-(-n//c)}' -frames:v 1 {W}/grid.png",shell=True,check=True); print('stills:',[round(t,2) for t in ts],f'{W}/grid.png')
ENC='-c:v libx264 -crf 18 -preset veryfast -threads 1 -color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709'
def part(name,a,z,st):
    J=json.load(open(f'{W}/tl.json')); p,b,g=browser(); g.goto('file://'+f'{W}/p.html'); g.evaluate(f'window.STORY={int(st)}'); g.wait_for_timeout(150)
    f=subprocess.Popen(f"ffmpeg -v error -y -f image2pipe -c:v mjpeg -framerate 30 -i - -vf scale=out_color_matrix=bt709:out_range=tv,format=yuv420p {ENC} {W}/t{name}.mp4".split(),stdin=subprocess.PIPE)
    for i in range(a,z): g.evaluate(f'frame({i/30})'); f.stdin.write(g.screenshot(type='jpeg',quality=92))
    f.stdin.close(); assert f.wait()==0; os.rename(f'{W}/t{name}.mp4',f'{W}/{name}.mp4'); b.close(); p.stop()
def render():
    J,_=page(); n=J['n']; P=max(2,min(8,(os.cpu_count() or 2)*2)); cut=[n*i//P for i in range(P+1)]
    R=story(J['EP']['scenes']); jobs=[(f'f{i}',cut[i],cut[i+1],0) for i in range(P)]+[(f'g{i}',a,z,s) for i,(a,z,s) in enumerate(R) if s]
    run=[]
    for j in jobs:
        while len([q for q in run if q.poll() is None])>=P: import time; time.sleep(.3)
        run.append(subprocess.Popen([sys.executable,__file__,'part',EPF,*map(str,j)]))
    assert all(q.wait()==0 for q in run)
    p,b,g=browser(); g.goto('file://'+f'{W}/p.html'); g.evaluate('cover()'); g.wait_for_timeout(200); g.screenshot(path=f'{W}/cover.png'); b.close(); p.stop()
    sh=lambda c:subprocess.run(c,shell=True,check=True)
    # story scenes are cut out of the finished pictures instead of being drawn twice
    open(f'{W}/lf.txt','w').write(''.join(f"file '{W}/f{i}.mp4'\n" for i in range(P)))
    for i,(a,z,s) in enumerate(R):
        if not s: sh(f"ffmpeg -v error -y -f concat -safe 0 -i {W}/lf.txt -vf trim=start_frame={a}:end_frame={z},setpts=PTS-STARTPTS {ENC.replace('-threads 1','')} -r 30 {W}/g{i}.mp4")
    sh(f"ffmpeg -v error -y -framerate 30 -i {W}/cover.png -vf 'scale=1080:1920:out_color_matrix=bt709:out_range=tv,format=yuv420p,loop=-1:1,trim=end_frame=24' {ENC} {W}/cv.mp4")
    open(f'{W}/l.txt','w').write(''.join(f"file '{W}/f{i}.mp4'\n" for i in range(P))+f"file '{W}/cv.mp4'\n"); open(f'{W}/ls.txt','w').write(''.join(f"file '{W}/g{i}.mp4'\n" for i in range(len(R))))
    A='-map 0:v -map 1:a -c:v copy -ar 48000 -c:a aac -b:a 192k -movflags +faststart'
    sh(f"ffmpeg -v error -y -f concat -safe 0 -i {W}/l.txt -i {W}/a.wav {A} -af 'apad=pad_dur=0.8,loudnorm=I=-14:TP=-1.5:LRA=11' -shortest {W}/full.mp4")
    # 0.4 s still picture + silence first: Instagram swallows the first moment of a Story
    sh(f"ffmpeg -v error -y -f concat -safe 0 -i {W}/ls.txt -i {W}/st.wav -map 0:v -map 1:a -vf 'tpad=start_duration=0.4:start_mode=clone' {ENC} -ar 48000 -c:a aac -b:a 192k -movflags +faststart -af 'loudnorm=I=-14:TP=-1.5:LRA=11,adelay=400:all=1' -shortest {W}/story.mp4")
    for f in('full','story'): d=float(subprocess.run(f"ffprobe -v error -show_entries format=duration -of csv=p=0 {W}/{f}.mp4",shell=True,capture_output=True,text=True).stdout); print(f'{f}.mp4 {d:.2f}s',os.path.getsize(f'{W}/{f}.mp4')//1000,'kB',f'thumbnailOffset={int(n/30*1000+400)}' if f=='full' else '')
def tail():
    """only the end card changed: keep every finished picture before it, draw the last seconds again, take the new sound"""
    old=json.load(open(f'{W}/tl.json')); A=lambda j:[(b['t0'],b['t1']) for s in j['EP']['scenes'][:-1] for b in s['beats']]
    build(); J,_=page(); assert A(old)==A(J),'the story part changed: use render'
    a=int(np.ceil(J['EP']['scenes'][-1]['a']*30-1e-6)); n=J['n']; sh=lambda c:subprocess.run(c,shell=True,check=True); os.rename(f'{W}/full.mp4',f'{W}/full_old.mp4')
    part('e0',a,n,0)
    sh(f"ffmpeg -v error -y -i {W}/full_old.mp4 -an -vf trim=end_frame={a},setpts=PTS-STARTPTS {ENC.replace('-crf 18','-crf 16').replace('-threads 1','')} -r 30 {W}/body.mp4")
    open(f'{W}/l2.txt','w').write(f"file '{W}/body.mp4'\nfile '{W}/e0.mp4'\nfile '{W}/cv.mp4'\n")
    sh(f"ffmpeg -v error -y -f concat -safe 0 -i {W}/l2.txt -i {W}/a.wav -map 0:v -map 1:a -c:v copy -ar 48000 -c:a aac -b:a 192k -movflags +faststart -af 'apad=pad_dur=0.8,loudnorm=I=-14:TP=-1.5:LRA=11' -shortest {W}/full.mp4")
    print('tail ok',a,n,f'thumbnailOffset={int(n/30*1000+400)}')
def accent():
    """accent_*.json (made by hear.py): share of az+tr; a low value = the voice says the line like a foreigner"""
    A={};bad=0
    for f in sorted(glob.glob(f'{BLOK}/out/accent_*.json'),key=os.path.getmtime): A.update(json.load(open(f)))
    for _,b in lines():
        q=A.get(vid(b))
        if q is None: print('accent not measured yet:',b['who'],b['say']); continue
        v=q.get('az',0)+q.get('tr',0)
        if v<.15 and len(b['say'])>12: bad+=1; print('ACCENT foreign:',b['who'],round(v,2),'|',b['say'],q)
    HR={}
    for f in sorted(glob.glob(f'{BLOK}/out/heard_*.json'),key=os.path.getmtime): HR.update(json.load(open(f)))
    import difflib
    for _,b in lines():      # the owner heard "kamaat" for "camaat": the letter c must not be said as k
        h=re.findall(r'\w+',low((HR.get(vid(b)) or ['',''])[1]))
        for w in re.findall(r'\w+',low(b['say'])):
            if 'c' not in w or not h: continue
            m=max(h,key=lambda x:difflib.SequenceMatcher(None,w,x).ratio()); n=lambda x:sum(x.count(q) for q in 'kqg')
            if difflib.SequenceMatcher(None,w,m).ratio()>.5 and not re.search('[cçj]',m) and n(m)>n(w): bad+=1; print('LETTER c said as k:',b['who'],w,'->',m,'|',b['say'])
    print('accent:',bad,'suspicious')
def pron():
    """measure the known weak sounds: x must not contain s, e in ver must not be an open ə"""
    import parselmouth
    A=align(); bad=0
    for _,b in lines():
        i=vid(b); W=[];cur=None;dep=0
        if i not in A or not os.path.exists(f'{BLOK}/out/{i}.mp3'): continue
        for c,p,q in zip(*[A[i][k] for k in('characters','character_start_times_seconds','character_end_times_seconds')]):
            if c=='[':dep=1
            if dep or c.isspace():
                if c==']':dep=0
                cur=None;continue
            if cur is None: cur=[];W.append(cur)
            cur.append((c.translate(SHOW).replace('İ','i').replace('I','ı').lower(),p,q))
        w=f'{W_}/pron.wav'; subprocess.run(['ffmpeg','-v','error','-y','-i',f'{BLOK}/out/{i}.mp3','-ac','1','-ar','44100',w],check=True); S=parselmouth.Sound(w); X=S.values[0]; F=None
        for cs in W:
            t=''.join(c[0] for c in cs)
            for j,(c,p,q) in enumerate(cs):
                if c=='x' and not re.search('x[sşzcç]|[sşzcç]x',t):
                    y=X[int(p*44100):int(q*44100)]
                    if len(y)>400:
                        P=np.abs(np.fft.rfft(y*np.hanning(len(y))))**2; f=np.fft.rfftfreq(len(y),1/44100); m=f>300; ce=(P[m]*f[m]).sum()/P[m].sum()
                        if ce>(5000 if 'whisper' in (b.get('tone') or '') else 2900): bad+=1; print('PRON x sounds like "ks":',b['who'],t,int(ce),'|',b['say'])
                if c=='e' and j==1 and t.startswith('ver') and 'whisper' not in (b.get('tone') or ''):
                    F=F or S.to_formant_burg(time_step=.005,maximum_formant=5500 if b['who'] in 'NAT' else 5000); v=np.nanmedian([F.get_value_at_time(1,z) for z in np.linspace(p,max(q,p+.04),7)])
                    if v>590: bad+=1; print('PRON "ver" sounds like "vər":',b['who'],t,int(v),'|',b['say'])
    print('pron:',bad,'suspicious')
W_=W
if CMD=='pron': pron()
elif CMD=='check': sys.exit(0 if check() else 1)
elif CMD=='job': assert check(); job()
elif CMD=='accent': accent()
elif CMD=='build': build()
elif CMD=='stills': stills([float(x) for x in sys.argv[3:]] or None)
elif CMD=='part': part(sys.argv[3],int(sys.argv[4]),int(sys.argv[5]),int(sys.argv[6]))
elif CMD=='render': render()
elif CMD=='tail': tail()
elif CMD=='all': assert check(); build(); render()
