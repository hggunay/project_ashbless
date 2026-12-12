// yil-ozeti.js — "📖 <yıl> Okuma Yolculuğum" (2026-12-12, Gökşin'in fikri)
// Diğer uygulamaların yıl sonu özetleri gibi: üstte banner → dokununca kartlar
// tek tek açılır (müzikli). Verisi olmayan kart ATLANIR.
// ADIM 1: banner + kartlar + müzik. ADIM 2: akışta paylaş + ✕. ADIM 3: resim + karekod.
// Canlı veriye YAZMAZ (adım 1) — yalnız db'den okur.

// Boşsa herkese açık; doluysa yalnız bu hesaplar görür (deneme dönemi).
const YO_TEST_HESAPLARI = ['hggunay'];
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
  yoDurum=null;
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
.yo-son-dugmeler{display:flex;gap:.6rem;justify-content:center;flex-wrap:wrap;margin-top:1.8rem;}
.yo-son-dugmeler button{font-family:'Space Mono',monospace;font-size:.75rem;padding:.6rem 1rem;border-radius:20px;border:1px solid var(--gold,#c9a227);background:#c9a2271a;color:var(--parchment,#f5edd6);cursor:pointer;}
.yo-banner{border-color:var(--gold,#c9a227);}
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
