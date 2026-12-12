// feed.js — Ana Sayfa (Feed) + Günlük (Journal) + Özel Notlar modülü (Ö40, 2026-08-04)
// index.html'teki ana <script> bloğundan ÖNCE yükleniyor,
// bu yüzden buradaki fonksiyonlar ana bloktan çağrılabilir.
// NOT: escapeHtml BİLEREK burada DEĞİL — tüm uygulama genelinde (rozetler, kitap rafı,
// modal, series.js vb.) kullanılan paylaşılan bir yardımcı, ana dosyada kaldı.
// PAGE_SIZE de ana dosyada kaldı (Hikayeler ve Kitap Rafı sayfalaması da onu kullanıyor).

let feedFilter='all';
let lastFeedVisit=0;
let feedPage=1, journalPage=1, privateNotesPage=1;

// Feed kartındaki kitap başlığına tıklanınca çağrılır. openBook() kitabı
// targetBooks() = db.books[viewing||me] içinde arıyor; kart başka bir
// kullanıcıya aitse ve o kullanıcı şu an "viewing" değilse kitap orada
// bulunamıyor ve modal sessizce açılmıyordu. viewMember()/stopViewing()
// zaten uygulamanın geri kalanında (avatar/isim tıklaması) kullanılan,
// test edilmiş context-değiştirme yolu — burada da onu kullanıyoruz.
// Bkz. ö40-devir-teslim-notu #5.
function openBookFromFeed(owner,bookId){
  if(owner===me){ if(viewing) stopViewing(); }
  else if(owner!==viewing){ viewMember(owner); }
  openBook(bookId);
}

function filterFeed(f,el){
  feedFilter=f; feedPage=1;
  document.querySelectorAll('#feed .filter-tab').forEach(t=>t.classList.remove('active'));
  if(el) el.classList.add('active');
  renderFeed();
}

function getFeedCards(){
  let cards=[];
  Object.keys(db.users).forEach(u=>{
    const user=db.users[u];
    // Gizli profil — sahibi hariç kimse akışta göremesin
    if(u!==me&&user&&user.publicProfile===false) return;
    const books=db.books[u]||[];
    books.forEach(b=>{
      if(b.review&&b.review.trim()){
        cards.push({
          type:'review', u, userName:user.displayName, userAvatar:user.avatar||'📚',
          bookId:b.id, bookTitle:b.title, author:b.author,
          rating:b.rating||0, text:b.review, ts:b.reviewTs||b.addedAt||0,
          reactions:b.reviewReactions||{},
        });
      }
      (b.quotes||[]).forEach((q,qi)=>{
        cards.push({
          type:'quote', u, userName:user.displayName, userAvatar:user.avatar||'📚',
          bookId:b.id, bookTitle:b.title, author:b.author,
          text:q.text, page:q.page, ts:q.ts||b.addedAt||0, quoteIdx:qi,
          reactions:q.reactions||{},
        });
      });
    });
    const stories=(db.stories&&db.stories[u])||[];
    stories.filter(s=>s.status==='read').forEach(s=>{
      cards.push({
        type:'story', u, userName:user.displayName, userAvatar:user.avatar||'📚',
        storyId:s.id, bookTitle:s.title, author:s.author,
        rating:s.rating||0, source:s.source, link:s.link, sourceBook:s.sourceBook||null, tur:s.tur||null,
        ts:s.addedAt||0, reactions:s.reactions||{},
      });
    });
    const seriesEvs=(db.seriesEvents&&db.seriesEvents[u])||[];
    seriesEvs.forEach(ev=>{
      cards.push({
        type:'series_event', u, userName:user.displayName, userAvatar:user.avatar||'📚',
        seriesEventId:ev.id, seriesName:ev.seriesName, bookTitle:ev.bookTitle,
        eventType:ev.type, ts:ev.ts||0, reactions:ev.reactions||{},
      });
    });
    const countryEvs=(db.countryEvents&&db.countryEvents[u])||[];
    countryEvs.forEach(ev=>{
      cards.push({
        type:'country_event', u, userName:user.displayName, userAvatar:user.avatar||'📚',
        countryEventId:ev.id, country:ev.country, bookTitle:ev.bookTitle, author:ev.author,
        ts:ev.ts||0, reactions:ev.reactions||{},
      });
    });
    // Hayali diyar keşifleri — ülke kartının (country_event) kardeşi.
    // diyarTestModu() kapısı 2026-08-22'de kilit açılınca fiilen kalktı
    // (artık herkese true döner). Çağrı BIRAKILDI: ileride harita yeniden
    // kademeli açılırsa kartların da onunla birlikte gizlenmesi gerekiyor —
    // kapıyı silmek o bağı koparırdı.
    if(typeof diyarTestModu!=='function'||diyarTestModu()){
      const realmEvs=(db.realmEvents&&db.realmEvents[u])||[];
      realmEvs.forEach(ev=>{
        const diyar=(typeof DIYAR_KATALOG!=='undefined'?DIYAR_KATALOG:[]).find(d=>d.id===ev.diyarId);
        if(!diyar) return;                       // katalogdan kalkmış diyar: kart üretme
        // ⚠️ RETROAKTİF KİTAP KART ÜRETMEZ — ama HARİTADAN DA SİLİNMEZ.
        // Bu asimetri kasıtlı ve badges.js'teki "retroaktif sözleşmesi" ile aynı
        // mantıkta: harita bir KOLEKSİYON (geçmişte okunan da sayılmalı), akış
        // kartı ise bir DUYURU. Retroaktif kitapta genelde endDate yok, olayın
        // tarihi addedAt yani BUGÜN oluyor; süzülmezse biri 20 eski kitabını
        // girdiğinde akışın tepesine 20 taze keşif kartı düşerdi. Ülke kartı da
        // (checkAndAddCountryEvent / backfillCountryEvents) aynı sebeple
        // retroaktifi dışlıyor.
        if(ev.kaynak==='kitap'){
          const kitap=((db.books&&db.books[u])||[]).find(b=>b.id===ev.kaynakId);
          if(kitap&&kitap.retroactive) return;
        }
        cards.push({
          type:'realm_event', u, userName:user.displayName, userAvatar:user.avatar||'📚',
          realmEventId:ev.id, diyarId:ev.diyarId, diyarAd:diyar.ad,
          // Sahne tercihi kişiye özel (localStorage) — başkasının kartında
          // benim tercihimi göstermek yanlış olur, o yüzden hep ilk sahne.
          diyarGorsel:((diyar.sahneler||[])[0]||{}).dosya||'',
          bookTitle:ev.baslik, author:ev.yazar||null,
          ts:new Date(ev.ts).getTime()||ev.id||0, reactions:{},
        });
      });
    }
    /* Oyun rekorları. Ayrı bir olay listesi YOK — kart doğrudan skor kaydından
       üretiliyor (users/<kişi>/oyunlar/skor/<oyun>). Böylece bir oyunun her
       rekoru akışta AYNI kartı yeniliyor, arka arkaya beş rekor kıran biri
       akışı doldurmuyor; kart kimliğine rekorTs girdiği için de yeni rekor
       yeni bir duyuru sayılıyor (rozet kartıyla aynı yaklaşım).
       İlk skor kart üretmez: o bir rekor değil, ölçünün kendisi.

       ⚠️ KART HERKESE AÇIK, SEKME DEĞİL (2026-09-20, Gökşin'in kararı:
       "önden spoiler gösterimi yapalım"). Yani oyunlar sekmesi hâlâ test
       hesaplarında ama rekor kartını bütün üyeler görüyor — özellik
       geldiğinde merak uyansın diye. Kartın "oyna" bağlantısı ise
       oyunModu()'na bağlı (aşağıda), yoksa kapıyı kartın üstünden
       dolaşmak mümkün olurdu. */
    const oyunSkorlari=(user.oyunlar&&user.oyunlar.skor)||{};
    Object.keys(oyunSkorlari).forEach(oyunId=>{
      const s=oyunSkorlari[oyunId];
      if(!s||typeof s.enIyi!=='number'||typeof s.onceki!=='number'||!s.rekorTs) return;
      const oyun=(typeof OYUN_LISTESI!=='undefined'?OYUN_LISTESI:[]).find(o=>o.id===oyunId);
      if(!oyun) return;                          // listeden kalkmış oyun: kart üretme
      cards.push({
        type:'oyun_rekor', u, userName:user.displayName, userAvatar:user.avatar||'📚',
        oyunId, oyunAd:oyun.ad, oyunIkon:oyun.ikon||'🎮',
        bookTitle:oyun.kitap||'', skor:s.enIyi, onceki:s.onceki,
        skorAdi:(typeof oyunSkorAdi==='function'?oyunSkorAdi(oyun):(oyun.skorAdi||'puan')),
        ts:s.rekorTs, reactions:{},
      });
    });
    /* Buluntu Metinler keşifleri (2026-09-23). Rekor kartı gibi AYRI olay
       listesi yok — kart keşif kaydından üretiliyor (users/<kişi>/oyunlar/kesif).
       Gökşin: "başlıkları saklamayalım ama linkler mutlaka gizli olsun" →
       kartta başlık + yazar var, BAĞLANTI YOK. */
    /* DESTE (2026-09-24): birlikte bulunan kısa öyküler (`deste` = ana öykünün
       kimliği) TEK kart; kart kimliği ana öykününki → tepki anahtarı tek öyküyle aynı kalıp. */
    const kesifler=(user.oyunlar&&user.oyunlar.kesif)||{};
    const desteler={};
    Object.keys(kesifler).forEach(oykuId=>{
      const k=kesifler[oykuId];
      if(!k||!k.baslik||!k.ts) return;
      if(k.deste){ (desteler[k.deste]=desteler[k.deste]||[]).push(k); return; }
      cards.push({
        type:'oyku_kesif', u, userName:user.displayName, userAvatar:user.avatar||'📚',
        oykuId, bookTitle:k.baslik, author:k.yazar||'', ts:k.ts, reactions:{},
      });
    });
    Object.keys(desteler).forEach(anaId=>{
      const d=desteler[anaId];
      const ana=d.find(k=>kesifler[anaId]===k)||d[0];
      cards.push({
        type:'oyku_kesif', u, userName:user.displayName, userAvatar:user.avatar||'📚',
        oykuId:anaId, bookTitle:ana.baslik, author:ana.yazar||'', ts:ana.ts, reactions:{},
        basliklar:[ana.baslik,...d.filter(k=>k!==ana).map(k=>k.baslik)],
      });
    });
    const streakEvs=(db.streakEvents&&db.streakEvents[u])||[];
    streakEvs.forEach(ev=>{
      cards.push({
        type:'streak_milestone', u, userName:user.displayName, userAvatar:user.avatar||'📚',
        months:ev.months, emoji:ev.emoji, badge:ev.badge, ts:ev.ts||0, reactions:ev.reactions||{},
      });
    });
	const badgeEvs=(db.badgeEvents&&db.badgeEvents[u])||[];
    badgeEvs.forEach(ev=>{
      cards.push({
        type:'badge', u, userName:user.displayName, userAvatar:user.avatar||'📚',
        badgeId:ev.badgeId, eventId:ev.id, tier:ev.tier, icon:ev.icon, name:ev.name, desc:ev.desc,
        ts:ev.ts||0, reactions:ev.reactions||{},
      });
    });
    /* Yıl özeti (2026-12-12): kullanıcı sunumun sonunda "Akışta paylaş" derse
       users/<kişi>/yilOzeti/<yıl> yazılır; ✕ ile silinir. Bkz. yil-ozeti.js */
    const yilOzeti=(user&&user.yilOzeti)||{};
    Object.keys(yilOzeti).forEach(yil=>{
      const k=yilOzeti[yil];
      if(!k||!k.ts||!Array.isArray(k.kartlar)) return;
      cards.push({
        type:'yil_ozeti', u, userName:user.displayName, userAvatar:user.avatar||'📚',
        yil, kartlar:k.kartlar, ts:k.ts, reactions:{},
      });
    });
    const readingEvs=(db.readingEvents&&db.readingEvents[u])||[];
    readingEvs.forEach(ev=>{
      // "finished" olayı zaten karşılığı olan "started" kartına gömülüyor (aşağıda) —
      // ayrı bir kart olarak tekrar üretme. "finished_direct" (kitap hiç "okunuyor"
      // olarak takip edilmeden doğrudan bitmiş eklendiğinde) bağımsız kalıyor, dokunulmadı.
      if(ev.type==='finished'&&readingEvs.some(e=>e.bookId===ev.bookId&&e.type==='started')) return;
      const card={
        type:'reading_event', u, userName:user.displayName, userAvatar:user.avatar||'📚',
        readingEventId:ev.id, bookId:ev.bookId, bookTitle:ev.bookTitle, author:ev.author,
        eventType:ev.type, variant:ev.variant, ts:ev.ts||0, reactions:ev.reactions||{},
      };
      // "started" kartı Yolculuk Güncesi'nin gövdesi oldu: notlar eklendikçe büyür,
      // kitap bitince kendi içinde "✅ Bitti" ile kapanır ama akıştan hiç kalkmaz.
      if(ev.type==='started'){
        const bk=books.find(bo=>bo.id===ev.bookId);
        const notes=(bk&&bk.journeyNotes)||[];
        card.notes=notes;
        card.startedTs=ev.ts||0;
        // "Geri Al" ile kitap tekrar "okunuyor" durumuna alınabiliyor — geçmişte bir kez
        // bitirilmiş OLMASI, kitabın ŞU AN bitmiş sayılacağı anlamına gelmiyor. Bu yüzden
        // "finished" olayının varlığına değil, kitabın GÜNCEL durumuna bakılıyor.
        card.finished=!!(bk&&(bk.readingStatus==='new'||bk.readingStatus==='past'||bk.endDate||bk.yearOnly));
        card.finishedDate=(bk&&bk.endDate)||null;
        const latestFinishedEv=card.finished
          ?readingEvs.filter(e=>e.bookId===ev.bookId&&e.type==='finished').sort((a,b)=>(b.ts||0)-(a.ts||0))[0]
          :null;
        card.finishedTs=latestFinishedEv?(latestFinishedEv.ts||0):null;
        // Kart, en son gerçek etkinliğe (yeni not veya kitabın bitirilmesi) göre akışta yukarı taşınır.
        const tsCandidates=[card.ts,...notes.map(n=>n.ts||0)];
        if(latestFinishedEv) tsCandidates.push(latestFinishedEv.ts||0);
        card.ts=Math.max(...tsCandidates);
      }
      cards.push(card);
    });
  });
  // Birlikte okuma davetleri
  const sessions=db.readingSessions||{};
  const now=Date.now();
  Object.values(sessions).forEach(s=>{
    if(s.status==='cancelled') return;
    // Süresi dolmuş ama henüz silinmemiş davet (2026-08-29).
    // Artık böyle davetler suresiDolanDavetleriKapat() ile TAMAMEN siliniyor
    // (coreading.js) — bu satır yalnızca silme henüz çalışmamışken (ör. az önce
    // dolan süre, çevrimdışı açılış) kartın görünmesini engelliyor.
    // Eski koşul tarihi her çizimde yeniden hesaplıyordu ve `ended`'i dışarıda
    // bırakıyordu; bu yüzden süresi geçmiş bir oturumu `ended` yapmak kartı
    // akışa GERİ GETİRİYORDU. Artık kural yalnızca `pending`e bakıyor:
    // başlamış bir oturumun kartı tarihten etkilenmiyor.
    if(s.status==='pending'&&davetSuresiDoldu(s,now)) return;
    const initiatorUser=db.users[s.initiator]||{};
    cards.push({
      type:'coreading_invite',
      sessionId:s.id,
      u:s.initiator,
      userName:initiatorUser.displayName||s.initiator,
      userAvatar:initiatorUser.avatar||'📚',
      bookTitle:s.bookTitle,
      author:s.author||'',
      pages:s.pages||0,
      participants: JSON.parse(JSON.stringify(s.participants||{})),
      ts:s.createdAt||0,
      lastActivityAt:s.lastActivityAt||s.createdAt||0,
      expiresAt:s.expiresAt||0,
	  status: s.status||'pending',
      startedAt: s.startedAt||0,
	  progress: JSON.parse(JSON.stringify(s.progress||{})),
      // G15: geçmiş artık dizi de nesne de olabilir — gecmisDizi() ikisini de
      // zamana göre sıralı düz bir diziye çeviriyor (coreading.js).
      history: gecmisDizi(s),
    });
  });
  return cards;
}

function updateFeedBadge(){
  if(db.users[me]&&typeof db.users[me].lastFeedVisit==='number'){
    lastFeedVisit=db.users[me].lastFeedVisit;
  } else {
    // Tek seferlik geçiş: Firebase'de kayıt yoksa eski localStorage değerini kullan
    try{
      const saved=localStorage.getItem('aa-feed-visit-'+me);
      lastFeedVisit=saved?parseInt(saved):0;
      if(db.users[me]){ db.users[me].lastFeedVisit=lastFeedVisit; saveDb(); }
    }catch(e){lastFeedVisit=0;}
  }
  const allCards=getFeedCards();
  const newCount=allCards.filter(c=>{
    let ts=c.ts;
    if(typeof ts==='string') ts=new Date(ts).getTime();
    if(!ts||isNaN(ts)) return false;
    return ts>lastFeedVisit&&c.u!==me;
  }).length;
  const badge=document.getElementById('feedBadge');
  const inlineBadge=document.getElementById('feedNewBadge');
  if(badge){badge.style.display=newCount>0?'':'none';badge.textContent=newCount>0?String(newCount):'';}
  if(inlineBadge){inlineBadge.style.display=newCount>0?'':'none';inlineBadge.textContent=newCount>0?`${newCount} yeni paylaşım`:'';}
}

function markFeedVisited(){
  const now=Date.now();
  if(db.users[me]) db.users[me].lastFeedVisit=now;
  try{localStorage.setItem('aa-feed-visit-'+me,String(now));}catch(e){} // çevrimdışı yedek
  // K3 devamı: bu salt kozmetik alan (Feed rozeti için) paylaşılan "diğer alanlar" çakışma
  // kontrolünden geçmeden doğrudan kendi granüler yoluna yazılıyor — yoksa Feed'e her girişte
  // tüm profil/rozet verisi gereksiz yere çakışma riskine giriyordu (saveDb() yerine).
  fbSet('aa-v4/users/'+me+'/lastFeedVisit', now).catch(()=>{});
  if(_lastOtherFieldsSnapshot){
    try{
      const cached=JSON.parse(_lastOtherFieldsSnapshot);
      if(cached.users&&cached.users[me]){ cached.users[me].lastFeedVisit=now; _lastOtherFieldsSnapshot=JSON.stringify(cached); }
    }catch(e){}
  }
  lastFeedVisit=now;
  updateFeedBadge();
}

function renderFeed(append=false){
  const container=document.getElementById('feedContainer');
  if(!container) return;
  if(typeof kutuphaneciNotuCiz==='function') kutuphaneciNotuCiz();  // 🕯️ kutuphaneci.js
  // NOT: feedPage burada sıfırlanmıyor — filtre değişince filterFeed() kendi
  // feedPage=1 yapıyor. Böylece reaksiyon vermek/alıntı silmek gibi "içerik değişti,
  // görünümü tazele" çağrıları kullanıcıyı akışın başına fırlatmıyor.

  let cards=getFeedCards();
  if(feedFilter==='reviews') cards=cards.filter(c=>c.type==='review');
  else if(feedFilter==='quotes') cards=cards.filter(c=>c.type==='quote');
  else if(feedFilter==='stories') cards=cards.filter(c=>c.type==='story');
  else if(feedFilter==='coreading') cards=cards.filter(c=>c.type==='coreading_invite');
  /* Yolculuk filtresi: NOTU OLAN kartlar. Eskiden "başlandı" olaylarının hepsi
     geliyordu — kitaba başlamak tek başına kart üretiyordu ve filtre, hiç not
     yazılmamış kitaplarla doluyordu (Gökşin, 2026-09-09: "gereksiz yer
     kaplıyor"). Notlar `card.notes` içinde, yukarıda dolduruluyor (bkz. ~146).
     Kart kaybolmuyor: nota bağlı olduğu için ilk not yazıldığında filtrede
     kendiliğinden beliriyor. Akışın kendisi etkilenmiyor, yalnızca bu filtre. */
  else if(feedFilter==='journey') cards=cards.filter(c=>c.type==='reading_event'&&c.eventType==='started'&&(c.notes||[]).length>0);

  cards.sort((a,b)=>{
    // Birlikte okuma kartları aktifse en üste
    const aActive=a.type==='coreading_invite'&&a.status==='active';
    const bActive=b.type==='coreading_invite'&&b.status==='active';
    if(aActive&&!bActive) return -1;
    if(bActive&&!aActive) return 1;
    if(a.type==='coreading_invite'&&b.type==='coreading_invite'){
      const now=Date.now();
      const score=s=>{
        if(s.status!=='active') return s.lastActivityAt||s.ts||0;
        const act=s.lastActivityAt||s.ts||0;
        const age=now-act;
        if(age<7*24*60*60*1000) return now+1e12;
        if(age<30*24*60*60*1000) return act;
        return act-1e12;
      };
      return score(b)-score(a);
    }
    // İkisi de coreading ise kendi aralarında tarihe göre
    const getTs=c=>{
      if(c.type==='coreading_invite'&&(c.status==='ended'||c.status==='completed')) return c.lastActivityAt||c.ts||0;
      return typeof c.ts==='number'?c.ts:new Date(c.ts||0).getTime();
    };
    return getTs(b)-getTs(a);
  });

  if(!cards.length){
    container.innerHTML=`<div class="empty-state" style="padding:2rem">Henüz paylaşım yok. Kitap değerlendirmesi yaz, alıntı veya kısa okuma ekle!</div>`;
    return;
  }

  const defaultReactionList=['📖 Okumak istiyorum','✅ Ben de okudum','💬 Konuşalım','👍'];
  const milestoneReactionList=['🎉 Tebrikler','🔥 Bende de var','💪 Ben de başaracağım','👏 Harika'];

  function fmtDate(ts){
    if(!ts) return '';
    const d=new Date(typeof ts==='number'?ts:ts);
    if(isNaN(d)) return '';
    return d.toLocaleDateString('tr-TR',{day:'numeric',month:'short',year:'numeric'});
  }

  function feedReactionHtml(card){
    const cardKey=feedCardKey(card);
    // K6: gösterilen reaksiyonlar = kaydın içindeki eski veri + aa-v4/reactions düğümü.
    const reactions=mergedReactions(cardKey,card.reactions);
    const reactionList=card.type==='streak_milestone'?milestoneReactionList:defaultReactionList;
    // Sağ-tık panelinden seçilmiş ama sabit listede olmayan emojiler (😂😢😤🤯❤️💩) —
    // kullanılmışsa 👍'nin yanına ayrı buton olarak eklenmeli, yoksa veri kaydediliyor
    // ama hiçbir yerde görünmüyor (bkz. 2026-08-08 canlı hata raporu).
    const usedThumbEmojis=card.type==='streak_milestone'?[]:THUMB_PICKER_EMOJIS.filter(em=>
      Object.values(reactions).some(arr=>Array.isArray(arr)&&arr.includes(em)));
    const fullReactionList=[...reactionList,...usedThumbEmojis];
    return fullReactionList.map(r=>{
      const myR=reactions[me]||[];
      const active=myR.includes(r)?'active':'';
      const cnt=Object.values(reactions).filter(arr=>Array.isArray(arr)&&arr.includes(r)).length;
      const names=cnt>0?reactionNames(reactions,r,cardKey):'';
      const rEsc=r.replace(/\\/g,'\\\\').replace(/'/g,"\\'").replace(/"/g,'&quot;');
      // 👍 butonuna sağ tıklayınca ek emoji paneli açılsın diye — diğer üç buton etkilenmiyor.
      // Kutlama kartlarının (streak_milestone) zaten 👍'si yok, o yüzden orada eklenmiyor.
      const thumbCtx=r==='👍'?(fnName,baseArgsJs)=>` oncontextmenu="openThumbPicker(event,'${fnName}',[${baseArgsJs}],this)"`:null;
      if(card.type==='story'){
        const ctx=thumbCtx?thumbCtx('toggleStoryReaction',`'${card.u}',${card.storyId}`):'';
        return`<button class="journal-reaction-btn ${active}" data-cardkey="${cardKey}" data-r="${rEsc}"${ctx} onclick="toggleStoryReaction('${card.u}',${card.storyId},'${rEsc}',this)">
          ${r}${cnt>0?` · ${cnt}${names}`:''}
        </button>`;
      }
      if(card.type==='series_event'){
        const ctx=thumbCtx?thumbCtx('toggleSeriesEventReaction',`'${card.u}',${card.seriesEventId}`):'';
        return`<button class="journal-reaction-btn ${active}" data-cardkey="${cardKey}" data-r="${rEsc}"${ctx} onclick="toggleSeriesEventReaction('${card.u}',${card.seriesEventId},'${rEsc}',this)">
          ${r}${cnt>0?` · ${cnt}${names}`:''}
        </button>`;
      }
      if(card.type==='country_event'){
        const ctx=thumbCtx?thumbCtx('toggleCountryEventReaction',`'${card.u}',${card.countryEventId}`):'';
        return`<button class="journal-reaction-btn ${active}" data-cardkey="${cardKey}" data-r="${rEsc}"${ctx} onclick="toggleCountryEventReaction('${card.u}',${card.countryEventId},'${rEsc}',this)">
          ${r}${cnt>0?` · ${cnt}${names}`:''}
        </button>`;
      }
      if(card.type==='realm_event'){
        const ctx=thumbCtx?thumbCtx('toggleRealmEventReaction',`'${card.u}',${card.realmEventId}`):'';
        return`<button class="journal-reaction-btn ${active}" data-cardkey="${cardKey}" data-r="${rEsc}"${ctx} onclick="toggleRealmEventReaction('${card.u}',${card.realmEventId},'${rEsc}',this)">
          ${r}${cnt>0?` · ${cnt}${names}`:''}
        </button>`;
      }
      if(card.type==='streak_milestone'){
        const evId=`sm_${card.u}_${card.months}_${card.ts}`;
        return`<button class="journal-reaction-btn ${active}" data-cardkey="${cardKey}" data-r="${rEsc}" onclick="toggleStreakMilestoneReaction('${card.u}','${evId}','${rEsc}',this)">
          ${r}${cnt>0?` · ${cnt}${names}`:''}
        </button>`;
      }
      if(card.type==='badge'){
        const ctx=thumbCtx?thumbCtx('toggleBadgeEventReaction',`'${card.u}','${card.eventId}'`):'';
        return`<button class="journal-reaction-btn ${active}" data-cardkey="${cardKey}" data-r="${rEsc}"${ctx} onclick="toggleBadgeEventReaction('${card.u}','${card.eventId}','${rEsc}',this)">
          ${r}${cnt>0?` · ${cnt}${names}`:''}
        </button>`;
      }
      /* Oyun kartları kitap kaydına bağlı değil → kimliğe göre tepki.
         ⚠️ 2026-09-23'e kadar oyun_rekor aşağıdaki kitap dalına düşüyordu;
         toggleCardReaction kitap bulamayıp sessizce çıkıyordu — tepki çalışmıyordu. */
      /* yil_ozeti de buraya (12.12): önce kitap dalına düşüyordu, beğeni çalışmıyordu. */
      if(card.type==='oyun_rekor'||card.type==='oyku_kesif'||card.type==='yil_ozeti'){
        const etiket=card.type==='yil_ozeti'?`${card.yil} okuma yolculuğu`:card.type==='oyku_kesif'?(card.bookTitle||'buluntu metin'):(card.oyunAd||'oyun');
        const etEsc=String(etiket).replace(/\\/g,'\\\\').replace(/'/g,"\\'").replace(/"/g,'&quot;');
        const ctx=thumbCtx?thumbCtx('toggleKimlikReaction',`'${cardKey}','${card.u}','${etEsc}'`):'';
        return`<button class="journal-reaction-btn ${active}" data-cardkey="${cardKey}" data-r="${rEsc}"${ctx} onclick="toggleKimlikReaction('${cardKey}','${card.u}','${etEsc}','${rEsc}',this)">
          ${r}${cnt>0?` · ${cnt}${names}`:''}
        </button>`;
      }
      if(card.type==='reading_event'){
        const ctx=thumbCtx?thumbCtx('toggleReadingEventReaction',`'${card.u}','${card.readingEventId}'`):'';
        return`<button class="journal-reaction-btn ${active}" data-cardkey="${cardKey}" data-r="${rEsc}"${ctx} onclick="toggleReadingEventReaction('${card.u}','${card.readingEventId}','${rEsc}',this)">
          ${r}${cnt>0?` · ${cnt}${names}`:''}
        </button>`;
      }
      const qi=card.type==='quote'?card.quoteIdx:-1;
      const ctx=thumbCtx?thumbCtx('toggleCardReaction',`'${card.type}','${card.u}',${card.bookId},${qi}`):'';
      return`<button class="journal-reaction-btn ${active}" data-cardkey="${cardKey}" data-r="${rEsc}"${ctx} onclick="toggleCardReaction('${card.type}','${card.u}',${card.bookId},${qi},'${rEsc}',this)">
        ${r}${cnt>0?` · ${cnt}${names}`:''}
      </button>`;
    }).join('');
  }

  function cardHtml(card){
    const stars=card.rating?'⭐'.repeat(Math.floor(card.rating))+(card.rating%1?'½':''):'';
    const ts=typeof card.ts==='number'?card.ts:new Date(card.ts||0).getTime();
    const isNewCard=ts>lastFeedVisit&&card.u!==me;
	// Birlikte okuma davet kartı — ayrı render
    if(card.type==='coreading_invite'){
	const isActive = card.status === 'active';
	const isCompleted = card.status === 'completed';
	const isEnded = card.status === 'ended';
      const myStatus=(card.participants[me]||{}).status;
      const alreadyResponded=myStatus==='accepted'||myStatus==='rejected';
      const isInitiator=card.u===me;
      const participantNames=Object.keys(card.participants)
        .filter(u=>card.participants[u].status==='accepted')
        .map(u=>(db.users[u]||{}).displayName||u).join(', ');
      return`<div class="journal-entry" id="coreading_${card.sessionId}" style="border-left:4px solid ${isActive?'var(--moss)':'var(--gold)'};background:${isActive?'rgba(74,103,65,.13)':'rgba(201,162,39,.13)'};position:relative;">
        ${isActive?`<span class="coreading-active-badge">● Aktif</span>`:''}
        <div class="journal-entry-header">
          <span style="font-size:1.3rem">${avatarHtml(card.userAvatar,"1.5rem")}</span>
          <div class="journal-entry-meta">
            <span class="journal-entry-user">${card.userName}</span>
            ${(()=>{
              // Başlığa tıklayınca konfeti — ama yalnızca GERÇEKTEN birlikte
              // okunmuşsa (en az 2 kişi bitirmiş). Eskiden yalnızca `completed`
              // olmasına bakıyordu; tek kişinin bitirdiği bir oturumda da
              // "🎉 Tıkla!" çıkıyordu ve kutlama kuralıyla çelişiyordu.
              const _o=db.readingSessions&&db.readingSessions[card.sessionId];
              const _kutlama=isCompleted&&_o&&oturumBitirenleri(_o).length>=2;
              return `<span class="journal-entry-book" onclick="${_kutlama?'launchCoreadingConfetti(true)':''}" style="${_kutlama?'cursor:pointer':''}" title="${_kutlama?'🎉 Tıkla!':''}">👥 Birlikte Okuyalım</span>`;
            })()}
          </div>
          <span style="font-family:'Space Mono',monospace;font-size:.6rem;color:rgba(245,237,214,.5)">${formatTimeAgo(new Date(card.ts).toISOString())}</span>
        </div>
        <div style="margin:.75rem 0;font-family:'Crimson Pro',serif;font-size:1.05rem;color:var(--ink)">
          <strong>${card.bookTitle}</strong>${card.author?` — <em>${card.author}</em>`:''}
          ${card.pages?`<span style="font-family:'Space Mono',monospace;font-size:.65rem;color:rgba(245,237,214,.5);margin-left:.5rem">${card.pages} sayfa</span>`:''}
        </div>
        ${participantNames?`<div style="font-family:'Space Mono',monospace;font-size:.65rem;color:var(--moss);margin-bottom:.5rem">✓ Katılan: ${participantNames}</div>`:''}
		${(()=>{const leftNames=Object.keys(card.participants).filter(u=>card.participants[u].status==='left').map(u=>(db.users[u]||{}).displayName||u);return leftNames.length?`<div style="font-family:'Space Mono',monospace;font-size:.65rem;color:var(--rust);margin-bottom:.5rem">👤 ${leftNames.length} kişi ayrıldı</div>`:''})()}
		${(()=>{
  const hist=card.history||[];
  const fmt=ev=>{const name=(db.users[ev.user]||{}).displayName||ev.user;const d=new Date(ev.ts);const ds=d.getDate()+' '+'OcaŞubMarNisMayHazTemAğuEylEkiKasAra'.match(/.{3}/g)[d.getMonth()];if(ev.type==='started')return ds+' — '+name+' oturumu başlattı';if(ev.type==='joined')return ds+' — '+name+' katıldı';if(ev.type==='left')return ds+' — '+name+' ayrıldı';if(ev.type==='reading_started')return ds+' — Okuma başladı';if(ev.type==='milestone')return ds+' — '+name+' %'+ev.pct+(ev.msg?' · '+ev.msg:'');if(ev.type==='completed')return ds+' — 🎉 Birlikte okuma tamamlandı!';if(ev.type==='ended')return ds+' — ⏹ '+name+' oturumu sonlandırdı';if(ev.type==='user_finished')return ds+' — 📖 '+name+' kitabı bitirdi';if(ev.type==='user_unfinished')return ds+' — ↩️ '+name+' bitirdi kaydını geri aldı';if(ev.type==='removed')return ds+' — ⌛ '+name+' süre dolduğu için çıkarıldı';return ds+' — '+name;};
  if(!hist.length) return '';
  // Sıralama (2026-08-30, Gökşin buldu). `hist` eskiden yeniye sıralı geliyor.
  // Eskiden görünen kısım da gizli kısım da bu yönde basılıyordu; sonuç, kart
  // yukarıdan aşağı okununca zamanda geriye ATLIYORDU: önce en yeni iki olay
  // (eskiden yeniye), sonra "Geçmişi gör"ün altında en eski olaylar.
  // Artık ikisi de EN YENİDEN EN ESKİYE — kart baştan sona tek yönlü okunuyor,
  // yolculuk kartlarındaki düzenin aynısı. slice() yeni dizi döndürdüğü için
  // reverse() asıl geçmişi bozmuyor.
  const recent=hist.slice(-2).reverse();
  const older=hist.slice(0,-2).reverse();
  const sid=card.sessionId;
  return `<div style="font-family:'Space Mono',monospace;font-size:.72rem;color:rgba(26,18,8,.75);margin-bottom:.4rem;line-height:1.7">${recent.map(fmt).join('<br>')}</div>${older.length?`<details style="margin-bottom:.4rem"><summary style="font-family:'Space Mono',monospace;font-size:.65rem;color:rgba(26,18,8,.55);cursor:pointer;list-style:none">▾ Geçmişi gör (${older.length})</summary><div style="font-family:'Space Mono',monospace;font-size:.67rem;color:rgba(26,18,8,.6);margin-top:.3rem;line-height:1.7">${older.map(fmt).join('<br>')}</div></details>`:''}`;
})()}
        ${!isInitiator&&!alreadyResponded&&myStatus!=='left'&&!isCompleted&&!isEnded?`
<div style="display:flex;gap:.5rem;margin-top:.5rem">
  <button class="btn btn-sm" style="background:rgba(74,103,65,.2);color:var(--moss);border:1px solid rgba(74,103,65,.4)" onclick="respondCoreading('${card.sessionId}','accepted')">✓ Katıl</button>
  <button class="btn btn-sm" style="background:rgba(160,82,45,.15);color:var(--rust);border:1px solid rgba(160,82,45,.3)" onclick="respondCoreading('${card.sessionId}','rejected')">✗ Katılmıyorum</button>
</div>`:''}

        ${isInitiator&&!isActive&&!isCompleted&&!isEnded?`<div style="display:flex;align-items:center;gap:.75rem;margin-top:.5rem">
  <button class="btn btn-sm" style="background:rgba(74,103,65,.2);color:var(--moss);border:1px solid rgba(74,103,65,.4)" onclick="startCoreadingRead('${card.sessionId}')">📖 Okumayı Başlat</button>
  <span style="font-family:'Space Mono',monospace;font-size:.6rem;color:rgba(26,18,8,.4)">Senin davetin · 7 gün içinde başlamazsa kapanır</span>
  <button class="btn btn-sm" style="background:rgba(160,82,45,.15);color:var(--rust);border:1px solid rgba(160,82,45,.3)" onclick="confirmCancelCoreading(this,'${card.sessionId}')">✗ İptal et</button>
</div>`:''}
${(()=>{
  const sid=card.sessionId;
  const endBtn=isInitiator?'<button class="btn btn-sm" style="background:rgba(160,82,45,.25);color:var(--rust);border:1px solid rgba(160,82,45,.5)" onclick="confirmEndCoreading(\''+sid+'\')">⏹ Sonlandır</button>':'';
  if(isCompleted){
    const oturum=db.readingSessions&&db.readingSessions[sid];
    const bitirenler=oturum?oturumBitirenleri(oturum):[];
    // Kutlama en az 2 kişi bitirdiyse (Gökşin'in kuralı) — tek kişi bitirdiyse
    // oturum yine kapanır ama "birlikte okudunuz" demek doğru olmaz.
    return bitirenler.length>=2
      ? '<div style="font-family:\'Space Mono\',monospace;font-size:.65rem;color:var(--moss);margin-top:.5rem">🎉 '+bitirenler.length+' kişi birlikte tamamladı!</div>'
      : '<div style="font-family:\'Space Mono\',monospace;font-size:.65rem;color:rgba(26,18,8,.55);margin-top:.5rem">📖 Oturum tamamlandı</div>';
  }
  if(isEnded) return '<div style="font-family:\'Space Mono\',monospace;font-size:.65rem;color:rgba(26,18,8,.55);margin-top:.5rem">⏹ Oturum sonlandırıldı</div>';
  if(isActive&&myStatus==='left') return '<div style="margin-top:.5rem"><button class="btn btn-sm" style="background:rgba(74,103,65,.2);color:var(--moss);border:1px solid rgba(74,103,65,.4)" onclick="respondCoreading(\''+sid+'\',\'accepted\')">↩ Tekrar Katıl</button></div>';
  if(isActive){
    const oturum=db.readingSessions&&db.readingSessions[sid];
    const myBooks_=(db.books&&db.books[me])||[];
    const myBound=myBooks_.find(b=>b.coreadingSession===sid);
    const changeBookBtn=myBound?'<button class="btn btn-sm" style="background:rgba(201,162,39,.1);color:var(--gold);border:1px solid rgba(201,162,39,.3)" onclick="showCoreadingBookPicker(\''+sid+'\')">🔄 Kitap değiştir</button>':'';
    // ── SÜREÇ BİLGİSİ (2026-08-30, Gökşin istedi) ──────────────────────────
    // Kart hangi aşamada olduğunu kendisi anlatsın: kimse bitirmediyse ne
    // olacağını, biri bitirdiyse kimin beklendiğini, son 15 günde uyarıyı.
    const ad=u=>escapeHtml((db.users[u]||{}).displayName||u);
    const bitirenler=oturum?oturumBitirenleri(oturum):[];
    const beklenenler=oturum?oturumBeklenenler(oturum):[];
    const kalan=oturum?oturumKalanGun(oturum):90;
    const kat=(oturum&&oturum.participants)||{};
    let surecHtml='';
    if(!bitirenler.length){
      surecHtml='<div style="font-family:\'Space Mono\',monospace;font-size:.62rem;color:rgba(26,18,8,.5);margin-bottom:.35rem">İlerlemeni girdikçe kart güncellenir · 90 gün içinde kimse bitirmezse oturum kapanır</div>';
    }else{
      surecHtml='<div style="font-family:\'Space Mono\',monospace;font-size:.65rem;color:var(--rust);margin-bottom:.3rem">🎉 '+bitirenler.map(ad).join(', ')+' bitirdi</div>';
      if(beklenenler.length){
        // Yüzde, `suAnkiIlerleme`nin ekrandaki karşılığı: geri çekilen bir sayı
        // burada da geri gider (Gökşin istedi).
        const liste=beklenenler.map(u=>{
          const p=oturum.progress&&oturum.progress[u];
          const yuzde=p?ilerlemeOku(p).suAnki:0;
          const devam=kat[u]&&kat[u].devamEdiyor?' <span style="opacity:.6">(devam ediyor)</span>':'';
          return ad(u)+' <span style="opacity:.7">%'+yuzde+'</span>'+devam;
        }).join(', ');
        surecHtml+='<div style="font-family:\'Space Mono\',monospace;font-size:.65rem;color:rgba(26,18,8,.6);margin-bottom:.35rem">⏳ '+liste+' bekleniyor</div>';
      }
    }
    // Geri sayım yalnızca son 30 günde; baştan sona sayaç göstermek okurken
    // gereksiz baskı olurdu. Son 15 günde renk ve ton sertleşiyor.
    if(kalan<=15){
      surecHtml+='<div style="font-family:\'Space Mono\',monospace;font-size:.66rem;color:var(--rust);margin-bottom:.35rem">⚠️ '+kalan+' gün sonra oturum sonlanacak</div>';
    }else if(kalan<=30){
      surecHtml+='<div style="font-family:\'Space Mono\',monospace;font-size:.62rem;color:rgba(26,18,8,.5);margin-bottom:.35rem">⏳ '+kalan+' gün kaldı</div>';
    }
    return '<div style="margin-top:.5rem">'+surecHtml+'<div style="font-family:\'Space Mono\',monospace;font-size:.65rem;color:var(--moss);margin-bottom:.4rem">📖 Okuma devam ediyor</div><div style="display:flex;align-items:center;gap:.5rem;flex-wrap:wrap">'+changeBookBtn+'<button class="btn btn-sm" style="background:rgba(160,82,45,.15);color:var(--rust);border:1px solid rgba(160,82,45,.3)" onclick="confirmLeaveCoreading(this,\''+sid+'\')">✗ Ayrıl</button>'+endBtn+'</div></div>';
  }
  return '';
})()}
        ${alreadyResponded&&!isInitiator?`<div style="font-family:'Space Mono',monospace;font-size:.6rem;color:rgba(26,18,8,.4);margin-top:.5rem">${myStatus==='accepted'?'✓ Katıldın':'✗ Reddedildi'}</div>`:''}
      </div>`;
    }
    const cardKey=card.type==='story'
      ?`story_${card.u}_${card.storyId}`
      :card.type==='country_event'
        ?`countryev_${card.u}_${card.countryEventId}`
        :card.type==='realm_event'
        ?`realmev_${card.u}_${card.realmEventId}`
        :card.type==='oyun_rekor'
        ?`oyunrekor_${card.u}_${card.oyunId}_${card.ts}`
        :card.type==='oyku_kesif'
        ?`oykukesif_${card.u}_${card.oykuId}`
        :card.type==='yil_ozeti'
        ?`yilozeti_${card.u}_${card.yil}`
        :card.type==='streak_milestone'
          ?`streakm_${card.u}_${card.months}_${card.ts}`
          :card.type==='quote'
            ?`quote_${card.u}_${card.bookId}_${card.quoteIdx}`
            :card.type==='reading_event'
              ?`readingev_${card.u}_${card.readingEventId}`
              :`review_${card.u}_${card.bookId}`;
    const typeBadgeClass=card.type==='review'?'journal-type-review':card.type==='story'?'journal-type-story':card.type==='badge'?'journal-type-series':(card.type==='series_event'||card.type==='country_event'||card.type==='realm_event'||card.type==='oyun_rekor'||card.type==='oyku_kesif'||card.type==='streak_milestone'||card.type==='reading_event'||card.type==='yil_ozeti')?'journal-type-series':'journal-type-quote';
const typeBadgeLabel=card.type==='review'?'📖 değerlendirme':card.type==='story'?(card.tur==='yazi'?'📰 yazı':'📖 öykü'):card.type==='badge'?'🏅 rozet':card.type==='series_event'?'📚 seri':card.type==='country_event'?'🌍 yeni ülke':card.type==='realm_event'?'🗺️ yeni diyar':card.type==='oyun_rekor'?'🎮 oyun rekoru':card.type==='oyku_kesif'?'📜 buluntu metin':card.type==='streak_milestone'?'🔥 seri':card.type==='yil_ozeti'?'✨ yıl özeti':card.type==='reading_event'?(card.eventType==='started'?'📜 yolculuk':'📖 okuma'):' 💬 alıntı';
    const headerBook=card.type==='country_event'
      ?`<span class="journal-entry-book">${escapeHtml(card.country)||'—'}</span>`
      :card.type==='realm_event'
      ?`<span class="journal-entry-book">${escapeHtml(card.diyarAd)||'—'}</span>`
      :card.type==='oyun_rekor'
      ?`<span class="journal-entry-book">${escapeHtml(card.oyunAd)||'—'}</span>`
      :card.type==='oyku_kesif'
      ?`<span class="journal-entry-book">Buluntu Metinler</span>`
      :card.type==='yil_ozeti'
      ?`<span class="journal-entry-book">${card.yil} Okuma Yolculuğu</span>`
      :card.type==='badge'
      ?`<span class="journal-entry-book">—</span>`
      :`<span class="journal-entry-book" onclick="${card.type==='story'?`openStoryDetail('${card.u}',${card.storyId})`:`openBookFromFeed('${card.u}',${card.bookId})`}">${escapeHtml(card.bookTitle)||'—'}</span>`;
    return`<div class="journal-entry" id="feedcard_${cardKey}" style="${isNewCard?'border-left:3px solid var(--rust);':''}">
      <div class="journal-entry-header">
        <span style="font-size:1.3rem;display:inline-flex;align-items:center;cursor:pointer" onclick="viewMember('${card.u}')">${avatarHtml(card.userAvatar,"1.5rem")}</span>
        <div class="journal-entry-meta">
          <span class="journal-entry-user" style="cursor:pointer" onclick="viewMember('${card.u}')">${escapeHtml(card.userName)}${isNewCard?'<span style="display:inline-block;width:7px;height:7px;background:var(--rust);border-radius:50%;margin-left:.4rem;vertical-align:middle"></span>':''}</span>
          ${headerBook}
          <span class="journal-entry-date">${card.author?escapeHtml(card.author)+' · ':''}${fmtDate(card.ts)}</span>
        </div>
        <span class="journal-entry-type-badge ${typeBadgeClass}">${typeBadgeLabel}</span>
      </div>
      ${card.type==='review'?`
        ${stars?`<div class="journal-stars" style="margin-bottom:.4rem">${stars}</div>`:''}
        <div class="journal-review">${truncateHtml(card.text,cardKey)}</div>
      `:card.type==='story'?`
        ${card.u===me?`<div class="feed-del-wrap"><button class="feed-del-x" onclick="startFeedEventDelete(this,'story',${card.storyId})" title="Sil">✕</button></div>`:''}
        <div style="font-family:'Crimson Pro',serif;font-size:.9rem;color:var(--ink);cursor:pointer" onclick="openStoryDetail('${card.u}',${card.storyId})">
          <strong>${escapeHtml(card.bookTitle)}</strong>${card.author?' — '+escapeHtml(card.author):''}
        </div>
        ${card.sourceBook?`<div style="font-size:.82rem;color:var(--moss);font-style:italic;margin-top:.15rem">📚 ${escapeHtml(card.sourceBook)}</div>`:''}
        <div class="book-tags-row" style="margin-top:.3rem">
          <span class="tag format-tag">${{kitap:'📖 Kitap',ekitap:'📱 E-Kitap',sesli:'🎧 Sesli',web:'🌐 Web'}[card.source]||card.source}</span>
          ${(typeof oykuLinkHtml==='function')?oykuLinkHtml(card.link,card.u===me,"font-size:.7rem;color:var(--gold);font-family:'Space Mono',monospace"):(card.link?`<a href="${card.link}" target="_blank" rel="noopener" onclick="event.stopPropagation()" style="font-size:.7rem;color:var(--gold);font-family:'Space Mono',monospace">🔗 link</a>`:'')}
        </div>
      `:card.type==='series_event'?`
        ${card.u===me?`<div class="feed-del-wrap"><button class="feed-del-x" onclick="startFeedEventDelete(this,'series_event','${card.seriesEventId}')" title="Sil">✕</button></div>`:''}
        <div style="font-family:'Crimson Pro',serif;font-size:.93rem;color:var(--ink);line-height:1.5">
          ${card.eventType==='series_start'
            ?`📚 <strong>${escapeHtml(card.seriesName)}</strong> serisine başladı${card.bookTitle?' — <em>'+escapeHtml(card.bookTitle)+'</em>':''}`
            :card.eventType==='series_continue'
            ?`📖 <strong>${escapeHtml(card.seriesName)}</strong> serisine devam ediyor${card.bookTitle?' — <em>'+escapeHtml(card.bookTitle)+'</em>':''}`
            :`✅ <strong>${escapeHtml(card.seriesName)}</strong> serisini bitirdi 🎉`}
        </div>
      `:card.type==='country_event'?`
        ${card.u===me?`<div class="feed-del-wrap"><button class="feed-del-x" onclick="startFeedEventDelete(this,'country_event','${card.countryEventId}')" title="Sil">✕</button></div>`:''}
        <div style="font-family:'Crimson Pro',serif;font-size:.93rem;color:var(--ink);line-height:1.5">
          🌍 <strong>${escapeHtml(card.userName)}</strong>, <strong>${escapeHtml(card.country)}</strong>'yı haritasına ekledi!
          ${card.bookTitle?`<div style="font-size:.85rem;margin-top:.35rem;color:var(--rust);opacity:.9">📖 <em>${escapeHtml(card.bookTitle)}</em>${card.author?' — '+escapeHtml(card.author):''} ile yeni bir ülkeye açıldı</div>`:''}
        </div>
      `:card.type==='realm_event'?`
        ${''/* ⚠️ SİLME (✕) DÜĞMESİ YOK ve olmamalı. Ülke kartında var ama diyar
              kartında olamaz: keşif kaydı haritanın ta kendisi. diyarlar.js'in
              en başında yazdığı gibi "keşif KALICIDIR, kaydı silen bir kod yolu
              bilerek YOK" — kartı silmek diyarı haritadan da silerdi. Ayrıca
              confirmFeedEventDelete sonunda saveDb() çağırıyor, oysa realmEvents
              kendi granüler yolunda duruyor; silme zaten kalıcı olmazdı, kart
              sayfa yenilenince geri gelirdi. */}
        <div class="realm-feed-card${card.u===me?' realm-feed-go':''}" ${card.u===me?`onclick="openDiyarFromFeed('${card.diyarId}')" title="Haritada göster"`:''}>
          ${realmCardImageHtml(card)}
          <div>
            🗺️ <strong>${escapeHtml(card.userName)}</strong> yeni bir diyar keşfetti: <strong>${escapeHtml(card.diyarAd)}</strong>
            ${card.bookTitle?`<div style="font-size:.85rem;margin-top:.35rem;color:var(--rust);opacity:.9">📖 <em>${escapeHtml(card.bookTitle)}</em>${card.author?' — '+escapeHtml(card.author):''} ile yeni bir diyara açıldı</div>`:''}
            ${card.u===me?`<div style="font-family:'Space Mono',monospace;font-size:.62rem;color:var(--gold);margin-top:.4rem">🗺️ haritada göster →</div>`:''}
          </div>
        </div>
      `:card.type==='oyun_rekor'?`
        ${''/* ⚠️ SİLME (✕) DÜĞMESİ YOK. Bu kart bir olay kaydından değil,
              skorun KENDİSİNDEN üretiliyor; silmek en iyi skoru silmek olurdu.
              Diyar kartındaki gerekçenin aynısı. */}
        <div style="font-family:'Crimson Pro',serif;font-size:.93rem;color:var(--ink);line-height:1.5;display:flex;align-items:center;gap:.75rem">
          <span style="font-size:2rem">${card.oyunIkon}</span>
          <div>
            🏆 <strong>${escapeHtml(card.userName)}</strong>, <strong>${escapeHtml(card.oyunAd)}</strong> oyununda rekorunu kırdı:
            <strong>${card.skor} ${escapeHtml(card.skorAdi)}</strong>
            <span style="opacity:.65">(önceki ${card.onceki})</span>
            ${card.bookTitle?`<div style="font-size:.85rem;margin-top:.35rem;color:var(--rust);opacity:.9">📖 <em>${escapeHtml(card.bookTitle)}</em></div>`:''}
            ${(typeof oyunModu!=='function'||!oyunModu())
              /* Sekmesi olmayan üye: kart bir duyuru, bağlantı yok. Oyna
                 bağlantısı konsaydı kapı kartın üstünden delinirdi. */
              ?`<div style="font-family:'Space Mono',monospace;font-size:.62rem;color:var(--gold);margin-top:.4rem;opacity:.8">🎮 Oyunlar yakında</div>`
              :(typeof acikOyunlar==='function'&&acikOyunlar(me).has(card.oyunId))
              ?`<div onclick="oyunAc('${card.oyunId}')" style="font-family:'Space Mono',monospace;font-size:.62rem;color:var(--gold);margin-top:.4rem;cursor:pointer">🎮 sen de dene →</div>`
              :''}
          </div>
        </div>
      `:card.type==='oyku_kesif'?`
        ${''/* Silme (✕) YOK: kart keşif kaydının kendisinden üretiliyor (rekor kartıyla aynı).
              BAĞLANTI YOK: başlık görünür, öykünün kendisi oyunla kazanılır. */}
        <div style="font-family:'Crimson Pro',serif;font-size:.93rem;color:var(--ink);line-height:1.5;display:flex;align-items:center;gap:.75rem">
          <span style="font-size:2rem">📜</span>
          <div>
            ${card.basliklar
              ?`<strong>${escapeHtml(card.userName||'')}</strong> bir arada ${card.basliklar.length} kısa öykü buldu:`
              :oykuKesifCumlesi(card)}
            <div style="margin-top:.25rem"><strong><em>${(card.basliklar||[card.bookTitle]).map(b=>escapeHtml(b)).join('</em> · <em>')}</em></strong>${card.author?' — '+escapeHtml(card.author):''}</div>
            ${(typeof oyunModu==='function'&&oyunModu())
              ?`<div onclick="oyunAc('buluntu-metinler')" style="font-family:'Space Mono',monospace;font-size:.62rem;color:var(--gold);margin-top:.4rem;cursor:pointer">📜 sen de ara →</div>`
              :''}
          </div>
        </div>
      `:card.type==='streak_milestone'?`
        ${card.u===me?`<div class="feed-del-wrap"><button class="feed-del-x" onclick="startFeedEventDelete(this,'streak_milestone','sm_${card.u}_${card.months}_${card.ts}')" title="Sil">✕</button></div>`:''}
        <div style="font-family:'Crimson Pro',serif;font-size:.93rem;color:var(--ink);line-height:1.5;display:flex;align-items:center;gap:.75rem">
          <span style="font-size:2rem">${card.emoji}</span>
          <div>
            <strong>${card.userName}</strong>, <strong>${card.months} aylık okuma serisine</strong> ulaştı!<br>
            <span style="font-size:.8rem;color:var(--gold)">${card.badge}</span>
          </div>
        </div>
      `:card.type==='yil_ozeti'?(typeof yoAkisKartiHtml==='function'?yoAkisKartiHtml(card):''):card.type==='badge'?`
        ${card.u===me?`<div class="feed-del-wrap"><button class="feed-del-x" onclick="startFeedEventDelete(this,'badge','${card.eventId}')" title="Sil">✕</button></div>`:''}
        <div class="badge-feed-card tier-${card.tier}" style="font-family:'Crimson Pro',serif;font-size:.93rem;color:var(--ink);line-height:1.5;display:flex;align-items:center;gap:.75rem">
          <span style="font-size:2rem">${card.icon}</span>
          <div>
            <strong>${card.userName}</strong>, <strong>"${card.name}"</strong> rozetini kazandı!<br>
            <span style="font-size:.8rem;color:var(--gold)">${card.desc}</span>
          </div>
        </div>
      `:card.type==='reading_event'?(()=>{
        const delBtn=card.u===me?`<div class="feed-del-wrap"><button class="feed-del-x" onclick="startFeedEventDelete(this,'reading','${card.readingEventId}')" title="Sil">✕</button></div>`:'';
        const headLine=`<div style="font-family:'Crimson Pro',serif;font-size:.93rem;color:var(--ink);line-height:1.5">
          ${readingEventIcon(card.eventType)} <strong>${escapeHtml(card.userName)}</strong>, ${readingEventText(card)}
        </div>`;
        if(card.eventType!=='started') return delBtn+headLine;
        // Yolculuk Güncesi: "başladı", her not ve (varsa) "bitirdi" tek kronolojik zaman
        // çizelgesi olarak ele alınır. Kartta SADECE en güncel olan görünür; öncekiler
        // "daha fazla göster" altında eskiden yeniye sıralı durur.
        const timeline=[{ts:card.startedTs||0,
          html:`${readingEventIcon('started')} <strong>${escapeHtml(card.userName)}</strong>, ${readingEventText(card)}`}];
        (card.notes||[]).forEach(n=>{
          timeline.push({ts:n.ts||0, page:n.page, html:escapeHtml(n.text)});
        });
        if(card.finished){
          timeline.push({ts:card.finishedTs||card.ts||0,
            html:`✅ <strong>${escapeHtml(card.userName)}</strong>, ${readingEventText({bookTitle:card.bookTitle,eventType:'finished'})}`});
        }
        timeline.sort((a,b)=>(b.ts||0)-(a.ts||0)); // en yeniden en eskiye
        const latest=timeline[0];
        const earlier=timeline.slice(1); // zaten en yeniden en eskiye sıralı
        // Her satırın altında tarih (varsa sayfa no da) etiketi — kronolojik sırayı
        // gözle de doğrulanabilir kılmak için.
        const entryLine=(item)=>`<div style="font-family:'Crimson Pro',serif;font-size:.9rem;color:var(--ink);line-height:1.5">${item.html}</div>
          <div style="font-family:'Space Mono',monospace;font-size:.65rem;color:rgba(26,18,8,.45);margin-top:.1rem">${item.page?'s. '+item.page+' · ':''}${fmtDate(item.ts)}</div>`;
        const latestHtml=entryLine(latest);
        // En güncel satır her zaman en üstte görünür; "daha fazla göster" butonu ve
        // altında açılan geçmiş, kartın tamamı tek yönde (en yeniden en eskiye) okunsun
        // diye AYNI yönde (en yeniden en eskiye) sıralı durur.
        const toggleHtml=earlier.length?`
          <div style="margin-top:.4rem">
            <button class="feed-expand-btn" id="jn-btn-${cardKey}" onclick="toggleJourneyNotes('${cardKey}')">daha fazla göster (${earlier.length})</button>
            <div id="jn-rest-${cardKey}" style="display:none;margin-top:.5rem;padding-top:.5rem;border-top:1px solid rgba(201,162,39,.15)">
              ${earlier.map(item=>`<div style="margin-bottom:.5rem">${entryLine(item)}</div>`).join('')}
            </div>
          </div>`:'';
        return delBtn+latestHtml+toggleHtml;
      })():`
        <div class="journal-quote">
          <div class="journal-quote-text">${truncateHtml(card.text,cardKey)}</div>
          <div class="journal-quote-footer">
            ${card.page?`<span class="journal-quote-page">s. ${card.page}</span>`:'<span></span>'}
            <button class="journal-copy-btn" onclick="copyCardQuote('${card.u}',${card.bookId},${card.quoteIdx})">📋 kopyala</button>
          </div>
        </div>
      `}
      <div class="journal-reactions">${feedReactionHtml(card)}</div>
    </div>`;
  }

  const visible=cards.slice(0,feedPage*PAGE_SIZE);
  const hasMore=cards.length>feedPage*PAGE_SIZE;
  const html=visible.map(cardHtml).join('')
    +(hasMore?`<button class="load-more-btn" onclick="feedPage++;renderFeed(true)">↓ Daha fazla yükle (${cards.length-feedPage*PAGE_SIZE} kaldı)</button>`:'');

  if(append){
    // Eski butonu kaldır, yeni içeriği ekle
    const oldBtn=container.querySelector('.load-more-btn');
    if(oldBtn) oldBtn.remove();
    const newCards=cards.slice((feedPage-1)*PAGE_SIZE,feedPage*PAGE_SIZE);
    container.insertAdjacentHTML('beforeend',newCards.map(cardHtml).join(''));
    if(hasMore) container.insertAdjacentHTML('beforeend',`<button class="load-more-btn" onclick="feedPage++;renderFeed(true)">↓ Daha fazla yükle (${cards.length-feedPage*PAGE_SIZE} kaldı)</button>`);
  } else {
    container.innerHTML=html;
  }
}

const FEED_TRUNCATE=300;

function truncateHtml(text,cardKey){
  const safe=escapeHtml(text);
  if(!text||text.length<=FEED_TRUNCATE) return`<span>${safe}</span>`;
  const shortSafe=escapeHtml(text.substring(0,FEED_TRUNCATE));
  return`<span>
    <span class="feed-text-short" id="fts-${cardKey}">${shortSafe}<span style="color:var(--gold)">…</span></span>
    <span class="feed-text-full" id="ftf-${cardKey}" style="display:none">${safe}</span>
    <button class="feed-expand-btn" id="feb-${cardKey}" onclick="toggleFeedText('${cardKey}')">daha fazla</button>
  </span>`;
}

function toggleJourneyNotes(key){
  const rest=document.getElementById('jn-rest-'+key);
  const btn=document.getElementById('jn-btn-'+key);
  if(!rest) return;
  const isOpen=rest.style.display!=='none';
  rest.style.display=isOpen?'none':'';
  if(btn) btn.textContent=isOpen?'daha fazla göster':'daha az göster';
}

function reactionNames(reactions,r,cardKey){
  const users=Object.entries(reactions).filter(([u,arr])=>Array.isArray(arr)&&arr.includes(r));
  if(!users.length) return '';
  // G3: profili silinmiş üyenin tepkisi kartta duruyor; adı `uyeGorunenAd()` ile
  // "Silinmiş hesap" olarak çözülüyor (index.html).
  const names=users.map(([u])=>u===me?'Sen':escapeHtml(uyeGorunenAd(u)));
  if(names.length<=2) return ' · '+names.join(', ');
  const rKey=(cardKey+'_'+r).replace(/[^a-zA-Z0-9_]/g,'_');
  const visible=names.slice(0,2).join(', ');
  const rest=names.slice(2);
  return ` · <span id="rn-short-${rKey}">${visible}, <button class="reaction-more-btn" onclick="toggleReactionNames('${rKey}')">+${rest.length} kişi daha</button></span>`
    +`<span id="rn-full-${rKey}" style="display:none">${names.join(', ')} <button class="reaction-more-btn" onclick="toggleReactionNames('${rKey}')">daha az</button></span>`;
}

function toggleReactionNames(rKey){
  const short=document.getElementById('rn-short-'+rKey);
  const full=document.getElementById('rn-full-'+rKey);
  if(!short||!full) return;
  const isOpen=full.style.display!=='none';
  short.style.display=isOpen?'':'none';
  full.style.display=isOpen?'none':'';
}

function toggleFeedText(cardKey){
  const short=document.getElementById('fts-'+cardKey);
  const full=document.getElementById('ftf-'+cardKey);
  const btn=document.getElementById('feb-'+cardKey);
  if(!short||!full||!btn) return;
  const isOpen=full.style.display!=='none';
  short.style.display=isOpen?'':'none';
  full.style.display=isOpen?'none':'';
  btn.textContent=isOpen?'daha fazla':'daha az';
}

// Tıklanan reaksiyon butonunu bulup pop animasyonunu SADECE ona uygular.
// (Eskiden animasyon CSS'te .active class'ına bağlıydı; her re-render'da tüm
// kartlardaki tüm daha-önce-reaksiyon-verilmiş butonlar yeniden oluşturulduğu
// için hepsi birden animasyon oynatıyordu. Bkz. ö40-devir-teslim-notu #5.)
function flashReactionPop(oldBtn){
  if(!oldBtn||!oldBtn.dataset) return;
  const key=oldBtn.dataset.cardkey, r=oldBtn.dataset.r;
  if(key===undefined||r===undefined) return;
  const btns=document.querySelectorAll(`.journal-reaction-btn[data-cardkey="${CSS.escape(key)}"]`);
  for(const b of btns){
    if(b.dataset.r===r){
      b.classList.add('reaction-pop');
      b.addEventListener('animationend',()=>b.classList.remove('reaction-pop'),{once:true});
      break;
    }
  }
}

// ── KEŞİF KARTI ──────────────────────────────────────────────────────────────
// ⚠️ DİYAR ADINA TÜRKÇE EK GETİRME. Kart metni bilerek
// "<üye> yeni bir diyar keşfetti: <Diyar>" biçiminde — ad cümlenin SONUNDA ve
// hiç ek almıyor. Gökşin 2026-08-22'de böyle istedi, gerekçesi doğru:
// "Narnia'yı" doğru ama "Empis'i", "Arrakis'i" olmalı; ek adın son sesine göre
// değişiyor ve katalog büyüdükçe yanlış çıkması kaçınılmaz.
// (Aynı tuzak ülke kartında hâlâ duruyor: `${card.country}'yı`. Dokunulmadı,
//  ayrı bir iş.)
//
// ── Kartın görseli ───────────────────────────────────────────────────────────
// Şekil TEK YERDEN değişiyor. Gökşin karar verince burayı çevir:
//   'asimetrik' → haritadaki yırtık kenar maskesi (aynı tohum, aynı üreteç,
//                 yani kart haritadan kopmuş bir parça gibi durur)
//   'kare'      → tam 1:1, hafif yuvarlatılmış köşe
//   'madalyon'  → daire, ince altın çerçeve
const REALM_CARD_SHAPE='asimetrik';

function realmCardImageHtml(card){
  if(!card.diyarGorsel) return '';
  const kucuk=encodeURI('diyarlar/kucuk/'+card.diyarGorsel);
  const buyuk=encodeURI('diyarlar/'+card.diyarGorsel);
  // Küçük kopya yoksa büyüğüne düş — haritadaki (dhGorselAta) desenin aynısı.
  const fb=`onerror="this.onerror=null;this.src='${buyuk}'"`;
  let stil='';
  if(REALM_CARD_SHAPE==='asimetrik'&&typeof dhMaskeUret==='function'&&typeof dhTohumla==='function'){
    const sert=(typeof DH!=='undefined'&&DH.ayar)?DH.ayar.yumusak:65;
    const sekil=((typeof DH!=='undefined'&&DH.ayar)?DH.ayar.sekil:197)/100;
    const m=dhMaskeUret(dhTohumla(card.diyarId+'|'+card.diyarGorsel),sert,sekil);
    stil=`-webkit-mask-image:${m};mask-image:${m};-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;`;
  } else if(REALM_CARD_SHAPE==='madalyon'){
    stil='border-radius:50%;border:1px solid rgba(201,162,39,.55);';
  } else {
    stil='border-radius:6px;';
  }
  return `<img class="realm-feed-img" src="${kucuk}" ${fb} alt="${escapeHtml(card.diyarAd)}" loading="lazy" style="${stil}">`;
}

// ── REAKSİYON DEPOSU (K6) ────────────────────────────────────────────────────
// Reaksiyonlar eskiden ait oldukları kaydın (kitap/hikâye/olay) İÇİNDE duruyordu.
// Bu iki ayrı soruna yol açıyordu:
//  (1) Ortak "diğer alanlar" bloğuna yazıldıkları için her reaksiyon çakışma
//      kontrolüne giriyordu — iki üye aynı anda aktifken kırmızı "SUNUCUYA
//      KAYDEDİLEMEDİ (çakışma…)" bandı çıkıp reaksiyon geri alınıyordu.
//  (2) BAŞKASININ kitabındaki değerlendirme/alıntı reaksiyonu hiç kaydedilmiyordu:
//      saveDb() Firebase'e yalnızca db.books[me]'yi yazar, o yüzden başkasının
//      kaydına yazılan reaksiyon sayfa yenilenince sessizce kayboluyordu
//      (bildirim gidiyordu, veri gitmiyordu — kullanıcı 2026-08-11'de doğruladı).
// Çözüm: her reaksiyon kendi yaprağına yazılıyor →
//      aa-v4/reactions/<kartKimliği>/<kullanıcı> = [emoji,...]
// Kimse kimsenin yaprağına dokunmadığı için çakışma imkânsız; kartın sahibinin kim
// olduğu da önemsiz hale geliyor.
// ESKİ VERİYE DOKUNULMUYOR: taşıma/toplu yazma YOK. Kayıtların içindeki eski
// reaksiyonlar okunmaya devam ediyor, yalnızca yeni yazmalar bu düğüme gidiyor;
// mergedReactions() ikisini ekranda birleştiriyor.
// Firebase boş diziyi saklamadığı için "artık hiç reaksiyonum yok" durumu açık bir
// işaretle yazılıyor — yoksa kayıt silinir ve eski gömülü reaksiyon geri canlanırdı.
const REACTION_EMPTY='-';

function reactionPathKey(cardKey){
  return String(cardKey).replace(/[.#$/\[\]]/g,'_');
}

// Kart kimliği — feedReactionHtml'deki data-cardkey ile AYNI değeri üretmeli.
function feedCardKey(card){
  switch(card.type){
    case 'story':            return `story_${card.u}_${card.storyId}`;
    case 'series_event':     return `seriesev_${card.u}_${card.seriesEventId}`;
    case 'country_event':    return `countryev_${card.u}_${card.countryEventId}`;
    case 'realm_event':      return `realmev_${card.u}_${card.realmEventId}`;
    // Rozet kartıyla aynı kalıp: her yeni rekor yeni bir kimlik, yani yeni bir
    // duyuru. Eski rekorun reaksiyonları yeni rekora taşınmıyor.
    case 'oyun_rekor':       return `oyunrekor_${card.u}_${card.oyunId}_${card.ts}`;
    case 'oyku_kesif':       return `oykukesif_${card.u}_${card.oykuId}`;
    case 'badge':            return `badge_${card.u}_${card.badgeId}_${card.ts}`;
    // Yığın kartları eskiden bu listede hiç yoktu ve sondaki review dalına düşüyordu —
    // yani bir üyenin TÜM yığın kartları `review_<üye>_undefined` kimliğini paylaşıyordu.
    // Kimlik artık veri anahtarı olduğu için düzeltildi.
    case 'streak_milestone': return `sm_${card.u}_${card.months}_${card.ts}`;
    case 'reading_event':    return `readingev_${card.u}_${card.readingEventId}`;
    case 'yil_ozeti':        return `yilozeti_${card.u}_${card.yil}`;
    case 'quote':            return `quote_${card.u}_${card.bookId}_${card.quoteIdx}`;
    default:                 return `review_${card.u}_${card.bookId}`;
  }
}

// Gösterim için: eski gömülü reaksiyonlar + yeni düğüm. Yeni düğüm kullanıcı bazında
// üstün gelir (birisi reaksiyonunu geri çekmişse eski kayıttan geri gelmemeli).
function mergedReactions(cardKey,embedded){
  const out={};
  for(const [u,arr] of Object.entries(embedded||{})) if(Array.isArray(arr)) out[u]=arr;
  const fresh=(db.reactions&&db.reactions[reactionPathKey(cardKey)])||{};
  for(const [u,val] of Object.entries(fresh)){
    if(val===REACTION_EMPTY) delete out[u];
    else if(Array.isArray(val)) out[u]=val;
  }
  return out;
}

// Emojiyi ekler/çıkarır ve YALNIZCA kendi yaprağını yazar.
// Dönen değer: emoji eklendiyse true (bildirim yalnızca eklemede gönderilir).
function applyReactionToggle(cardKey,embedded,reaction){
  const current=mergedReactions(cardKey,embedded)[me];
  const list=Array.isArray(current)?[...current]:[];
  const idx=list.indexOf(reaction);
  const added=idx===-1;
  if(added) list.push(reaction); else list.splice(idx,1);
  const key=reactionPathKey(cardKey);
  const value=list.length?list:REACTION_EMPTY;
  if(!db.reactions) db.reactions={};
  if(!db.reactions[key]) db.reactions[key]={};
  db.reactions[key][me]=value;
  fbSet('aa-v4/reactions/'+key+'/'+me,value);
  return added;
}

function toggleSeriesEventReaction(owner,eventId,reaction,btnEl){
  if(!db.seriesEvents||!db.seriesEvents[owner]) return;
  const ev=db.seriesEvents[owner].find(e=>e.id===eventId);
  if(!ev) return;
  const added=applyReactionToggle(`seriesev_${owner}_${eventId}`,ev.reactions,reaction);
  if(added&&owner!==me) pushReactionNotif(owner,me,reaction,ev.seriesName||'seri');
  renderFeed();flashReactionPop(btnEl);
}

function toggleStoryReaction(storyOwner,storyId,reaction,btnEl){
  if(!db.stories||!db.stories[storyOwner]) return;
  const story=db.stories[storyOwner].find(s=>s.id===storyId);
  if(!story) return;
  const added=applyReactionToggle(`story_${storyOwner}_${storyId}`,story.reactions,reaction);
  if(added&&storyOwner!==me) pushReactionNotif(storyOwner,me,reaction,story.title||'hikâye');
  renderFeed();flashReactionPop(btnEl);
}

function toggleStreakMilestoneReaction(owner,eventId,reaction,btnEl){
  if(!db.streakEvents||!db.streakEvents[owner]) return;
  const ev=db.streakEvents[owner].find(e=>`sm_${owner}_${e.months}_${e.ts}`===eventId);
  if(!ev) return;
  const added=applyReactionToggle(`sm_${owner}_${ev.months}_${ev.ts}`,ev.reactions,reaction);
  if(added&&owner!==me) pushReactionNotif(owner,me,reaction,ev.months+' aylık seri');
  renderFeed();flashReactionPop(btnEl);
}

function toggleCountryEventReaction(owner,eventId,reaction,btnEl){
  if(!db.countryEvents||!db.countryEvents[owner]) return;
  const ev=db.countryEvents[owner].find(e=>e.id===eventId);
  if(!ev) return;
  const added=applyReactionToggle(`countryev_${owner}_${eventId}`,ev.reactions,reaction);
  if(added&&owner!==me) pushReactionNotif(owner,me,reaction,ev.country||'yeni ülke');
  renderFeed();flashReactionPop(btnEl);
}

// Diyar keşfi. ⚠️ Olay kaydına HİÇ dokunmuyor: reaksiyonlar K6 deseniyle
// kendi düğümlerinde (aa-v4/reactions/...) duruyor, realmEvents yalnızca
// okunuyor. Böylece başkasının keşfine tepki vermek onun granüler yoluna
// yazmaya çalışmıyor.
function toggleRealmEventReaction(owner,eventId,reaction,btnEl){
  if(!db.realmEvents||!db.realmEvents[owner]) return;
  const ev=db.realmEvents[owner].find(e=>e.id===eventId);
  if(!ev) return;
  const diyar=(typeof DIYAR_KATALOG!=='undefined'?DIYAR_KATALOG:[]).find(d=>d.id===ev.diyarId);
  const added=applyReactionToggle(`realmev_${owner}_${eventId}`,ev.reactions,reaction);
  if(added&&owner!==me) pushReactionNotif(owner,me,reaction,(diyar&&diyar.ad)||'yeni diyar');
  renderFeed();flashReactionPop(btnEl);
}

/* Buluntu metin kartının cümlesi — Gökşin: "bir kaç farklı şekilde ifade
   edilse". Seçim KART KİMLİĞİNDEN hesaplanıyor (rastgele değil): sayfa
   yenilenince aynı kartın cümlesi değişmez, farklı kartlar farklı cümle alır.
   ⚠️ İsme ek getiren cümle YOK ("Gökşin'in", "Nimet'in"): Türkçe ek her isme
   kuralla doğru getirilemiyor. {ad} yalnız yalın hâlde kullanılır.
   Yeni cümle eklemek/çıkarmak serbest; eskiler başka cümleye kayabilir, o kadar. */
const OYKU_KESIF_CUMLELERI = [
  '{ad} kayıp bir öykünün bütün sayfalarını buldu:',
  '{ad} yeni bir buluntu metni gün ışığına çıkardı:',
  'Hayaletin feneri bir buluntu metni aydınlattı. Bulan: {ad}',
  '{ad} dağılmış sayfaları bir araya getirdi. Ortaya çıkan buluntu metin:',
  'Tozlu rafların arasından bir buluntu metin çıktı. Bulan: {ad}',
  '{ad} bir buluntu metnin izini sürdü ve sonunda buldu:',
  'Bir öykü daha kayıp olmaktan kurtuldu. {ad} buldu:',
];
function oykuKesifCumlesi(card){
  const anahtar = `${card.u}_${card.oykuId}`;
  let h = 0; for (const ch of anahtar) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  const kalip = OYKU_KESIF_CUMLELERI[h % OYKU_KESIF_CUMLELERI.length];
  return escapeHtml(kalip).replace('{ad}', `<strong>${escapeHtml(card.userName || '')}</strong>`);
}

/* Kayda gömülü tepkisi olmayan kartlar (oyun rekoru, buluntu metin):
   tepki yalnız aa-v4/reactions/<kart kimliği> altında tutuluyor. */
function toggleKimlikReaction(cardKey,owner,etiket,reaction,btnEl){
  const added=applyReactionToggle(cardKey,undefined,reaction);
  if(added&&owner!==me) pushReactionNotif(owner,me,reaction,etiket||'oyun');
  renderFeed();flashReactionPop(btnEl);
}

function toggleBadgeEventReaction(owner,eventId,reaction,btnEl){
  if(!db.badgeEvents||!db.badgeEvents[owner]) return;
  const ev=db.badgeEvents[owner].find(e=>e.id===eventId);
  if(!ev) return;
  const added=applyReactionToggle(`badge_${owner}_${ev.badgeId}_${ev.ts}`,ev.reactions,reaction);
  if(added&&owner!==me) pushReactionNotif(owner,me,reaction,ev.name||'rozet');
  renderFeed();flashReactionPop(btnEl);
}

function toggleReadingEventReaction(owner,eventId,reaction,btnEl){
  if(!db.readingEvents||!db.readingEvents[owner]) return;
  const ev=db.readingEvents[owner].find(e=>e.id===eventId);
  if(!ev) return;
  const added=applyReactionToggle(`readingev_${owner}_${eventId}`,ev.reactions,reaction);
  if(added&&owner!==me) pushReactionNotif(owner,me,reaction,ev.bookTitle||'kitap');
  renderFeed();flashReactionPop(btnEl);
}

// Kullanıcının kendi rozet/okuma-olayı kartını akıştan silmesi — küçük ✕, inline "emin misin?" onayı
function startFeedEventDelete(btnEl,cardType,eventId){
  const wrap=btnEl.closest('.feed-del-wrap');
  if(!wrap) return;
  wrap.innerHTML=`<span style="font-size:.62rem;color:var(--rust);font-family:'Space Mono',monospace">Emin misin?</span>
    <button class="btn btn-sm btn-danger" style="font-size:.58rem;padding:.1rem .3rem" onclick="confirmFeedEventDelete(this,'${cardType}','${eventId}')">Sil</button>
    <button class="btn btn-sm" style="font-size:.58rem;padding:.1rem .3rem;background:rgba(74,103,65,.1);color:var(--moss)" onclick="cancelFeedEventDelete(this,'${cardType}','${eventId}')">Vazgeç</button>`;
  wrap._delTimer=setTimeout(()=>{
    if(document.body.contains(wrap)){
      wrap.innerHTML=`<button class="feed-del-x" onclick="startFeedEventDelete(this,'${cardType}','${eventId}')" title="Sil">✕</button>`;
    }
  },4000);
}

function cancelFeedEventDelete(elInside,cardType,eventId){
  const wrap=elInside.closest('.feed-del-wrap');
  if(!wrap) return;
  if(wrap._delTimer) clearTimeout(wrap._delTimer);
  wrap.innerHTML=`<button class="feed-del-x" onclick="startFeedEventDelete(this,'${cardType}','${eventId}')" title="Sil">✕</button>`;
}

function confirmFeedEventDelete(btnEl,cardType,eventId){
  const wrap=btnEl.closest('.feed-del-wrap');
  if(wrap&&wrap._delTimer) clearTimeout(wrap._delTimer);
  if(cardType==='badge'){
    if(db.badgeEvents&&db.badgeEvents[me]){
      const idx=db.badgeEvents[me].findIndex(e=>e.id===eventId);
      if(idx>-1) db.badgeEvents[me].splice(idx,1);
    }
  } else if(cardType==='reading'){
    if(db.readingEvents&&db.readingEvents[me]){
      const idx=db.readingEvents[me].findIndex(e=>e.id===eventId);
      if(idx>-1) db.readingEvents[me].splice(idx,1);
    }
  } else if(cardType==='series_event'){
    if(db.seriesEvents&&db.seriesEvents[me]){
      const idx=db.seriesEvents[me].findIndex(e=>e.id===Number(eventId));
      if(idx>-1) db.seriesEvents[me].splice(idx,1);
    }
  } else if(cardType==='country_event'){
    if(db.countryEvents&&db.countryEvents[me]){
      const idx=db.countryEvents[me].findIndex(e=>e.id===Number(eventId));
      if(idx>-1) db.countryEvents[me].splice(idx,1);
    }
  } else if(cardType==='story'){
    if(db.stories&&db.stories[me]){
      const idx=db.stories[me].findIndex(s=>s.id===Number(eventId));
      if(idx>-1){
        const silinen=db.stories[me][idx];
        db.stories[me].splice(idx,1);
        /* Silinen öykü bir diyar açmışsa ve başka okuma onu desteklemiyorsa
           keşif de geri alınsın (2026-09-11). Kitap silmedeki davranışın
           aynısı. Listeden ÇIKARILDIKTAN sonra çağrılıyor — kontrol güncel
           listeye bakıyor. */
        if(silinen && typeof diyarKaydiniGeriAl==='function'){
          diyarKaydiniGeriAl({title:silinen.title,author:silinen.author,series:null})
            .catch(e=>console.warn('diyar geri alma (öykü silme):',e));
        }
      }
    }
  } else if(cardType==='yil_ozeti'){
    if(typeof yoAkistanKaldir==='function') yoAkistanKaldir(eventId);
  } else if(cardType==='streak_milestone'){
    if(db.streakEvents&&db.streakEvents[me]){
      const idx=db.streakEvents[me].findIndex(e=>`sm_${me}_${e.months}_${e.ts}`===eventId);
      if(idx>-1) db.streakEvents[me].splice(idx,1);
    }
  }
  saveDb();
  renderFeed();
}

let journalFilter='all';

function filterJournal(f,el){
  journalFilter=f; journalPage=1;
  document.querySelectorAll('.filter-tab').forEach(t=>t.classList.remove('active'));
  if(el) el.classList.add('active');
  renderJournal();
}

function buildJournalDropdowns(allCards){
  const authorSel=document.getElementById('journalFilterAuthor');
  const bookSel=document.getElementById('journalFilterBook');
  if(!authorSel) return;
  const curAuthor=authorSel.value, curBook=bookSel.value;
  const authors=new Set(), books=new Set();
  allCards.forEach(c=>{
    if(c.author) authors.add(c.author);
    if(c.bookTitle) books.add(c.bookTitle);
  });
  authorSel.innerHTML='<option value="">✍️ Yazar</option>'+[...authors].sort().map(a=>`<option value="${a}"${a===curAuthor?' selected':''}>${a}</option>`).join('');
  bookSel.innerHTML='<option value="">📖 Kitap</option>'+[...books].sort().map(b=>`<option value="${b}"${b===curBook?' selected':''}>${b}</option>`).join('');
}

let journalQuickRating=0;

function selectJournalEntryType(el){
  document.querySelectorAll('#journalEntryTypeChips .chip').forEach(c=>c.classList.remove('active'));
  el.classList.add('active');
  const val=el.dataset.val;
  document.getElementById('journalReviewWrap').style.display=val==='review'?'':'none';
  document.getElementById('journalQuoteWrap').style.display=val==='quote'?'':'none';
  const formBody=document.getElementById('addJournalFormBody');
  if(formBody) formBody.classList.add('open');
}
function toggleAddJournalSection(forceOpen){
  const body=document.getElementById('addJournalAccBody');
  const btn=document.getElementById('addJournalToggleBtn');
  if(!body) return;
  const willOpen=typeof forceOpen==='boolean'?forceOpen:!body.classList.contains('open');
  body.classList.toggle('open',willOpen);
  if(btn) btn.style.display=willOpen?'none':'';
  if(!willOpen){
    const formBody=document.getElementById('addJournalFormBody');
    if(formBody) formBody.classList.remove('open');
    document.querySelectorAll('#journalEntryTypeChips .chip').forEach(c=>c.classList.remove('active'));
  }
}

function setJournalQuickRating(val){
  journalQuickRating=journalQuickRating===val?0:val;
  document.querySelectorAll('#journalQuickStars .star-btn').forEach(btn=>{
    btn.classList.toggle('active',journalQuickRating>=parseFloat(btn.dataset.val));
  });
  const lbl=document.getElementById('journalQuickRatingLabel');
  if(lbl) lbl.textContent=journalQuickRating>0?journalQuickRating+'/5':'';
}

function populateJournalBookSelect(){
  // Artık sadece veriyi hazırlıyoruz, dropdown doldurmaya gerek yok
}

let _journalAcBooks=[];
function journalBookAcSearch(q){
  if(!_journalAcBooks.length){
    _journalAcBooks=(db.books[me]||[]).filter(b=>b.title&&!b.title.startsWith('ISBN:')&&b.readingStatus!=='wishlist'&&b.readingStatus!=='planned');
    _journalAcBooks.sort((a,b)=>(a.title||'').localeCompare(b.title||'','tr'));
  }
  const list=document.getElementById('journalBookAcList');
  if(!q.trim()){list.style.display='none';return;}
  const ql=q.toLowerCase();
  const matches=_journalAcBooks.filter(b=>(b.title||'').toLowerCase().includes(ql)||(b.author||'').toLowerCase().includes(ql)).slice(0,8);
  if(!matches.length){list.style.display='none';return;}
  list.innerHTML=matches.map(b=>`<div class="autocomplete-item" onmousedown="journalBookAcSelect(${b.id},'${(b.title||'').replace(/'/g,"\\'")}')">
    <span class="ac-title">${b.title}</span>${b.author?`<span class="ac-author"> — ${b.author}</span>`:''}
  </div>`).join('');
  list.style.display='';
}
function journalBookAcSelect(id, title){
  document.getElementById('journalBookSelect').value=id;
  document.getElementById('journalBookSearch').value=title;
  document.getElementById('journalBookAcList').style.display='none';
}
function journalBookAcHide(){
  const list=document.getElementById('journalBookAcList');
  if(list) list.style.display='none';
}

function addJournalEntry(){
  const bookId=parseInt(document.getElementById('journalBookSelect').value);
  if(!bookId){notify('⚠️','Lütfen bir kitap seç.');return;}
  const book=(db.books[me]||[]).find(b=>b.id===bookId);
  if(!book) return;
  const typeEl=document.querySelector('#journalEntryTypeChips .chip.active');
  const type=typeEl?typeEl.dataset.val:'review';
  const st=document.getElementById('journalEntryStatus');

  if(type==='review'){
    const text=document.getElementById('journalReviewText').value.trim();
    if(!text){notify('⚠️','Değerlendirme metni boş olamaz.');return;}
    book.review=text;
    book.reviewTs=Date.now();
    if(journalQuickRating>0) book.rating=journalQuickRating;
    // sıfırla
    document.getElementById('journalReviewText').value='';
    journalQuickRating=0;
    document.querySelectorAll('#journalQuickStars .star-btn').forEach(b=>b.classList.remove('active'));
  } else {
    const text=document.getElementById('journalQuoteText').value.trim();
    if(!text){notify('⚠️','Alıntı metni boş olamaz.');return;}
    const page=document.getElementById('journalQuotePage').value;
    if(!book.quotes) book.quotes=[];
    book.quotes.push({text, page:page?parseInt(page):null, ts:Date.now()});
    document.getElementById('journalQuoteText').value='';
    document.getElementById('journalQuotePage').value='';
  }

  saveDb();
  renderJournal();
  renderFeed();
  st.textContent='✓ Eklendi!';
  setTimeout(()=>st.textContent='',2500);
  notify('📒 Deftere eklendi',`"${book.title}" için ${type==='review'?'değerlendirme':'alıntı'} kaydedildi.`);
}

function switchJournalTab(tab){
  document.getElementById('jPanel-public').style.display = tab==='public' ? '' : 'none';
  document.getElementById('jPanel-private').style.display = tab==='private' ? '' : 'none';
  document.getElementById('jTab-public').classList.toggle('active', tab==='public');
  document.getElementById('jTab-private').classList.toggle('active', tab==='private');
  if(tab==='private'){privateNotesPage=1;renderPrivateNotes();}
}

function renderPrivateNotes(){
  const container = document.getElementById('privateNotesContainer');
  if(!container) return;
  const q = (document.getElementById('privateNotesSearch')?.value||'').toLowerCase().trim();
  const onlyNoted = document.getElementById('privateNotesOnlyNoted')?.checked ?? true;
  const showArchive = document.getElementById('privateNotesShowArchive')?.checked ?? false;

  // Arşivlenmiş notlar
  if(showArchive){
    const archived=(db.archivedNotes&&db.archivedNotes[me])||[];
    const filteredArch=archived.filter(n=>
      !q||(n.title||'').toLowerCase().includes(q)||(n.author||'').toLowerCase().includes(q)||(n.comment||'').toLowerCase().includes(q)
    );
    if(!filteredArch.length){
      container.innerHTML=`<div class="empty-state" style="padding:1.5rem">Arşivde not yok.</div>`;
      return;
    }
    container.innerHTML=`<div style="font-family:'Space Mono',monospace;font-size:.6rem;color:var(--rust);opacity:.6;margin-bottom:.5rem;text-transform:uppercase;letter-spacing:.08em">📦 Kütüphaneden kaldırılan kitapların notları</div>`
      +filteredArch.map((n,i)=>`
      <div style="border-bottom:1px solid rgba(201,162,39,.1);padding:.75rem 0">
        <div style="display:flex;align-items:center;gap:.5rem;margin-bottom:.35rem">
          <span style="font-family:'Playfair Display',serif;font-size:.95rem;font-weight:600;color:var(--ink);flex:1">${n.title}</span>
          ${n.author?`<span style="font-size:.75rem;color:var(--rust);font-style:italic">${n.author}</span>`:''}
          <button onclick="event.stopPropagation();deleteArchivedNote(${i},this)" style="background:rgba(138,69,19,.12);border:1px solid rgba(138,69,19,.25);border-radius:4px;cursor:pointer;font-size:.7rem;color:var(--rust);padding:.1rem .4rem;flex-shrink:0" title="Notu sil">✕ sil</button>
        </div>
        <div style="font-family:'Crimson Pro',serif;font-size:.9rem;font-style:italic;color:var(--ink);opacity:.8;white-space:pre-wrap">${n.comment}</div>
      </div>`).join('');
    return;
  }

  const allMyBooks = myBooks().filter(b=>b.title&&!b.title.startsWith('ISBN:')&&b.readingStatus!=='wishlist');
  allMyBooks.sort((a,b)=>(b.addedAt||0)>(a.addedAt||0)?1:-1);

  let filtered = allMyBooks;
  filtered = filtered.filter(b=>b.readingStatus!=='planned'||b.comment);
  if(onlyNoted) filtered = filtered.filter(b=>b.comment);
  if(q) filtered = filtered.filter(b=>(b.title||'').toLowerCase().includes(q)||(b.author||'').toLowerCase().includes(q)||(b.comment||'').toLowerCase().includes(q));

  if(!filtered.length){
    const msg = onlyNoted && !q ? 'Henüz kişisel not yok. Bir kitabı açıp not ekle, ya da "Sadece notlu" filtresini kaldır.'
      : q ? 'Arama sonucu bulunamadı.' : 'Henüz kitap yok.';
    container.innerHTML=`<div class="empty-state" style="padding:1.5rem">${msg}</div>`;
    return;
  }

  const statusIcon = s => s==='reading'?'📖':s==='paused'?'🚧':s==='planned'?'⏳':'✅';

  const visible = filtered.slice(0, privateNotesPage * PAGE_SIZE);
  const hasMore = filtered.length > privateNotesPage * PAGE_SIZE;

  container.innerHTML = visible.map(b=>{
    const note = b.comment||'';
    const sid = `pnote-${b.id}`;
    return `<div style="border-bottom:1px solid rgba(201,162,39,.1);padding:.75rem 0">
      <div style="display:flex;align-items:center;gap:.5rem;margin-bottom:.35rem;cursor:pointer;flex-wrap:wrap" onclick="togglePrivateNote('${sid}')">
        <span style="font-size:.85rem">${statusIcon(b.readingStatus)}</span>
        <span style="font-family:'Playfair Display',serif;font-size:.95rem;font-weight:600;color:var(--ink);flex:1">${b.title}</span>
        ${b.author?`<span style="font-size:.75rem;color:var(--rust);font-style:italic;flex-shrink:0">${b.author}</span>`:''}
        ${note?`<button onclick="event.stopPropagation();deletePrivateNote(${b.id},this)" style="background:rgba(138,69,19,.12);border:1px solid rgba(138,69,19,.25);border-radius:4px;cursor:pointer;font-size:.7rem;color:var(--rust);padding:.1rem .4rem;flex-shrink:0" title="Notu sil">✕ sil</button>`:''}
        <span style="font-size:.7rem;color:var(--gold);opacity:.7;flex-shrink:0">${note?'✏️ not var':'+ ekle'}</span>
      </div>
      <div id="${sid}" style="display:none;margin-top:.35rem">
        <textarea class="book-input" style="width:100%;min-height:90px;resize:vertical;font-family:'Crimson Pro',serif;font-size:.93rem;box-sizing:border-box"
          placeholder="Kişisel notun... (sadece sen görebilirsin)"
          onchange="savePrivateNote(${b.id},this.value)">${note}</textarea>
      </div>
    </div>`;
  }).join('')
  +(hasMore?`<button class="load-more-btn" onclick="privateNotesPage++;renderPrivateNotes()">↓ Daha fazla yükle (${filtered.length-privateNotesPage*PAGE_SIZE} kaldı)</button>`:'');
}

function deletePrivateNote(bookId, btn){
  const book=(db.books[me]||[]).find(b=>b.id===bookId);
  if(!book) return;
  showInlineConfirm(btn, 'Notu sil?', ()=>{
    book.comment=null;
    saveDb();
    renderPrivateNotes();
  });
}

function deleteArchivedNote(idx, btn){
  if(!db.archivedNotes||!db.archivedNotes[me]) return;
  showInlineConfirm(btn, 'Kalıcı sil?', ()=>{
    db.archivedNotes[me].splice(idx,1);
    saveDb();
    renderPrivateNotes();
  });
}

function showInlineConfirm(anchorBtn, label, onConfirm){
  // Varsa önceki confirm kutusunu kapat
  document.querySelectorAll('.inline-confirm-box').forEach(el=>el.remove());
  const box=document.createElement('span');
  box.className='inline-confirm-box';
  box.style.cssText="display:inline-flex;align-items:center;gap:.3rem;background:var(--cream);border:1px solid rgba(138,69,19,.35);border-radius:6px;padding:.2rem .45rem;font-family:Space Mono,monospace;font-size:.6rem;color:var(--rust);box-shadow:0 2px 8px rgba(0,0,0,.12);position:relative;z-index:10;vertical-align:middle;margin-left:.3rem";
  box.innerHTML=`<span>${label}</span><button style="background:rgba(138,69,19,.18);border:1px solid rgba(138,69,19,.3);border-radius:3px;cursor:pointer;font-size:.6rem;color:var(--rust);padding:.05rem .3rem" class="ic-yes">Evet</button><button style="background:transparent;border:none;cursor:pointer;font-size:.6rem;color:var(--rust);opacity:.6;padding:.05rem .2rem" class="ic-no">İptal</button>`;
  box.querySelector('.ic-yes').onclick=(e)=>{e.stopPropagation();box.remove();onConfirm();};
  box.querySelector('.ic-no').onclick=(e)=>{e.stopPropagation();box.remove();};
  anchorBtn.insertAdjacentElement('afterend',box);
  // Dışarı tıklayınca kapat
  setTimeout(()=>document.addEventListener('click',function h(){box.remove();document.removeEventListener('click',h);},{once:true}),10);
}

function togglePrivateNote(sid){
  const el = document.getElementById(sid);
  if(!el) return;
  el.style.display = el.style.display==='none' ? '' : 'none';
  if(el.style.display!=='none') el.querySelector('textarea').focus();
}

function savePrivateNote(bookId, value){
  const book = (db.books[me]||[]).find(b=>b.id===bookId);
  if(!book) return;
  book.comment = value.trim()||null;
  saveDb();
}

function renderJournal(){
  const container=document.getElementById('journalContainer');
  if(!container) return;

  const searchText=(document.getElementById('journalSearchText')?.value||'').toLowerCase().trim();
  const filterAuthor=document.getElementById('journalFilterAuthor')?.value||'';
  const filterBook=document.getElementById('journalFilterBook')?.value||'';

  const myBooksList=db.books[me]||[];

  // Kitap bazlı grupla
  let bookGroups=myBooksList
    .filter(b=>b.title&&!b.title.startsWith('ISBN:')&&b.readingStatus!=='planned')
    .map(b=>({
      book:b,
      review:(b.review&&b.review.trim())?{text:b.review,rating:b.rating||0,ts:b.reviewTs||b.addedAt||0}:null,
      quotes:(b.quotes||[]).map((q,qi)=>({...q,qi})),
    }))
    .filter(g=>g.review||g.quotes.length);

  buildJournalDropdowns(myBooksList.flatMap(b=>{
    const c=[];
    if(b.review) c.push({type:'review',bookTitle:b.title,author:b.author});
    (b.quotes||[]).forEach(q=>c.push({type:'quote',bookTitle:b.title,author:b.author}));
    return c;
  }));

  // Filtrele
  if(journalFilter==='reviews') bookGroups=bookGroups.filter(g=>g.review);
  if(journalFilter==='quotes') bookGroups=bookGroups.filter(g=>g.quotes.length);
  if(journalFilter==='starred') bookGroups=bookGroups.filter(g=>g.book.reviewStarred||(g.book.quotes||[]).some(q=>q.starred));
  if(filterAuthor) bookGroups=bookGroups.filter(g=>(g.book.author||'')=== filterAuthor);
  if(filterBook) bookGroups=bookGroups.filter(g=>g.book.title===filterBook);
  if(searchText) bookGroups=bookGroups.filter(g=>
    (g.book.title||'').toLowerCase().includes(searchText)||
    (g.book.author||'').toLowerCase().includes(searchText)||
    (g.review&&g.review.text.toLowerCase().includes(searchText))||
    g.quotes.some(q=>(q.text||'').toLowerCase().includes(searchText))
  );

  // Sırala — en son eklenen/düzenlenen üste
  bookGroups.sort((a,b)=>{
    const tsA=Math.max(a.review?.ts||0,...a.quotes.map(q=>q.ts||0));
    const tsB=Math.max(b.review?.ts||0,...b.quotes.map(q=>q.ts||0));
    return tsB-tsA;
  });

  if(!bookGroups.length){
    container.innerHTML=`<div class="empty-state" style="padding:2rem">
      ${(journalFilter==='all'&&!searchText&&!filterAuthor&&!filterBook)
        ?'Henüz defter girişi yok. Kitap detayından puan, yorum veya alıntı ekleyebilirsin.'
        :'Bu kriterlere uygun içerik bulunamadı.'}
    </div>`;
    return;
  }

  function fmtDate(ts){
    if(!ts) return '';
    const d=new Date(typeof ts==='number'?ts:ts);
    if(isNaN(d)) return '';
    return d.toLocaleDateString('tr-TR',{day:'numeric',month:'short',year:'numeric'});
  }

  function stars(r){return r?'⭐'.repeat(Math.floor(r))+(r%1?'½':''):'';}

  function starToggleHtml(b, type, qi){
    const isStarred = type==='review'
      ? (b.reviewStarred||false)
      : ((b.quotes||[])[qi]?.starred||false);
    const onclick = type==='review'
      ? `toggleJournalStar(${b.id},'review',-1)`
      : `toggleJournalStar(${b.id},'quote',${qi})`;
    return `<button onclick="${onclick}" style="background:${isStarred?'rgba(201,162,39,.2)':'rgba(201,162,39,.07)'};border:1px solid ${isStarred?'rgba(201,162,39,.5)':'rgba(201,162,39,.2)'};border-radius:4px;cursor:pointer;font-size:.75rem;padding:.1rem .35rem;color:${isStarred?'var(--gold)':'rgba(201,162,39,.4)'}" title="${isStarred?'Yer imini kaldır':'Yer imi ekle'}">${isStarred?'🔖 yer imi var':'🔖'}</button>`;
  }

  const visible=bookGroups.slice(0,journalPage*PAGE_SIZE);
  const hasMore=bookGroups.length>journalPage*PAGE_SIZE;

  container.innerHTML=visible.map(g=>{
    const b=g.book;
    const openKey=`jbook_${b.id}`;
    const isOpen=sessionStorage.getItem(openKey)!=='0';
    const reviewCount=g.review?1:0;
    const quoteCount=g.quotes.length;
    const badge=stars(b.rating);
    const hasStarred=(b.reviewStarred)||(b.quotes||[]).some(q=>q.starred);

    const reviewHtml=g.review?`
      <div style="padding:.6rem .75rem;border-radius:4px;background:rgba(138,69,19,.06);margin-bottom:.5rem">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:.35rem;flex-wrap:wrap;gap:.3rem">
          <span class="journal-entry-type-badge journal-type-review">📖 değerlendirme</span>
          <div style="display:flex;align-items:center;gap:.5rem">
            ${badge?`<span style="font-size:.8rem">${badge}</span>`:''}
            <span style="font-family:'Space Mono',monospace;font-size:.55rem;opacity:.5">${fmtDate(g.review.ts)}</span>
            ${starToggleHtml(b,'review',-1)}
            <button style="background:rgba(201,162,39,.12);border:1px solid rgba(201,162,39,.3);border-radius:4px;cursor:pointer;font-size:.65rem;color:var(--rust);padding:.1rem .35rem;font-family:'Space Mono',monospace" onclick="openBook(${b.id})">✏️ düzenle</button>
          </div>
        </div>
        <div class="journal-review">${truncateHtml(g.review.text,`jrev_${b.id}`)}</div>
      </div>`:''

    const quotesHtml=g.quotes.map((q,i)=>`
      <div style="padding:.5rem .75rem;border-radius:4px;background:rgba(201,162,39,.05);margin-bottom:.4rem;border-left:2px solid rgba(201,162,39,.3)">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:.5rem;flex-wrap:wrap">
          <span class="journal-entry-type-badge journal-type-quote" style="flex-shrink:0">💬 alıntı</span>
          <div style="display:flex;align-items:center;gap:.4rem;flex-shrink:0">
            ${q.page?`<span style="font-family:'Space Mono',monospace;font-size:.55rem;opacity:.5">s.${q.page}</span>`:''}
            <span style="font-family:'Space Mono',monospace;font-size:.55rem;opacity:.5">${fmtDate(q.ts)}</span>
            ${starToggleHtml(b,'quote',q.qi)}
            <button style="background:rgba(201,162,39,.08);border:1px solid rgba(201,162,39,.2);border-radius:4px;cursor:pointer;font-size:.65rem;color:var(--rust);padding:.1rem .35rem;font-family:'Space Mono',monospace" onclick="copyCardQuote('${me}',${b.id},${q.qi})">📋 kopyala</button>
            <button style="background:rgba(138,69,19,.12);border:1px solid rgba(138,69,19,.25);border-radius:4px;cursor:pointer;font-size:.65rem;color:var(--rust);padding:.1rem .35rem;font-family:'Space Mono',monospace" onclick="deleteQuote(${b.id},${q.qi},this)">✕ sil</button>
          </div>
        </div>
        <div class="journal-quote-text" style="margin-top:.3rem">${truncateHtml(q.text,`jq_${b.id}_${q.qi}`)}</div>
      </div>`).join('');

    return`<div class="journal-entry" style="padding:0;overflow:hidden">
      <div style="display:flex;align-items:center;gap:.5rem;padding:.75rem;cursor:pointer;background:rgba(201,162,39,.04);border-bottom:1px solid rgba(201,162,39,.1)"
        onclick="toggleJournalBook('${openKey}','jbody_${b.id}')">
        <div style="flex:1;min-width:0">
          <div style="font-family:'Playfair Display',serif;font-size:.98rem;font-weight:700;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${b.title}</div>
          ${b.author?`<div style="font-size:.75rem;color:var(--rust);font-style:italic">${b.author}</div>`:''}
        </div>
        <div style="display:flex;align-items:center;gap:.4rem;flex-shrink:0">
          ${hasStarred?'<span style="font-size:.75rem">🔖</span>':''}
          ${badge?`<span style="font-size:.75rem">${badge}</span>`:''}
          ${reviewCount?`<span style="font-family:'Space Mono',monospace;font-size:.55rem;background:rgba(138,69,19,.12);color:var(--rust);padding:.1rem .35rem;border-radius:20px">📖 ${reviewCount}</span>`:''}
          ${quoteCount?`<span style="font-family:'Space Mono',monospace;font-size:.55rem;background:rgba(201,162,39,.12);color:#9a7a10;padding:.1rem .35rem;border-radius:20px">💬 ${quoteCount}</span>`:''}
          <span style="color:var(--gold);font-size:.8rem">${isOpen?'▲':'▼'}</span>
        </div>
      </div>
      <div id="jbody_${b.id}" style="display:${isOpen?'':'none'};padding:.6rem .75rem">
        ${reviewHtml}
        ${quotesHtml}
        <button style="background:rgba(201,162,39,.08);border:1px solid rgba(201,162,39,.2);border-radius:4px;cursor:pointer;font-size:.7rem;color:var(--rust);padding:.25rem .6rem;font-family:'Space Mono',monospace;margin-top:.3rem" onclick="openBook(${b.id})">+ değerlendirme veya alıntı ekle</button>
      </div>
    </div>`;
  }).join('')
  +(hasMore?`<button class="load-more-btn" onclick="journalPage++;renderJournal()">↓ Daha fazla yükle (${bookGroups.length-journalPage*PAGE_SIZE} kaldı)</button>`:'');
}

function toggleJournalStar(bookId, type, qi){
  const book=(db.books[me]||[]).find(b=>b.id===bookId);
  if(!book) return;
  if(type==='review'){
    book.reviewStarred=!book.reviewStarred;
  } else {
    if(book.quotes&&book.quotes[qi]){
      book.quotes[qi].starred=!book.quotes[qi].starred;
    }
  }
  saveDb();
  renderJournal();
}

function toggleJournalBook(key, bodyId){
  const body=document.getElementById(bodyId);
  if(!body) return;
  const isOpen=body.style.display!=='none';
  body.style.display=isOpen?'none':'';
  sessionStorage.setItem(key,isOpen?'0':'1');
  renderJournal();
}

function deleteQuote(bookId, qi, btn){
  const book=(db.books[me]||[]).find(b=>b.id===bookId);
  if(!book||!book.quotes) return;
  showInlineConfirm(btn, 'Alıntıyı sil?', ()=>{
    book.quotes.splice(qi,1);
    saveDb();
    renderJournal();
    renderFeed();
  });
}



function countReaction(bookOwner,bookId,reaction){
  const book=(db.books[bookOwner]||[]).find(b=>b.id===bookId);
  if(!book||!book.reactions) return 0;
  return Object.values(book.reactions).filter(arr=>arr.includes(reaction)).length;
}

function toggleReaction(bookOwner,bookId,reaction){
  const book=(db.books[bookOwner]||[]).find(b=>b.id===bookId);
  if(!book) return;
  if(!book.reactions) book.reactions={};
  if(!book.reactions[me]) book.reactions[me]=[];
  const idx=book.reactions[me].indexOf(reaction);
  if(idx>-1) book.reactions[me].splice(idx,1);
  else book.reactions[me].push(reaction);
  saveDb();renderJournal();
}

// 👍 butonuna sağ tıklayınca açılan ek emoji paneli. Ayrı bir veri yapısı gerekmiyor — panelden
// seçilen emoji, o kartın normal reaksiyon fonksiyonuna 👍 yerine aynı şekilde gönderiliyor
// (reactions[me] zaten birden fazla emoji tutabilen bir dizi).
const THUMB_PICKER_EMOJIS=['😂','😢','😤','🤯','❤️','💩'];
function openThumbPicker(ev,fnName,baseArgs,btnEl){
  ev.preventDefault();
  closeThumbPicker();
  const panel=document.createElement('div');
  panel.className='thumb-picker';
  panel.style.cssText='position:fixed;z-index:9000;background:var(--parchment);border:1px solid rgba(201,162,39,.45);'
    +'border-radius:24px;padding:.35rem .5rem;display:flex;gap:.25rem;box-shadow:0 8px 24px rgba(0,0,0,.3);';
  THUMB_PICKER_EMOJIS.forEach(em=>{
    const b=document.createElement('button');
    b.type='button';
    b.textContent=em;
    b.style.cssText='background:none;border:none;font-size:1.25rem;line-height:1;cursor:pointer;padding:.15rem .25rem;'
      +'border-radius:50%;transition:transform .12s ease;';
    b.onmouseenter=()=>{b.style.transform='scale(1.35)';};
    b.onmouseleave=()=>{b.style.transform='';};
    b.onclick=(e)=>{
      e.stopPropagation();
      window[fnName](...baseArgs,em,btnEl);
      closeThumbPicker();
    };
    panel.appendChild(b);
  });
  document.body.appendChild(panel);
  const rect=panel.getBoundingClientRect();
  let x=ev.clientX-rect.width/2;
  x=Math.max(6,Math.min(x,window.innerWidth-rect.width-6));
  let y=ev.clientY-rect.height-12;
  if(y<6) y=ev.clientY+12;
  panel.style.left=x+'px';
  panel.style.top=y+'px';
  window._thumbPickerPanel=panel;
  setTimeout(()=>document.addEventListener('click',closeThumbPicker,{once:true}),0);
  document.addEventListener('keydown',_thumbPickerEscHandler);
}
function _thumbPickerEscHandler(e){
  if(e.key==='Escape') closeThumbPicker();
}
function closeThumbPicker(){
  if(window._thumbPickerPanel){
    window._thumbPickerPanel.remove();
    window._thumbPickerPanel=null;
  }
  document.removeEventListener('keydown',_thumbPickerEscHandler);
}

// Kart bazlı reaksiyon (değerlendirme veya alıntı)
function toggleCardReaction(type,bookOwner,bookId,quoteIdx,reaction,btnEl){
  const book=(db.books[bookOwner]||[]).find(b=>b.id===bookId);
  if(!book) return;
  // K6: kitap kaydına artık YAZMIYORUZ. Başkasının kitabına yazılan reaksiyon
  // Firebase'e hiç ulaşmıyordu (saveDb yalnızca db.books[me]'yi gönderir).
  let embedded,cardKey;
  if(type==='review'){
    embedded=book.reviewReactions;
    cardKey=`review_${bookOwner}_${bookId}`;
  } else {
    if(!book.quotes||!book.quotes[quoteIdx]) return;
    embedded=book.quotes[quoteIdx].reactions;
    cardKey=`quote_${bookOwner}_${bookId}_${quoteIdx}`;
  }
  const added=applyReactionToggle(cardKey,embedded,reaction);
  if(added&&bookOwner!==me) pushReactionNotif(bookOwner,me,reaction,book.title||'kitap');
  renderJournal();renderFeed();flashReactionPop(btnEl);
}

function copyCardQuote(bookOwner,bookId,quoteIdx){
  const book=(db.books[bookOwner]||[]).find(b=>b.id===bookId);
  if(!book||!book.quotes) return;
  const q=book.quotes[quoteIdx];
  if(!q) return;
  const text=`"${q.text}"${q.page?' (s. '+q.page+')':''}\n— ${book.title}, ${book.author||''}`;
  navigator.clipboard.writeText(text).then(()=>notify('📋 Kopyalandı','Alıntı panoya kopyalandı.'));
}
