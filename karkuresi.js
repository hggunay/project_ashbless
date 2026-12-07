/* ❄️ KAR KÜRESİ (7 Aralık 2026, Gökşin'in fikri)
   Karlı günlerde telefonu sallayınca ekranın altından kar taneleri havalanır,
   döne döne uçuşur, sonra yavaşça süzülüp kaybolur. Sallamaya devam edersen yeniden kalkar.
   - "Karlı gün": hava kodu (lastWeatherCode) bugün bir kez karlı görüldüyse gün boyu hazır.
   - Ekranda sürekli bir şey YOK; yalnız sallayınca 6-8 sn görünür.
   - Yalnız sert sallama (0.8 sn içinde 3 sarsıntı, Lucien'le aynı eşik). Her harekete tepki YOK (Gökşin ile karar).
   - Oyun penceresi açıkken ya da Lucien'in topu ekranda + sallama açıkken çalışmaz.
   - Deneme: adresin sonuna ?kar=1 eklenirse o gün karlı sayılır. */
(function(){
  const ESIK = 12, SAYI = 3, SURE = 800;            // m/s² · adet · ms
  const EN_COK = 180;                                // ekrandaki en fazla tane
  let onceki = null, sarsintilar = [], taneler = [], tuval = null, cizim = null, sonSes = 0;

  function bugun(){ return new Date().toDateString(); }
  function karKodu(c){ c = parseInt(c); return (c>=71&&c<=77)||(c>=85&&c<=86); }
  function karliGunMu(){
    try{
      if(/[?&]kar=1/.test(location.search)) localStorage.setItem('aa-kar-gunu', bugun());
      if(karKodu(localStorage.getItem('lastWeatherCode'))) localStorage.setItem('aa-kar-gunu', bugun());
      return localStorage.getItem('aa-kar-gunu') === bugun();
    }catch(e){ return false; }
  }
  function engelVar(){
    if(document.visibilityState !== 'visible') return true;
    if(document.getElementById('oyunPencere')) return true;
    try{ if(typeof lucienSallaAcikMi==='function' && lucienSallaAcikMi() && lucienTopGorunurMu()) return true; }catch(e){}
    return false;
  }

  function tuvalKur(){
    if(tuval) return;
    tuval = document.createElement('canvas');
    tuval.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9989';
    document.body.appendChild(tuval);
    boyut();
  }
  function boyut(){
    if(!tuval) return;
    const d = window.devicePixelRatio || 1;
    tuval.width = Math.round(innerWidth * d); tuval.height = Math.round(innerHeight * d);
    tuval.getContext('2d').setTransform(d,0,0,d,0,0);
  }
  addEventListener('resize', boyut);
  // Uygulamadan çıkınca kar küresini tamamen kaldır; dönüşte temiz başlasın
  document.addEventListener('visibilitychange', () => {
    if(document.visibilityState === 'visible') return;
    if(cizim) cancelAnimationFrame(cizim);
    cizim = null; sonZaman = 0; taneler = []; onceki = null; sarsintilar = [];
    if(tuval){ tuval.remove(); tuval = null; }
  });

  function savur(){
    tuvalKur();
    const W = innerWidth, H = innerHeight;
    const n = Math.min(90, EN_COK - taneler.length);
    for(let i=0;i<n;i++){
      taneler.push({
        x: Math.random()*W,
        y: H + Math.random()*40,
        vx: (Math.random()-0.5)*5,
        vy: -(Math.random()*10 + 12) * (H/800),      // yukarı fırlama (ekranın %40-85i)
        r: Math.random()*2.6 + 1.2,
        faz: Math.random()*Math.PI*2,
        donus: (Math.random()-0.5)*0.08,
        yas: 0
      });
    }
    if(!cizim){ sonZaman = 0; cizim = requestAnimationFrame(ciz); }
  }

  let sonZaman = 0;
  function ciz(zaman){
    const c = tuval.getContext('2d'), W = innerWidth, H = innerHeight;
    // Saniyeye bağlı: 60 Hz ve 120 Hz ekranda aynı hız. Birim = 1/60 sn; uzun takılmada 3 kareyle sınırla.
    const k = sonZaman ? Math.min(3, (zaman - sonZaman) / (1000/60)) : 1;
    sonZaman = zaman;
    // 7.12: başka uygulamadan dönünce Android tuvalin ayarını sıfırlayabiliyor → taneler iz bırakıp
    // beyaz çizgiler oluşturdu (Gökşin'in ekran görüntüsü). Her karede boyutu denetle, tuvalin
    // TAMAMINI ayarsız temizle, ölçeği yeniden kur.
    const d = window.devicePixelRatio || 1;
    if(tuval.width !== Math.round(W*d) || tuval.height !== Math.round(H*d)) boyut();
    c.setTransform(1,0,0,1,0,0);
    c.clearRect(0,0,tuval.width,tuval.height);
    c.setTransform(d,0,0,d,0,0);
    taneler = taneler.filter(t => t.y < H + 20 && t.yas < 720);
    for(const t of taneler){
      t.yas += k;
      t.faz += t.donus * k;
      t.vy += 0.05 * k;                               // yerçekimi
      t.vx *= Math.pow(0.985, k); t.vy *= Math.pow(0.975, k);   // su direnci gibi
      if(t.vy > 1.6) t.vy = 1.6;                      // süzülme hızı
      t.x += (t.vx + Math.sin(t.faz)*0.6) * k;
      t.y += t.vy * k;
      const sonluk = t.y > H*0.8 ? Math.max(0, (H - t.y)/(H*0.2)) : 1;   // altta solar
      c.globalAlpha = 0.85 * sonluk;
      c.fillStyle = '#f4f8ff';
      c.beginPath(); c.arc(t.x, t.y, t.r, 0, Math.PI*2); c.fill();
    }
    c.globalAlpha = 1;
    if(taneler.length){ cizim = requestAnimationFrame(ciz); }
    else { cizim = null; sonZaman = 0; tuval.remove(); tuval = null; }
  }

  function cin(){                                     // kısa, hafif çan
    if(Date.now() - sonSes < 2500) return;
    sonSes = Date.now();
    try{
      const ctx = (typeof _getNmAudioCtx==='function') ? _getNmAudioCtx() : new (window.AudioContext||window.webkitAudioContext)();
      if(ctx.state==='suspended') ctx.resume();
      [3136,3951,4699,5274].sort(()=>Math.random()-0.5).forEach((f,i)=>{
        const d = ctx.currentTime + i*0.18, o = ctx.createOscillator(), g = ctx.createGain();
        o.type='sine'; o.frequency.value=f;
        g.gain.setValueAtTime(0,d); g.gain.linearRampToValueAtTime(0.06,d+0.01);
        g.gain.exponentialRampToValueAtTime(0.001,d+1.6);
        o.connect(g); g.connect(ctx.destination); o.start(d); o.stop(d+1.6);
      });
    }catch(e){}
  }

  function hareket(e){
    const a = e.accelerationIncludingGravity || e.acceleration;
    if(!a || a.x==null) return;
    const v = [a.x||0, a.y||0, a.z||0], o = onceki;
    const fark = o ? Math.hypot(v[0]-o[0], v[1]-o[1], v[2]-o[2]) : 0;
    onceki = v;
    if(fark < ESIK) return;
    const simdi = Date.now();
    sarsintilar = sarsintilar.filter(t => simdi - t < SURE);
    sarsintilar.push(simdi);
    if(sarsintilar.length < SAYI) return;
    sarsintilar = [];
    if(!karliGunMu() || engelVar()) return;
    savur(); cin();
  }

  if(typeof DeviceMotionEvent === 'undefined') return;
  window.addEventListener('devicemotion', hareket);
  // iPhone: hareket izni yalnız dokunuşla istenebilir → karlı günde ilk dokunuşta sessizce iste
  if(typeof DeviceMotionEvent.requestPermission === 'function'){
    document.addEventListener('touchend', function iste(){
      if(!karliGunMu()) return;
      document.removeEventListener('touchend', iste, true);
      try{ DeviceMotionEvent.requestPermission().catch(()=>{}); }catch(e){}
    }, true);
  }
})();
