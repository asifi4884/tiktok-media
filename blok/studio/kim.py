"""Character cards ("Kim kimdir") for Instagram highlights: python3 blok/studio/kim.py <p.html> <outdir>"""
import sys
from playwright.sync_api import sync_playwright
C=[
('1_Hesen_dayi','H','#1f6f8b','#2b86a5',-672,1.5,{'mood':'ok'},'Həsən dayı','Blokun mühasibi',['Hər borcu dəftərinə yazır','Hər qəpiyi iki dəfə sayır','Xəsis görünür, amma ürəyi yumşaqdır'],'Blokda nə itsə, nə baş versə, araşdırmanı o aparır.','2019-cu ildən bir stəkan duz qalıb!'),
('2_Gulsum_nene','N','#8e5ea2','#a274b6',-610,1.75,{},'Gülsüm nənə','Blokun aşpazı',['Hamını yedizdirir','«Doydum» sözünü qəbul etmir','Plovu hər dərdin dərmanı sayır'],'Bütün blok onun süfrəsinə yığılır, söhbət də orada başlayır.','Bir boşqab da ye, heç nə yeməmisən!'),
('3_Qurban_baba','B','#8a5a2b','#a26d38',-700,1.4,{},'Qurban baba','Blokun canlı yayımı',['Hər şeyi telefonla çəkir','Eynəyini axtarır, eynək isə alnındadır','Gülsüm nənənin həyat yoldaşıdır'],'Gizli qalmalı olan hər şey onun yayımında üzə çıxır.','Canlıya çıxıram!'),
('4_Elvin','E','#b3202c','#cc3541',-680,1.5,{'cool':True},'Elvin','«Biznesmen»',['Hər gün yeni biznes planı var','Hamıdan borc alır','Hədiyyə yerinə əhval-ruhiyyə gətirir'],'Onun planları bütün bloku işə salır. Nənə ilə babanın nəvəsidir.','Sonra verərəm!'),
('5_Aysel','A','#1f8d80','#2aa695',-655,1.55,{},'Aysel','Həm gəlin, həm tələbə',['Bir əlində kitab, bir əlində çaydan','Ağıllıdır, hər şeyi tez tutur','Elvinin planlarına tez inanmır'],'Elvinin həyat yoldaşıdır. Yalanı birinci o tutur.','Elvin, bu dəfə nə eləmisən?'),
('6_Rauf','R','#c67d00','#dc9212',-675,1.5,{},'Rauf','Blokun ən mehriban qonşusu',['Heç kimə «yox» deyə bilmir','Pulu həmişə o ödəyir','Nə olsa, onun başına gəlir'],'Evdə qonşular, işdə müdir: hər iki tərəfdə hadisənin ortasındadır.','Yenə mən ödəyirəm?'),
('7_Fidan','F','#d6457a','#e8608f',-345,1.5,{},'Fidan','Şirin baş planlaşdırıcı',['Çox şirin danışır','Bütün planlar onundur','Heç vaxt birinci şübhəli olmur'],'Həsən dayının nəvəsidir. Balaca detektivlərin başçısıdır.','Baba, biz heç nə etməmişik!'),
('8_Tunar','J','#2f7d4f','#3b9560',-330,1.25,{},'Tunar','Həmişə tutulan şuluq',['Dəcəldir, yerində dayanmır','Günahı pişiyin üstünə atır','Babasının dəftərinə şəkil çəkir'],'Həsən dayının nəvəsidir. Planı Fidan qurur, ələ keçən o olur.','Pişik edib!'),
('9_Kamil_muellim','M','#33566f','#416c8a',-660,1.5,{},'Kamil müəllim','Ofisin müdiri',['İclası hər şeydən çox sevir','İşdə gizlənir: evdə onu kartof gözləyir','Ciddi görünür, amma pis adam deyil'],'Raufun müdiridir. Ofisdəki bütün macəralar onun iclasından başlayır.','Qısa bir iclas edək!'),
('10_Sevda','V','#7a4a8f','#8f5ca6',-655,1.55,{},'Sevda','Ofisin xəbər mərkəzi',['Hamı haqqında hər şeyi bilir','Hər söhbəti birinci eşidir','Sirri yalnız bir nəfərə deyir. Hər dəfə başqasına'],'Raufun iş yoldaşıdır. Ofisin sirləri onunla üzə çıxır.','Mən heç kimə demirəm, amma...'),
]
CSS="""<style>.k{position:absolute;left:0;top:0;width:1080px;height:1920px;font-family:Montserrat;color:#22223b;text-align:center}
.t{position:absolute;top:255px;width:100%;font-weight:900;font-size:40px;letter-spacing:6px;color:#fff}
.p{position:absolute;left:70px;right:70px;top:850px;background:#fffaf0;border:10px solid #22223b;border-radius:52px;padding:34px 48px 38px;box-sizing:border-box}
.n{font-weight:900;font-size:88px;line-height:1}.r{display:inline-block;margin:18px 0 22px;background:#ffd166;border-radius:40px;padding:8px 32px;font-weight:800;font-size:40px}
.x{text-align:left;font-weight:700;font-size:38px;line-height:1.22;margin:0 0 12px;padding-left:46px;position:relative}.x:before{content:'';position:absolute;left:6px;top:14px;width:20px;height:20px;border-radius:50%;background:var(--c)}
.o{text-align:left;border-top:5px dashed #cfc6b4;margin-top:20px;padding-top:18px;font-weight:600;font-size:36px;line-height:1.28}.o b{font-weight:900;color:var(--c)}
.q{margin-top:22px;background:var(--c);color:#fff;border-radius:28px;padding:16px 22px;font-weight:900;font-size:40px;line-height:1.2}</style>"""
page,out=sys.argv[1:3]
with sync_playwright() as p:
    b=p.chromium.launch();g=b.new_page(viewport=dict(width=1080,height=1920));g.on('pageerror',lambda e:print('ERR',e));g.goto('file://'+page)
    for f,i,c1,c2,hy,s,o,name,role,xs,rol,q in C:
        h=f'<div class="k" style="--c:{c1}"><div class="t">KİM KİMDİR?</div><div class="p"><div class="n">{name}</div><div class="r">{role}</div>'+''.join(f'<div class="x">{x}</div>' for x in xs)+f'<div class="o"><b>Rolu:</b> {rol}</div><div class="q">«{q}»</div></div></div>'
        bot=g.evaluate("""([id,c1,c2,hy,s,o,h])=>{EX=null;MN=0;TL.length=0;const t=.5;
        const a={mood:'ok',arm:.08,look:0,...o},q=(id=='E'?'<rect x="-88" y="-835" width="184" height="90" fill="#241a1a"/>':'')+(FN[id]?FN[id](t,a):person(id,t,a));
        document.body.innerHTML=`<svg style="position:absolute;left:0;top:0" width="1080" height="1920" viewBox="0 0 1080 1920">${rays(c1,c2,0,620)}<circle cx="540" cy="620" r="290" fill="#fff" opacity=".16"/><g transform="translate(540 650) scale(${s}) translate(0 ${-hy})">${q}</g></svg>`+h;
        return document.querySelector('.p').getBoundingClientRect().bottom}""",[i,c1,c2,hy,s,o,CSS+h])
        g.wait_for_timeout(150);g.screenshot(path=f'{out}/{f}.png');print(f,round(bot),'TOO LOW' if bot>1600 else '')
