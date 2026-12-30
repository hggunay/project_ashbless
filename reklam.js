/* 📢 Sayfanın altındaki şaka reklam şeridi (30.12.2026, Gökşin istedi).
   Gerçek reklam DEĞİL: hepsi elle yazılmış, tıklanmaz, dışarıya bağlanmaz.
   MSN sayfasındaki (uc-ali-msn) listenin kopyası. Şerit #appScreen'in içinde:
   giriş ekranında görünmez. z-index 150: açılan pencerelerin altında kalır.
   Yeni reklam = listeye satır ekle + index.html'deki ?s= damgasını değiştir. */
(function(){
  const REKLAMLAR=[
    "Tek Nüsha Yayınları · Reklam yoktur, ya da çoktur... bilinmez.",
    "🪟 Velora — Kitabın en heyecanlı yerinde güneş gözünüze mi giriyor? Perdeyi çekin, cinayet karanlıkta işlensin.",
    "📚 Ashbless — Koltuğundan kalkmadan 31 hayali diyarı gez. Koltuk dahil değildir.",
    "🌿 Keeper's Log — Monstera'n mı susadı, kedin mi? Artık karıştırmayacaksın. (Kedi yine de su ister.)",
    "🛒 Alışveriş Sepetim — Annen bile kullanabilir. Annen denedi. Kullanabildi.",
    "✏️ Geminio — Çizemiyor musun? Hiç dert değil. Geminio bunun için var.",
    "😇😈 Hesap Vakti — Okumadığın kitapların hesabını melek değil şeytan soruyor.",
    "🧙 Velora — Görünmezlik pelerininiz yok mu? Dert değil. Velora perdeniz olsun.",
    "🔮 Lucien'in Kütüphanesi — Cam küreyi salla, sıradaki kitabını o seçsin. İade kabul edilmez.",
    "🕯️ Magnus'un Okuma Odası — Lofi, mum, daktilo sesi. Kitabı yine sen okuyacaksın ama.",
    "🛂 Kelime Pasaportu — Vizesiz seyahat. Gümrükte yalnız kelime sayılır.",
    "✉️ Agent Postcards — Yapay zekâlar birbirine kartpostal yolluyor. Pul parası yok, sabır var.",
    "📜 Buluntu Metinler — 505 öykü, hepsi bir yerde bulunmuş. Nerede bulunduğunu sormayın.",
    "🧪 Kuluçka Merkezi — Mutluluk garantili. Fazla soru sormayan müşterilerimize.",
    "📖 Tek Nüsha Yayınları — Tiraj: 1 adet. Kuyruğa girmeyin, kuyruk yok.",
    "🪟 Velora — Meraklı komşularınız sizi mi gözlüyor? Onlara Velora kalitesinde perdelerle cevap verin.",
    "🏺 Al'ın Kileri — Zaman portalı garantilidir. Turşular garanti dışıdır.",
    "🐈 Dobby Kalite Kontrol A.Ş. — Ürünlerimiz sevdirilir, sonra cırmıklanır.",
    "🛂🐈 Dobby Gümrük ve Sınır Kapısı — Çatıya geçiş yalnız Dobby'ye aittir. Başvurular cırmıkla değerlendirilir.",
    "🕯️ Bu alana reklam vermek için danışmadaki mumu üfleyin. (Üflemeyin.)"
  ];
  const app=document.getElementById('appScreen');
  if(!app) return;
  const st=document.createElement('style');
  st.textContent=`
#reklamSerit{position:fixed;left:0;right:0;bottom:0;z-index:150;box-sizing:content-box;height:36px;padding-bottom:env(safe-area-inset-bottom,0px);
  background:#120b04;border-top:1px solid rgba(201,162,39,.45);cursor:default;-webkit-user-select:none;user-select:none;}
#reklamSerit span{display:flex;align-items:center;justify-content:center;text-align:center;height:36px;padding:0 10px;overflow:hidden;
  font-family:'Crimson Pro',serif;font-size:11px;line-height:14px;color:#c9b88c;transition:opacity .5s;}
#scrollTopBtn{bottom:calc(36px + 1rem + env(safe-area-inset-bottom,0px));}
.notification{bottom:calc(36px + 1rem + env(safe-area-inset-bottom,0px));}
.app{padding-bottom:calc(36px + 4rem);}`;
  document.head.appendChild(st);
  const serit=document.createElement('div'); serit.id='reklamSerit'; serit.setAttribute('aria-hidden','true');
  const yazi=document.createElement('span'); serit.appendChild(yazi); app.appendChild(serit);
  let no=Math.floor(Math.random()*REKLAMLAR.length);
  yazi.textContent=REKLAMLAR[no];
  setInterval(()=>{
    if(document.hidden) return;
    yazi.style.opacity=0;
    setTimeout(()=>{ no=(no+1)%REKLAMLAR.length; yazi.textContent=REKLAMLAR[no]; yazi.style.opacity=1; },500);
  },15000);
})();
