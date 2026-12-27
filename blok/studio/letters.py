#!/usr/bin/env python3
"""python3 blok/studio/letters.py ep1.json [ep2..]  : compares every written letter with the sound that was really spoken (blok/out/phones_*.json).
One listener can be wrong, so a word counts as bad when the phones are wrong AND a speech recogniser (heard_*.json) also misread that word."""
import sys,json,glob,os,re,difflib
H=os.path.dirname(os.path.abspath(__file__)); B=os.path.dirname(H)
OK=dict(b='b p v',c='dʒ ʒ dz tʃ',ç='tʃ ʃ ts dʒ',d='d t ð',f='f v',g='ɡ ɟ k c dʒ j',ğ='ɣ j ɡ w ʁ h x',h='h x ɦ',x='x h χ q ɣ ç k͡x',j='ʒ dʒ',k='k c ɡ ɟ tʃ ç x',q='ʁ ɡ k ɣ q x ɢ ɟ',l='l ɫ ʎ',m='m n ŋ ɲ',n='n m n̩ ŋ ɲ',p='p b',r='r ɾ ɹ ʁ ɻ',s='s z ts',ş='ʃ ʒ s',t='t d',v='v w f b ʋ',y='j i ɪ',z='z s ʒ',
 a='a ɑ ʌ ɐ æ ə ɔ aː ɑː',ə='æ ɛ a e ə ɐ ʌ aː ɛː',e='e ɛ i ɪ æ ə eː ɛː',ı='ɯ ɨ ə ɪ ʌ i u',i='i ɪ e iː ɨ ə y',o='o ɔ ʊ u oː ɔː w',ö='ø œ ə o ɵ ɜː y',u='u ʊ o uː ɯ',ü='y u ʏ ʉ ʊ i ɪ yː')
OK={k:set(v.split()) for k,v in OK.items()}; VOW=set('aəeıioöuü'); SOFT=set('hğyrl')
low=lambda s:s.replace('İ','i').replace('I','ı').lower()
norm=lambda p:p.replace('ʲ','').replace('ˤ','').replace('ʰ','').replace('̪','').replace('̃','').replace('d͡ʒ','dʒ').replace('t͡ʃ','tʃ')
def split(ph):   # diphthongs -> two sounds
    o=[]
    for x in ph:
        x=norm(x[0])
        if x in('aɪ','eɪ','ɔɪ','aj','oɪ','ʊɪ','iə'): o+=[x[0],'j' if x!='iə' else 'ə']
        elif x in('aʊ','oʊ','əʊ'): o+=[x[0],'v']
        else: o.append(x)
    return o
def align(L,P):
    n,m=len(L),len(P); D=[[0]*(m+1) for _ in range(n+1)]
    good=lambda c,p:p in OK.get(c,()) or p.rstrip('ː') in OK.get(c,())
    isv=lambda p:p[0] in 'aɑʌɐæəɛeiɪɨɯoɔʊuyøœɵʏʉɜ'
    sub=lambda c,p:0 if good(c,p) else .9 if (c in VOW)==isv(p) else 1.8
    dele=lambda c:.45 if c in SOFT else .8
    for i in range(1,n+1):D[i][0]=D[i-1][0]+dele(L[i-1])
    for j in range(1,m+1):D[0][j]=D[0][j-1]+.7
    for i in range(1,n+1):
        for j in range(1,m+1):D[i][j]=min(D[i-1][j-1]+sub(L[i-1],P[j-1]),D[i-1][j]+dele(L[i-1]),D[i][j-1]+.7)
    i,j=n,m;out=[None]*n
    while i:
        if j and abs(D[i][j]-D[i-1][j-1]-sub(L[i-1],P[j-1]))<1e-9: out[i-1]=P[j-1];i-=1;j-=1
        elif abs(D[i][j]-D[i-1][j]-dele(L[i-1]))<1e-9: i-=1
        else: j-=1
    return [(c,p,p is not None and good(c,p)) for c,p in zip(L,out)]
def main():
    P={};HR={}
    for f in sorted(glob.glob(f'{B}/out/phones_*.json'),key=os.path.getmtime):P.update(json.load(open(f)))
    for f in sorted(glob.glob(f'{B}/out/heard_*.json'),key=os.path.getmtime):HR.update(json.load(open(f)))
    src=open(f'{H}/make.py').read().replace('os.path.dirname(os.path.abspath(__file__))',repr(H)); tot=0;stat={}
    for ep in sys.argv[1:]:
        g={}; old=sys.argv; sys.argv=['x','none',ep]; exec(src,g); sys.argv=old
        for _,b in g['lines']():
            i=g['vid'](b)
            if i not in P: print('no phones yet:',b['who'],b['say']); continue
            t=low(re.sub(r'\[.*?\]','',g['tts'](b)).translate(g['SHOW'])); W=re.findall(r'[a-zəıöüçşğ]+',t); A=align([c for w in W for c in w],split(P[i])); k=0; h=re.findall(r'\w+',low((HR.get(i) or ['',''])[1]))
            for w in W:
                a=A[k:k+len(w)];k+=len(w)
                bad=[(c,p) for c,p,ok in a if not ok and c not in VOW and not(p is None and c in SOFT|set('dtn'))]
                for c,p,ok in a: s=stat.setdefault((b['who'],c),[0,0]); s[0]+=1; s[1]+=not ok
                if not bad: continue
                m=max(h,key=lambda x:difflib.SequenceMatcher(None,w,x).ratio()) if h else '?'; r=difflib.SequenceMatcher(None,w,m).ratio(); two=r<.86 and not any(q.isdigit() for q in ''.join(h)); tot+=two
                if two or '-v' in os.environ.get('LETTERS',''): print('BAD ' if two else 'maybe',b['who'],w,' '.join(f'{c}->{p or "-"}' for c,p in bad),'| sounds:',' '.join(p or '-' for _,p,_ in a),'| heard:',m,'|',b['say'])
    print('letters:',tot,'bad words'); print('worst letters per voice:',', '.join(f'{w}:{c} {b}/{n}' for (w,c),(n,b) in sorted(stat.items(),key=lambda x:-x[1][1]/x[1][0]) if n>=3 and b/n>=.4 and c not in VOW))
main()
