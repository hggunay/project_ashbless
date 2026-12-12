// yil-ozeti.js — "📖 <yıl> Okuma Yolculuğum" (2026-12-12, Gökşin'in fikri)
// Diğer uygulamaların yıl sonu özetleri gibi: üstte banner → dokununca kartlar
// tek tek açılır (müzikli). Verisi olmayan kart ATLANIR.
// ADIM 1: banner + kartlar + müzik. ADIM 2: akışta paylaş + ✕. ADIM 3: resim + karekod.
// Canlı veriye YAZMAZ (adım 1) — yalnız db'den okur.

// Boşsa herkese açık; doluysa yalnız bu hesaplar görür (deneme dönemi).
const YO_TEST_HESAPLARI = [];   // 12.12.2026 herkese açıldı (Gökşin)
function yoAcikMi(){ return !YO_TEST_HESAPLARI.length || YO_TEST_HESAPLARI.includes(me); }

const YO_MUZIK = 'magnus/muzik/Sunlight_on_the_Shelves.mp3';

// Banner hangi günlerde: 1 Aralık – 15 Ocak. Ocak'ta geçen yılın özeti.
function yoYil(){
  const n=new Date(), m=n.getMonth()+1, d=n.getDate();
  if(m===12) return n.getFullYear();
  if(m===1 && d<=15) return n.getFullYear()-1;
  return null;
}

const YO_AYLAR=['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];

function yoTsYil(ts){ return ts ? new Date(ts).getFullYear() : null; }

// Tarih metni İKİ biçimde gelebiliyor: "2026-10-01" (uygulamanın yazdığı) ve
// "04.12.2026" (elle girilen, olduğu gibi saklanıyor). Yalnız "2024" de olabilir.
function yoTarihParca(d){
  d=String(d||'').trim();
  let m=d.match(/^(\d{4})(?:-(\d{1,2}))?/);
  if(m) return {yil:+m[1], ay:m[2]?+m[2]:null};
  m=d.match(/^(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})/);
  if(m) return {yil:+m[3], ay:+m[2]};
  return {yil:null, ay:null};
}

// Okur tipi: en çok okunan türe göre tek cümle.
function yoOkurTipi(kitaplar){
  const say={};
  kitaplar.forEach(b=>(b.genres||[]).forEach(g=>{ say[g]=(say[g]||0)+1; }));
  const enCok=Object.keys(say).sort((a,b)=>say[b]-say[a])[0]||'';
  const g=enCok.toLowerCase();
  const tipler=[
    [/bilimkurgu/, '🚀','Uzay Kaşifi','Yıldızların arasında dolaştın.'],
    [/fantastik/,  '🐉','Diyar Gezgini','Haritada olmayan yerlere gittin.'],
    [/polisiye|gerilim|suç/, '🕵️','Gece Dedektifi','İpuçlarının peşinden gittin.'],
    [/korku/,      '🕯️','Mum Işığı Okuru','Karanlıktan korkmadın.'],
    [/tarih/,      '⏳','Zaman Yolcusu','Geçmişin kapılarını açtın.'],
    [/bilim|felsefe|psikoloji/, '🔭','Merak Avcısı','Her sayfada bir soru buldun.'],
    [/klasik/,     '🏛️','Eski Raf Bekçisi','Tozlu rafları uyandırdın.'],
    [/şiir|siir/,  '🪶','Dize Toplayıcı','Kelimeleri tek tek topladın.'],
  ];
  const t=tipler.find(x=>x[0].test(g));
  if(t) return {ikon:t[1], ad:t[2], cumle:t[3], tur:enCok};
  return {ikon:'🧭', ad:'Sayfa Yolcusu', cumle:'Her kitapta başka bir yola saptın.', tur:enCok};
}

// Kartları hesapla. Verisi olmayan kart listeye girmez.
function yoKartlar(yil){
  const kartlar=[];
  const kitaplar=(typeof readBooksOf==='function'?readBooksOf(me):[])
    .filter(b=>yoTarihParca(b.endDate||b.month||b.yearOnly).yil===yil);
  const sayfali=kitaplar.filter(b=>Number(b.pages)>0);
  const toplamSayfa=sayfali.reduce((s,b)=>s+Number(b.pages),0);

  if(kitaplar.length){
    kartlar.push({ikon:'📚', ust:`${yil} yılında`, sayi:kitaplar.length, birim:'kitap bitirdin',
      alt: toplamSayfa ? `Toplam ${toplamSayfa.toLocaleString('tr-TR')} sayfa` : ''});
  }
  if(sayfali.length>=2){
    const sirali=[...sayfali].sort((a,b)=>Number(b.pages)-Number(a.pages));
    const uzun=sirali[0], kisa=sirali[sirali.length-1];
    kartlar.push({ikon:'📏', ust:'En uzun yolculuğun', baslik:uzun.title, alt:`${uzun.pages} sayfa`,
      ek:`En kısası: ${kisa.title} · ${kisa.pages} sayfa`});
  }
  const aylar={};
  kitaplar.forEach(b=>{ const a=yoTarihParca(b.endDate||b.month).ay; if(a>=1&&a<=12) aylar[a]=(aylar[a]||0)+1; });
  const enAy=Object.keys(aylar).sort((a,b)=>aylar[b]-aylar[a])[0];
  if(enAy && aylar[enAy]>=2){
    kartlar.push({ikon:'🗓️', ust:'En çok okuduğun ay', baslik:YO_AYLAR[enAy-1], alt:`${aylar[enAy]} kitap`});
  }
  const puanli=kitaplar.filter(b=>Number(b.rating)>0).sort((a,b)=>Number(b.rating)-Number(a.rating));
  if(puanli.length){
    const f=puanli[0];
    kartlar.push({ikon:'💛', ust:'Yılın gözdesi', baslik:f.title, alt:f.author||'', ek:'★'.repeat(Math.round(Number(f.rating)))});
  }
  const ulkeler=((db.countryEvents&&db.countryEvents[me])||[]).filter(e=>yoTsYil(e.ts)===yil);
  const diyarlar=((db.realmEvents&&db.realmEvents[me])||[]).filter(e=>yoTsYil(e.ts)===yil);
  if(ulkeler.length||diyarlar.length){
    const parca=[];
    if(ulkeler.length) parca.push(`${ulkeler.length} yeni ülke`);
    if(diyarlar.length) parca.push(`${diyarlar.length} hayali diyar`);
    kartlar.push({ikon:'🗺️', ust:'Haritan genişledi', baslik:parca.join(' + '),
      ek: ulkeler.slice(0,4).map(e=>e.country).filter(Boolean).join(' · ')});
  }
  const rozetler=((db.badgeEvents&&db.badgeEvents[me])||[]).filter(e=>yoTsYil(e.ts)===yil);
  if(rozetler.length){
    kartlar.push({ikon:'🏅', ust:'Bu yıl kazandığın', sayi:rozetler.length, birim:'rozet',
      ek: rozetler.slice(-5).map(r=>r.icon||'🏅').join(' ')});
  }
  // Okunma tarihi (readDate) — ekleme tarihi DEĞİL. Tarihsiz/"geçmişte okudum" sayılmaz.
  const oykuler=((db.stories&&db.stories[me])||[]).filter(s=>s.status==='read'&&s.tur!=='yazi'&&!s.retroactive&&yoTarihParca(s.readDate).yil===yil);
  if(oykuler.length){
    kartlar.push({ikon:'📖', ust:'Kısa Okumalarım', sayi:oykuler.length, birim:'öykü okudun'});
  }
  if(kartlar.length){
    const t=yoOkurTipi(kitaplar);
    kartlar.push({ikon:t.ikon, ust:`${yil} okur tipin`, baslik:t.ad, alt:t.cumle, son:true});
  }
  return kartlar;
}

// ── Banner ────────────────────────────────────────────────────────────
function yoBanner(){
  const wrap=document.getElementById('yoBannerWrap');
  if(!wrap) return;
  wrap.innerHTML='';
  if(!me || !yoAcikMi()) return;
  const yil=yoYil();
  if(!yil) return;
  if(localStorage.getItem('yo-kapandi-'+yil)) return;
  if(!yoKartlar(yil).length) return;
  wrap.innerHTML=`<div class="special-day-banner yo-banner" onclick="yoAc()">
    <span class="special-day-icon">✨</span>
    <div class="special-day-text">
      <div class="special-day-title">${yil} Okuma Yolculuğun hazır</div>
      <div class="special-day-sub">Bir yılın sayfaları, birkaç kartta.</div>
      <div class="special-day-link">▶ İzle</div>
    </div>
    <button class="special-day-close" onclick="yoBannerKapat(event,${yil})" title="Kapat">✕</button>
  </div>`;
}
function yoBannerKapat(e,yil){
  e.stopPropagation();
  localStorage.setItem('yo-kapandi-'+yil,'1');
  yoBanner();
}

// ── Sunum ─────────────────────────────────────────────────────────────
let yoDurum=null;  // {kartlar, i, ses, sessiz}

// sahip verilmezse: kendi özetim (canlı hesap). Verilirse: akışta paylaşılmış,
// donmuş kartlar (paylaşıldığı anki hâli) — başkası da izleyebilir.
function yoAc(sahip,yilParam){
  let yil, kartlar;
  if(sahip){
    const kayit=(((db.users||{})[sahip]||{}).yilOzeti||{})[yilParam];
    if(!kayit||!Array.isArray(kayit.kartlar)) return;
    yil=+yilParam; kartlar=kayit.kartlar;
  }else{
    yil=yoYil()||new Date().getFullYear();
    kartlar=yoKartlar(yil);
  }
  if(!kartlar.length) return;
  yoKapat();
  const kat=document.createElement('div');
  kat.id='yoKatman';
  kat.innerHTML=`
    <div class="yo-cubuklar">${kartlar.map(()=>'<span><i></i></span>').join('')}</div>
    <button class="yo-dugme yo-ses" onclick="event.stopPropagation();yoSesDegistir()" title="Ses">🔊</button>
    <button class="yo-dugme yo-x" onclick="event.stopPropagation();yoKapat()" title="Kapat">✕</button>
    <div class="yo-sahne"></div>
    <div class="yo-ipucu">dokun →</div>`;
  kat.addEventListener('click',ev=>{
    // sol üçte bir = geri, gerisi = ileri
    // Düğmeye dokunuş sayfa çevirmesin. target.closest YETMEZ: paylaş düğmesi
    // tıklamada değiştiriliyordu, olay katmana ulaştığında düğme sayfadan
    // kopmuş oluyor ve closest boş dönüyordu → sayfa geri gidiyordu (Gökşin, 12.12).
    // composedPath tıklama ANINDAKİ yolu verir.
    const yol=ev.composedPath?ev.composedPath():[ev.target];
    if(yol.some(n=>n&&(n.tagName==='BUTTON'||(n.classList&&n.classList.contains('yo-son-dugmeler'))))) return;
    if(ev.clientX < window.innerWidth/3) yoGit(-1); else yoGit(1);
  });
  document.body.appendChild(kat);
  const sessiz=localStorage.getItem('yo-sessiz')==='1';
  const ses=new Audio(YO_MUZIK);
  ses.loop=true; ses.volume=0;
  yoDurum={kartlar, i:-1, ses, sessiz, yil, kendim:!sahip||sahip===me, izlenen:!!sahip};
  yoSesDugmesi();
  if(!sessiz) yoSesBaslat();
  yoGit(1);
}

function yoSesBaslat(){
  const s=yoDurum&&yoDurum.ses; if(!s) return;
  s.play().then(()=>{
    let v=0; const hedef=0.45;
    const t=setInterval(()=>{ v=Math.min(hedef,v+0.03); s.volume=v; if(v>=hedef) clearInterval(t); },120);
  }).catch(()=>{});
}
function yoSesDugmesi(){
  const b=document.querySelector('#yoKatman .yo-ses');
  if(b&&yoDurum) b.textContent=yoDurum.sessiz?'🔇':'🔊';
}
function yoSesDegistir(){
  if(!yoDurum) return;
  yoDurum.sessiz=!yoDurum.sessiz;
  localStorage.setItem('yo-sessiz',yoDurum.sessiz?'1':'0');
  if(yoDurum.sessiz) yoDurum.ses.pause(); else yoSesBaslat();
  yoSesDugmesi();
}

function yoGit(yon){
  if(!yoDurum) return;
  const n=yoDurum.kartlar.length;
  const yeni=yoDurum.i+yon;
  if(yeni<0) return;
  if(yeni>=n) return;            // son kartta ileri dokunuş bir şey yapmaz (düğmeler var)
  yoDurum.i=yeni;
  yoKartCiz(yon);
}

function yoKartCiz(yon){
  const {kartlar,i}=yoDurum;
  const k=kartlar[i];
  document.querySelectorAll('#yoKatman .yo-cubuklar span').forEach((c,ci)=>{
    c.className = ci<i ? 'dolu' : (ci===i ? 'simdi' : '');
  });
  const e=s=>(typeof escapeHtml==='function'?escapeHtml(String(s)):String(s));
  const sahne=document.querySelector('#yoKatman .yo-sahne');
  const ipucu=document.querySelector('#yoKatman .yo-ipucu');
  if(ipucu) ipucu.style.visibility = k.son ? 'hidden' : 'visible';
  sahne.innerHTML=`<div class="yo-kart ${yon<0?'yo-geri':''}">
    <div class="yo-ikon">${k.ikon}</div>
    <div class="yo-ust">${e(k.ust)}</div>
    ${k.sayi!=null?`<div class="yo-sayi" data-hedef="${k.sayi}">0</div><div class="yo-birim">${e(k.birim)}</div>`:''}
    ${k.baslik?`<div class="yo-baslik">${e(k.baslik)}</div>`:''}
    ${k.alt?`<div class="yo-alt">${e(k.alt)}</div>`:''}
    ${k.ek?`<div class="yo-ek">${e(k.ek)}</div>`:''}
    ${k.son?`<div class="yo-son-dugmeler">
        ${yoDurum.kendim&&!yoDurum.izlenen?yoPaylasDugmesi(yoDurum.yil):''}
        ${yoDurum.kendim&&!yoDurum.izlenen?`<button id="yoResimBtn" onclick="yoResimPaylas()">📤 Dışarıda paylaş</button>`:''}
        <button onclick="yoBastan()">↺ Baştan izle</button>
        <button onclick="yoKapat()">Kapat</button>
      </div>`:''}
  </div>`;
  const sayiEl=sahne.querySelector('.yo-sayi');
  if(sayiEl){
    const hedef=Number(sayiEl.dataset.hedef)||0, sure=900, t0=performance.now();
    const adim=t=>{ const p=Math.min(1,(t-t0)/sure); sayiEl.textContent=Math.round(hedef*(1-Math.pow(1-p,3))).toLocaleString('tr-TR'); if(p<1) requestAnimationFrame(adim); };
    requestAnimationFrame(adim);
    setTimeout(()=>{ if(sayiEl.isConnected) sayiEl.textContent=hedef.toLocaleString('tr-TR'); },sure+150);
  }
}

// ── Akışta paylaş (ADIM 2) ────────────────────────────────────────────
// Kayıt: users/<ben>/yilOzeti/<yıl> = {ts, kartlar}. Kartlar paylaşıldığı anki
// hâliyle DONDURULUR; sonradan kitap eklenince akıştaki kart değişmez.
// users düğümü zaten kişisel yazılıyor (KISISEL_AA_DUGUMLERI) → yeni aa-v4
// düğümü YOK, "dört yer" kuralına dokunmuyor.
function yoPaylasildiMi(yil){ return !!((((db.users||{})[me]||{}).yilOzeti||{})[yil]); }
function yoPaylasDugmesi(yil){
  return yoPaylasildiMi(yil)
    ? `<button disabled style="opacity:.6;cursor:default">✓ Akışta paylaşıldı</button>`
    : `<button id="yoPaylasBtn" onclick="yoAkistaPaylas(${yil})">📣 Akışta paylaş</button>`;
}
function yoAkistaPaylas(yil){
  if(!me||!db.users||!db.users[me]) return;
  const temiz=yoKartlar(yil).map(k=>{
    const o={}; ['ikon','ust','sayi','birim','baslik','alt','ek','son'].forEach(a=>{ if(k[a]!=null&&k[a]!=='') o[a]=k[a]; });
    return o;
  });
  if(!temiz.length) return;
  const u=db.users[me];
  u.yilOzeti=Object.assign({}, u.yilOzeti||{}, {[yil]:{ts:Date.now(), kartlar:temiz}});
  saveDb();
  if(typeof renderFeed==='function') try{ renderFeed(); }catch(e){}
  const b=document.getElementById('yoPaylasBtn');
  if(b){ b.textContent='✓ Akışta paylaşıldı'; b.disabled=true; b.style.cursor='default'; b.style.opacity='.75'; }
}
function yoAkistanKaldir(yil){
  const u=db.users&&db.users[me];
  if(!u||!u.yilOzeti||!u.yilOzeti[yil]) return;
  const yeni=Object.assign({},u.yilOzeti); delete yeni[yil];
  if(Object.keys(yeni).length) u.yilOzeti=yeni; else delete u.yilOzeti;
}
// Akış kartının gövdesi (feed.js çağırır).
function yoAkisKartiHtml(card){
  const e=s=>(typeof escapeHtml==='function'?escapeHtml(String(s)):String(s));
  const kartlar=card.kartlar||[];
  const son=kartlar.find(k=>k.son);
  const ozet=kartlar.filter(k=>!k.son).slice(0,4).map(k=>`<div class="yo-mini">
      <span class="yo-mini-ikon">${k.ikon||''}</span>
      <span class="yo-mini-deger">${e(k.sayi!=null?`${k.sayi} ${k.birim||''}`:(k.baslik||''))}</span>
      <span class="yo-mini-ust">${e(k.ust||'')}</span>
    </div>`).join('');
  const sil=card.u===me?`<div class="feed-del-wrap"><button class="feed-del-x" onclick="startFeedEventDelete(this,'yil_ozeti','${card.yil}')" title="Akıştan kaldır">✕</button></div>`:'';
  return `${sil}
    <div style="font-family:'Crimson Pro',serif;font-size:.93rem;color:var(--ink);line-height:1.5">
      ✨ <strong>${e(card.userName)}</strong>, ${card.yil} okuma yolculuğunu paylaştı.
    </div>
    <div class="yo-mini-izgara">${ozet}</div>
    ${son?`<div style="font-family:'Crimson Pro',serif;font-size:.9rem;margin-top:.4rem">${son.ikon||''} <strong>${e(son.baslik||'')}</strong> <span style="opacity:.7;font-style:italic">${e(son.alt||'')}</span></div>`:''}
    <div onclick="yoAc('${card.u}','${card.yil}')" style="font-family:'Space Mono',monospace;font-size:.62rem;color:var(--gold);margin-top:.5rem;cursor:pointer">▶ sunumu izle</div>`;
}

// ── Dışarıda paylaş: tek resim (ADIM 3) ───────────────────────────────
// 1080×1920 (telefon ekranı / Instagram hikâyesi). Perili kütüphane süsü,
// altta solda karekod (site adresi), sağda Gökşin'in altın imzası.
// Veritabanına HİÇBİR ŞEY yazmaz; resim telefonun kendi paylaş menüsüne gider,
// desteklemeyen tarayıcıda indirilir.
const YO_RESIM_W=1080, YO_RESIM_H=1920;
const YO_SITE='https://hggunay.github.io/project_ashbless/';   // karekod da bu adres (yo-karekod.png)
function yoGorselYukle(src){
  return new Promise(ok=>{ const im=new Image(); im.onload=()=>ok(im); im.onerror=()=>ok(null); im.src=src; });
}
function yoSigdir(ctx,metin,maxW,boyut,stil,aile,min){
  let b=boyut;
  do{ ctx.font=`${stil} ${b}px ${aile}`; if(ctx.measureText(metin).width<=maxW) return b; b-=2; }while(b>(min||18));
  return b;
}
function yoKoseSusu(ctx,x,y,sx,sy){
  // köşe kıvrımı: iki çeyrek yay + elmas
  ctx.save(); ctx.translate(x,y); ctx.scale(sx,sy);
  ctx.beginPath(); ctx.arc(0,0,46,0,Math.PI/2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0,0,30,0,Math.PI/2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0,-10); ctx.lineTo(10,0); ctx.lineTo(0,10); ctx.lineTo(-10,0); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(60,0); ctx.quadraticCurveTo(90,-14,120,0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0,60); ctx.quadraticCurveTo(-14,90,0,120); ctx.stroke();
  ctx.restore();
}
function yoAyrac(ctx,y,genislik){
  const cx=YO_RESIM_W/2;
  ctx.save(); ctx.globalAlpha=.55;
  ctx.beginPath(); ctx.moveTo(cx-genislik/2,y); ctx.lineTo(cx-18,y); ctx.moveTo(cx+18,y); ctx.lineTo(cx+genislik/2,y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx,y-7); ctx.lineTo(cx+7,y); ctx.lineTo(cx,y+7); ctx.lineTo(cx-7,y); ctx.closePath(); ctx.fill();
  ctx.restore();
}
// Ön katman: çerçeve, yazılar, karekod, imza — SAYDAM zemin üstüne bir kez çizilir.
// Zemin (ışık + toz) her karede ayrıca çizilir; resimde t=0 karesi kullanılır.
async function yoOnKatman(kartlar,yil,ad){
  try{ await Promise.all([
    document.fonts.load('700 60px "Playfair Display"'), document.fonts.load('italic 400 40px "Crimson Pro"'),
    document.fonts.load('400 40px "Crimson Pro"'), document.fonts.load('400 24px "Space Mono"')]); }catch(e){}
  const [imza,karekod]=await Promise.all([yoGorselYukle('yo-imza.png'),yoGorselYukle('yo-karekod.png')]);
  const c=document.createElement('canvas'); c.width=YO_RESIM_W; c.height=YO_RESIM_H;
  const x=c.getContext('2d');
  const ALTIN='#c9a227', ALTIN2='#e8c85a', PARS='#f5edd6';
  // çerçeve
  x.strokeStyle=ALTIN; x.fillStyle=ALTIN; x.lineWidth=2;
  x.globalAlpha=.85; x.strokeRect(44,44,992,1832);
  x.globalAlpha=.45; x.lineWidth=1; x.strokeRect(60,60,960,1800); x.globalAlpha=1; x.lineWidth=2;
  yoKoseSusu(x,60,60,1,1); yoKoseSusu(x,1020,60,-1,1); yoKoseSusu(x,60,1860,1,-1); yoKoseSusu(x,1020,1860,-1,-1);
  // başlık
  x.textAlign='center'; x.textBaseline='alphabetic';
  x.fillStyle=ALTIN; x.font='400 26px "Space Mono", monospace';
  x.fillText('✦  O K U M A   Y O L C U L U Ğ U  ✦',540,190);
  x.fillStyle=ALTIN2; x.font='700 150px "Playfair Display", serif'; x.fillText(String(yil),540,345);
  if(ad){ x.fillStyle=PARS; x.globalAlpha=.85; yoSigdir(x,ad,760,48,'italic 400','"Crimson Pro", serif'); x.fillText(ad,540,410); x.globalAlpha=1; }
  x.strokeStyle=ALTIN; x.fillStyle=ALTIN; yoAyrac(x,455,560);
  // satırlar
  const satirlar=kartlar.filter(k=>!k.son), son=kartlar.find(k=>k.son);
  const ust=500, alt=son?1440:1560;
  const h=Math.min(150,(alt-ust)/Math.max(1,satirlar.length));
  satirlar.forEach((k,i)=>{
    const y=ust+i*h;
    x.textAlign='center'; x.font=`${Math.round(h*.42)}px serif`; x.fillStyle=PARS; x.fillText(k.ikon||'',165,y+h*.62);
    x.textAlign='left';
    x.fillStyle=ALTIN; x.font='400 22px "Space Mono", monospace'; x.fillText(String(k.ust||'').toLocaleUpperCase('tr'),250,y+h*.36);
    const deger=k.sayi!=null?`${Number(k.sayi).toLocaleString('tr-TR')} ${k.birim||''}`:(k.baslik||'');
    x.fillStyle=PARS; yoSigdir(x,deger,720,Math.round(h*.34),'700','"Playfair Display", serif',24); x.fillText(deger,250,y+h*.72);
    const kucuk=[k.alt,k.ek].filter(Boolean).join(' · ');
    if(kucuk&&h>=120){ x.fillStyle=PARS; x.globalAlpha=.6; yoSigdir(x,kucuk,720,24,'italic 400','"Crimson Pro", serif',16); x.fillText(kucuk,250,y+h*.92); x.globalAlpha=1; }
    if(i<satirlar.length-1){ x.save(); x.strokeStyle=ALTIN; x.globalAlpha=.18; x.lineWidth=1; x.beginPath(); x.moveTo(150,y+h); x.lineTo(930,y+h); x.stroke(); x.restore(); }
  });
  // okur tipi
  if(son){
    x.strokeStyle=ALTIN; x.fillStyle=ALTIN; yoAyrac(x,1465,420);
    x.textAlign='center';
    x.font='70px serif'; x.fillStyle=PARS; x.fillText(son.ikon||'',540,1560);
    x.fillStyle=ALTIN2; yoSigdir(x,son.baslik||'',760,62,'700','"Playfair Display", serif'); x.fillText(son.baslik||'',540,1632);
    if(son.alt){ x.fillStyle=PARS; x.globalAlpha=.8; x.font='italic 400 32px "Crimson Pro", serif'; x.fillText(son.alt,540,1678); x.globalAlpha=1; }
  }
  // alt köşeler: solda karekod, sağda imza
  if(karekod){
    x.save(); x.fillStyle=PARS; x.globalAlpha=.95; x.fillRect(126,1652,136,136); x.restore();
    x.drawImage(karekod,130,1656,128,128);
    x.textAlign='left'; x.fillStyle=ALTIN; x.globalAlpha=.7; x.font='400 17px "Space Mono", monospace';
    x.fillText('The Armchair',278,1748); x.fillText('Adventurers',278,1772); x.globalAlpha=1;
  }
  if(imza){ const ih=190, iw=imza.width*ih/imza.height; x.globalAlpha=.92; x.drawImage(imza,950-iw,1792-ih,iw,ih); x.globalAlpha=1; }
  return c;
}

// Toz zerreleri: her biri kapalı bir yörüngede süzülür ve kendi ritminde
// parıldar → video döngüsü dikişsiz (t ve t+SURE aynı kare).
const YO_VIDEO_SURE=5;   // saniye
function yoZerreler(yil){
  let t=yil*9301+49297; const rnd=()=>((t=(t*9301+49297)%233280)/233280);
  const z=[];
  // ince toz + birkaç büyük, parlayan "ışık böceği"
  for(let i=0;i<170;i++){
    const iri=i<26;
    z.push({x:rnd()*1080, y:rnd()*1920, r:iri?(2.6+rnd()*2.8):(0.8+rnd()*1.8), a:iri?(.45+rnd()*.4):(.15+rnd()*.4), iri,
      ax:30+rnd()*70, ay:60+rnd()*140, fx:1+Math.floor(rnd()*2), fy:1, faz:rnd()*6.283, pf:1+Math.floor(rnd()*3), pfaz:rnd()*6.283});
  }
  return z;
}
function yoZeminCiz(x,zerreler,t){   // t: 0..1 (döngü içindeki yer)
  const nefes=.5+.5*Math.sin(t*6.283);             // mum ışığı: 0..1
  const titre=.5+.5*Math.sin(t*6.283*3+1.1);        // hafif titreşim
  const g=x.createRadialGradient(540,600,60,540,860,900+nefes*420);
  g.addColorStop(0,`rgb(${70+nefes*45+titre*10},${48+nefes*30+titre*6},${18+nefes*10})`);
  g.addColorStop(.5,`rgb(${34+nefes*10},${23+nefes*6},${10+nefes*3})`);
  g.addColorStop(1,'#0b0703');
  x.fillStyle=g; x.fillRect(0,0,YO_RESIM_W,YO_RESIM_H);
  // üstte ikinci, yumuşak bir hale (lamba)
  const h=x.createRadialGradient(540,250,10,540,250,420);
  h.addColorStop(0,`rgba(232,200,90,${(.10+nefes*.16).toFixed(3)})`); h.addColorStop(1,'rgba(232,200,90,0)');
  x.fillStyle=h; x.fillRect(0,0,YO_RESIM_W,800);
  zerreler.forEach(p=>{
    const px=p.x+p.ax*Math.sin(t*6.283*p.fx+p.faz);
    const py=p.y+p.ay*Math.sin(t*6.283*p.fy+p.faz*1.3);
    const al=p.a*(.35+.65*(.5+.5*Math.sin(t*6.283*p.pf+p.pfaz)));
    if(p.iri){
      const hg=x.createRadialGradient(px,py,0,px,py,p.r*5);
      hg.addColorStop(0,`rgba(255,226,140,${al.toFixed(3)})`); hg.addColorStop(1,'rgba(255,226,140,0)');
      x.fillStyle=hg; x.beginPath(); x.arc(px,py,p.r*5,0,6.283); x.fill();
    }
    x.fillStyle=`rgba(240,210,110,${al.toFixed(3)})`; x.beginPath(); x.arc(px,py,p.r,0,6.283); x.fill();
  });
}
async function yoResimCiz(kartlar,yil,ad){
  const on=await yoOnKatman(kartlar,yil,ad);
  const c=document.createElement('canvas'); c.width=YO_RESIM_W; c.height=YO_RESIM_H;
  const x=c.getContext('2d');
  yoZeminCiz(x,yoZerreler(yil),0); x.drawImage(on,0,0);
  return await new Promise(ok=>c.toBlob(ok,'image/png'));
}
// Kısa, sessiz, döngülü video. Telefon desteklemiyorsa null döner → resme düşülür.
function yoVideoTuru(){
  if(typeof MediaRecorder==='undefined'||!HTMLCanvasElement.prototype.captureStream) return null;
  return ['video/mp4;codecs=avc1','video/mp4','video/webm;codecs=vp9','video/webm']
    .find(t=>{ try{ return MediaRecorder.isTypeSupported(t); }catch(e){ return false; } })||null;
}
async function yoVideoCiz(kartlar,yil,ad){
  const tur=yoVideoTuru(); if(!tur) return null;
  const on=await yoOnKatman(kartlar,yil,ad);
  const zerreler=yoZerreler(yil);
  const c=document.createElement('canvas'); c.width=YO_RESIM_W; c.height=YO_RESIM_H;
  const x=c.getContext('2d');
  const kare=t=>{ yoZeminCiz(x,zerreler,t); x.drawImage(on,0,0); };
  kare(0);
  const akis=c.captureStream(30);
  const kayit=new MediaRecorder(akis,{mimeType:tur, videoBitsPerSecond:2000000});
  const parca=[];
  kayit.ondataavailable=e=>{ if(e.data&&e.data.size) parca.push(e.data); };
  const bitti=new Promise(ok=>{ kayit.onstop=ok; });
  kayit.start();
  const t0=performance.now(), sure=YO_VIDEO_SURE*1000;
  await new Promise(ok=>{
    const adim=()=>{ const g=performance.now()-t0; kare((g%sure)/sure); if(g<sure) requestAnimationFrame(adim); else ok(); };
    requestAnimationFrame(adim);
  });
  kayit.stop(); akis.getTracks().forEach(tr=>tr.stop());
  await bitti;
  const blob=new Blob(parca,{type:tur.split(';')[0]});
  return blob.size?blob:null;
}
// İki dokunuş: 1) hazırla (video ~5 sn sürer) 2) paylaş. Tarayıcılar paylaş
// menüsünü yalnız taze bir dokunuşla açıyor; 5 sn kayıttan sonra ilk
// dokunuşun izni dolmuş olur, o yüzden paylaşım ikinci dokunuşta.
let yoHazirDosya=null;
async function yoResimPaylas(){
  if(!yoDurum) return;
  const b=document.getElementById('yoResimBtn');
  if(yoHazirDosya){ return yoDosyaGonder(yoHazirDosya); }
  if(b){ b.textContent='⏳ Hazırlanıyor…'; b.disabled=true; }
  try{
    const ad=(db.users&&db.users[me]&&db.users[me].displayName)||'';
    let blob=null, uzanti='png';
    try{ blob=await yoVideoCiz(yoDurum.kartlar,yoDurum.yil,ad); }catch(e){ console.warn('video',e); blob=null; }
    if(blob){ uzanti=blob.type.indexOf('mp4')>-1?'mp4':'webm'; }
    else{ blob=await yoResimCiz(yoDurum.kartlar,yoDurum.yil,ad); }
    if(!blob) throw new Error('dosya yok');
    yoHazirDosya=new File([blob],`okuma-yolculugu-${yoDurum.yil}.${uzanti}`,{type:blob.type||'image/png'});
    if(b&&b.isConnected){ b.textContent='📤 Paylaş'; b.disabled=false; b.classList.remove('yo-pop'); void b.offsetWidth; b.classList.add('yo-pop'); }
    yoPanoNotu();
  }catch(e){
    console.warn('yoResimPaylas',e);
    if(typeof notify==='function') notify('⚠️','Paylaşım dosyası hazırlanamadı.');
    if(b&&b.isConnected){ b.textContent='📤 Dışarıda paylaş'; b.disabled=false; }
  }
}
// Talimat paylaşım menüsü AÇILMADAN önce görünsün (12.12, Gökşin: "başkası nasıl bilsin").
// Kopyalama ise Paylaş dokunuşunda yapılır: panoya yazmak taze bir dokunuş ister.
function yoPanoNotu(){
  const k=document.getElementById('yoKatman'); if(!k||k.querySelector('.yo-pano')) return;
  const kutu=k.querySelector('.yo-son-dugmeler'); if(!kutu) return;
  kutu.insertAdjacentHTML('afterend','<div class="yo-pano">📋 Paylaş’a basınca davet yazısı kopyalanır.<br><b>Açıklama kutusuna basılı tut → Yapıştır.</b></div>');
}
async function yoBaglantiKopyala(){
  const yil=yoDurum?yoDurum.yil:'';
  const metin=`✨ ${yil} okuma yolculuğum
Sen de kendi rafını kur 📚
${YO_SITE}`;
  try{ await navigator.clipboard.writeText(metin); return true; }catch(e){ return false; }
}
async function yoDosyaGonder(dosya){
  await yoBaglantiKopyala();
  try{
    if(navigator.canShare&&navigator.canShare({files:[dosya]})){
      // ⚠️ share'e `text` EKLEME (12.12): dosya + yazı birlikte gidince WhatsApp
      // "dosya biçimi desteklenmiyor" dedi. Yazı yerine panoya kopyalanıyor
      // (yoBaglantiKopyala), kullanıcı açıklama alanına yapıştırıyor.
      await navigator.share({files:[dosya]});
      return;
    }
  }catch(e){ if(e&&e.name==='AbortError') return; console.warn('share',e); }
  const a=document.createElement('a'); a.href=URL.createObjectURL(dosya); a.download=dosya.name;
  document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },2000);
}

// Düğmelerde akıştaki tepki düğmeleriyle aynı "pop" (dokunuş hissedilsin).
document.addEventListener('click',ev=>{
  const b=ev.target.closest&&ev.target.closest('#yoKatman button');
  if(!b) return;
  b.classList.remove('yo-pop'); void b.offsetWidth; b.classList.add('yo-pop');
  b.addEventListener('animationend',()=>b.classList.remove('yo-pop'),{once:true});
},true);

function yoBastan(){ if(!yoDurum) return; yoDurum.i=-1; yoGit(1); }

function yoKapat(){
  if(yoDurum&&yoDurum.ses){ try{ yoDurum.ses.pause(); }catch(e){} }
  yoDurum=null; yoHazirDosya=null;
  const k=document.getElementById('yoKatman'); if(k) k.remove();
}
document.addEventListener('keydown',ev=>{
  if(!yoDurum) return;
  if(ev.key==='Escape') yoKapat();
  else if(ev.key==='ArrowRight') yoGit(1);
  else if(ev.key==='ArrowLeft') yoGit(-1);
});

// ── Görünüş (index.html'e dokunmamak için burada) ─────────────────────
(function(){
  const st=document.createElement('style');
  st.textContent=`
#yoKatman{position:fixed;inset:0;z-index:100000;background:radial-gradient(ellipse at 50% 30%,#3a2a12 0%,#1a1208 70%);color:var(--parchment,#f5edd6);display:flex;align-items:center;justify-content:center;user-select:none;-webkit-tap-highlight-color:transparent;overflow:hidden;}
#yoKatman::before{content:'';position:absolute;inset:0;background-image:radial-gradient(1px 1px at 20% 30%,#e8c85a88,transparent),radial-gradient(1px 1px at 70% 60%,#e8c85a66,transparent),radial-gradient(1.5px 1.5px at 40% 80%,#e8c85a55,transparent),radial-gradient(1px 1px at 85% 20%,#e8c85a77,transparent);animation:yoParilti 6s ease-in-out infinite alternate;pointer-events:none;}
@keyframes yoParilti{from{opacity:.4}to{opacity:1}}
.yo-cubuklar{position:absolute;top:14px;left:14px;right:14px;display:flex;gap:4px;}
.yo-cubuklar span{flex:1;height:3px;border-radius:2px;background:#ffffff26;overflow:hidden;}
.yo-cubuklar span i{display:block;height:100%;width:0;background:var(--gold,#c9a227);transition:width .4s;}
.yo-cubuklar span.dolu i,.yo-cubuklar span.simdi i{width:100%;}
.yo-dugme{position:absolute;top:26px;background:none;border:none;color:var(--parchment-dark,#e8d9b5);font-size:1.25rem;cursor:pointer;opacity:.7;padding:.4rem;}
.yo-x{right:10px}.yo-ses{right:48px}
.yo-sahne{width:min(88vw,420px);text-align:center;position:relative;}
.yo-kart{animation:yoGel .55s cubic-bezier(.2,.8,.2,1);}
.yo-kart.yo-geri{animation-name:yoGelGeri;}
@keyframes yoGel{from{opacity:0;transform:translateX(40px) scale(.96)}to{opacity:1;transform:none}}
@keyframes yoGelGeri{from{opacity:0;transform:translateX(-40px) scale(.96)}to{opacity:1;transform:none}}
.yo-ikon{font-size:3.4rem;margin-bottom:.6rem;animation:yoZipla .8s ease-out;}
@keyframes yoZipla{0%{transform:scale(.3);opacity:0}60%{transform:scale(1.15);opacity:1}100%{transform:scale(1)}}
.yo-ust{font-family:'Space Mono',monospace;font-size:.75rem;letter-spacing:.12em;text-transform:uppercase;color:var(--gold,#c9a227);opacity:.85;}
.yo-sayi{font-family:'Playfair Display',serif;font-size:4.6rem;font-weight:700;color:var(--gold-light,#e8c85a);line-height:1.1;margin-top:.4rem;}
.yo-birim{font-family:'Crimson Pro',serif;font-size:1.3rem;font-style:italic;}
.yo-baslik{font-family:'Playfair Display',serif;font-size:clamp(1.3rem,6.5vw,1.9rem);overflow-wrap:anywhere;font-weight:700;color:var(--gold-light,#e8c85a);margin-top:.6rem;line-height:1.25;}
.yo-alt{font-family:'Crimson Pro',serif;font-size:1.2rem;margin-top:.5rem;}
.yo-ek{font-family:'Crimson Pro',serif;font-size:1rem;opacity:.7;margin-top:.9rem;font-style:italic;}
.yo-ipucu{position:absolute;bottom:22px;font-family:'Space Mono',monospace;font-size:.6rem;opacity:.35;letter-spacing:.1em;}
.yo-son-dugmeler{display:flex;flex-direction:column;align-items:center;gap:.55rem;margin-top:1.8rem;}.yo-son-dugmeler button{width:15rem;max-width:80vw;}
.yo-son-dugmeler button{font-family:'Space Mono',monospace;font-size:.75rem;padding:.6rem 1rem;border-radius:20px;border:1px solid var(--gold,#c9a227);background:#c9a2271a;color:var(--parchment,#f5edd6);cursor:pointer;}
.yo-banner{border-color:var(--gold,#c9a227);}
.yo-pano{font-family:'Crimson Pro',serif;font-size:1rem;margin:.9rem auto 0;max-width:22rem;line-height:1.4;padding:.6rem .8rem;border:1px solid rgba(212,175,95,.55);border-radius:10px;background:rgba(212,175,95,.12);color:#f3e6c4;}.yo-pano b{color:#ffd98a;}
@keyframes yoPop{0%{transform:scale(1)}35%{transform:scale(1.28)}60%{transform:scale(.94)}100%{transform:scale(1)}}
#yoKatman button.yo-pop{animation:yoPop .38s cubic-bezier(.34,1.56,.64,1);}
.yo-mini-izgara{display:grid;grid-template-columns:repeat(2,1fr);gap:.4rem;margin-top:.55rem;}
.yo-mini{background:rgba(201,162,39,.08);border:1px solid rgba(201,162,39,.25);border-radius:6px;padding:.4rem .5rem;display:flex;flex-direction:column;line-height:1.25;}
.yo-mini-ikon{font-size:1.1rem;}
.yo-mini-deger{font-family:'Playfair Display',serif;font-weight:700;font-size:.85rem;color:var(--ink);overflow-wrap:anywhere;}
.yo-mini-ust{font-family:'Space Mono',monospace;font-size:.55rem;opacity:.6;text-transform:uppercase;letter-spacing:.05em;}
`;
  document.head.appendChild(st);
})();
