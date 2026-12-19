/* =====================================================================
   intro.js — المقدمة السينمائية
   جمرة → شرر ودخان → لهب → الشعار المعدني → بلحمة → الشعار النصي
   خفيفة: canvas 2D بحت، بدون أي مكتبة، وبتقف لوحدها بعد ما تخلص.
   الصوت مكتوم افتراضيًا (WebAudio مولّد — مفيش ملفات صوت).
   التفضيل محفوظ محليًا، والمقدمة بتتخطى لو الزائر شافها قبل كده.
   ===================================================================== */
window.BELAHMA = window.BELAHMA || {};
var BELAHMA = window.BELAHMA;

(function () {
  const KEY = 'belahma.intro.v1';
  const reduce = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();
  const force = /(?:\?|&)intro=1\b/.test(location.search);
  const noIntro = /(?:\?|&)intro=0\b/.test(location.search);

  const el = id => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, t) => { const x = clamp((t - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

  const intro = {
    active: false,
    _pageReady: false,
    _finish: null,
    ready() { this._pageReady = true; if (this._onReady) this._onReady(); },
    replay() {
      try { localStorage.removeItem(KEY); } catch (e) {}
      const u = new URL(location.href); u.searchParams.set('intro', '1');
      location.href = u.toString();
    }
  };
  BELAHMA.intro = intro;

  /* ---------------------------------------------------------------- sound */
  function Sound() {
    let ctx = null, master = null, crackle = null, timer = null, on = false;
    function noiseBuffer(sec) {
      const n = Math.floor(ctx.sampleRate * sec);
      const buf = ctx.createBuffer(1, n, ctx.sampleRate);
      const d = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < n; i++) {              // noise بني = صوت فحم
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        d[i] = last * 3.2;
      }
      return buf;
    }
    function start() {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
      master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
      // هدير الفحم
      const src = ctx.createBufferSource(); src.buffer = noiseBuffer(3); src.loop = true;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 620; lp.Q.value = .6;
      const g = ctx.createGain(); g.gain.value = .5;
      src.connect(lp); lp.connect(g); g.connect(master); src.start();
      master.gain.linearRampToValueAtTime(.28, ctx.currentTime + 1.6);
      // طقطقة
      crackle = () => {
        if (!on || !ctx) return;
        const b = ctx.createBufferSource(); b.buffer = noiseBuffer(.09);
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
        bp.frequency.value = 1400 + Math.random() * 2600; bp.Q.value = 1.4;
        const cg = ctx.createGain();
        const now = ctx.currentTime;
        cg.gain.setValueAtTime(0, now);
        cg.gain.linearRampToValueAtTime(.10 + Math.random() * .14, now + .006);
        cg.gain.exponentialRampToValueAtTime(.0001, now + .09);
        b.connect(bp); bp.connect(cg); cg.connect(master); b.start(now); b.stop(now + .1);
      };
      const loop = () => {
        if (!on) return;
        crackle();
        timer = setTimeout(loop, 90 + Math.random() * 420);
      };
      loop();
    }
    return {
      get on() { return on; },
      async toggle() {
        on = !on;
        if (on) { if (!ctx) start(); else if (ctx.state === 'suspended') await ctx.resume(); }
        if (ctx && master) master.gain.linearRampToValueAtTime(on ? .28 : 0, ctx.currentTime + .4);
        return on;
      },
      stop() {
        on = false; clearTimeout(timer);
        if (ctx && master) { try { master.gain.linearRampToValueAtTime(0, ctx.currentTime + .5); } catch (e) {} }
        setTimeout(() => { try { ctx && ctx.close(); } catch (e) {} ctx = null; }, 700);
      }
    };
  }

  /* ---------------------------------------------------------------- canvas */
  function FX(canvas) {
    const ctx = canvas.getContext('2d');
    let w = 0, h = 0, dpr = 1, raf = 0, last = 0, running = true;
    const sparks = [], smoke = [];

    function resize() {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = canvas.clientWidth || window.innerWidth;
      h = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function seedSmoke() {
      smoke.length = 0;
      for (let i = 0; i < 16; i++) smoke.push({
        x: Math.random() * w, y: h * (.45 + Math.random() * .6),
        r: 90 + Math.random() * 170, vy: -.12 - Math.random() * .22,
        vx: (Math.random() - .5) * .12, a: .006 + Math.random() * .012
      });
    }
    function spark(t) {
      if (sparks.length > 130) return;
      const cx = w / 2, cy = h * .46;
      const ang = -Math.PI / 2 + (Math.random() - .5) * 1.5;
      const sp = 26 + Math.random() * 90;
      sparks.push({
        x: cx + (Math.random() - .5) * w * .16, y: cy + 30 + Math.random() * 40,
        vx: Math.cos(ang) * sp * .5 + (Math.random() - .5) * 14,
        vy: Math.sin(ang) * sp, life: 0, max: 1.6 + Math.random() * 2.4,
        s: .9 + Math.random() * 2.1, hue: Math.random() < .22 ? 'turq' : 'ember'
      });
    }
    function draw(t, dt) {
      ctx.clearRect(0, 0, w, h);
      const cx = w / 2, cy = h * .46;

      /* دخان */
      if (t > 1.2) {
        ctx.save(); ctx.globalCompositeOperation = 'source-over';
        for (const p of smoke) {
          p.y += p.vy * dt * 60; p.x += p.vx * dt * 60;
          if (p.y < -p.r) { p.y = h + p.r; p.x = Math.random() * w; }
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
          g.addColorStop(0, 'rgba(120,112,104,' + p.a + ')');
          g.addColorStop(1, 'rgba(90,84,78,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.2832); ctx.fill();
        }
        ctx.restore();
      }

      /* الجمرة الأولية */
      const ignite = smooth(0, 1.5, t) * (1 - smooth(2.4, 3.6, t) * .55);
      if (ignite > 0.01) {
        const flick = .86 + Math.sin(t * 11) * .07 + Math.sin(t * 5.3) * .05;
        const r = (16 + ignite * 120) * flick;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, 'rgba(255,244,214,' + (.95 * ignite) + ')');
        g.addColorStop(.18, 'rgba(255,176,84,' + (.8 * ignite) + ')');
        g.addColorStop(.45, 'rgba(243,107,37,' + (.36 * ignite) + ')');
        g.addColorStop(1, 'rgba(140,40,0,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.2832); ctx.fill();
      }

      /* اللهب خلف الشعار */
      const fl = smooth(2.0, 3.0, t) * (1 - smooth(5.7, 6.6, t));
      if (fl > 0.01) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 3; i++) {
          const flick = .8 + Math.sin(t * (7 + i * 3.3) + i) * .12 + Math.sin(t * 17.7 + i) * .06;
          const rr = (150 + i * 70) * flick * fl;
          ctx.save();
          ctx.translate(cx, cy + 34);
          ctx.scale(.8, 1.06);                       // اللهب ممدود لفوق — التدرّج نفسه متمدد، مفيش حدّة
          const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rr);
          g.addColorStop(0, 'rgba(255,214,150,' + (.18 * fl) + ')');
          g.addColorStop(.45, 'rgba(243,120,40,' + (.11 * fl) + ')');
          g.addColorStop(1, 'rgba(180,60,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(0, 0, rr, 0, 6.2832); ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }

      /* الشرر */
      if (t > 1.0 && t < 6.6) {
        const rate = 3.2 * smooth(1.0, 2.2, t);
        let n = rate * dt * 60;
        while (n > 0) { if (Math.random() < Math.min(1, n)) spark(t); n -= 1; }
      }
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.life += dt;
        if (p.life > p.max) { sparks.splice(i, 1); continue; }
        p.vy -= 7 * dt;                       // دفع لفوق
        p.x += p.vx * dt + Math.sin(p.life * 3 + p.y * .02) * .35;
        p.y += p.vy * dt;
        const k = 1 - p.life / p.max;
        const a = Math.min(1, k * 1.8) * .9;
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.s * 3.4);
        if (p.hue === 'turq') {
          g.addColorStop(0, 'rgba(182,255,249,' + a + ')');
          g.addColorStop(.35, 'rgba(22,198,190,' + (a * .7) + ')');
          g.addColorStop(1, 'rgba(22,198,190,0)');
        } else {
          g.addColorStop(0, 'rgba(255,240,205,' + a + ')');
          g.addColorStop(.3, 'rgba(255,160,70,' + (a * .8) + ')');
          g.addColorStop(1, 'rgba(243,107,37,0)');
        }
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.s * 3.4, 0, 6.2832); ctx.fill();
      }
      ctx.restore();
    }
    function loop(ts) {
      if (!running) return;
      const t = (ts - t0) / 1000;
      const dt = last ? Math.min(.05, (ts - last) / 1000) : .016;
      last = ts;
      draw(t, dt);
      raf = requestAnimationFrame(loop);
    }
    let t0 = performance.now();
    resize(); seedSmoke();
    window.addEventListener('resize', () => { resize(); seedSmoke(); });
    raf = requestAnimationFrame(loop);
    return {
      stop() { running = false; cancelAnimationFrame(raf); }
    };
  }

  /* ---------------------------------------------------------------- timeline */
  function play() {
    const root = el('intro');
    if (!root) { intro.ready(); return; }

    const em = el('introEmblem'), word = el('introWord'), en = el('introEn'),
      ar = el('introAr'), ui = el('introUi'), flash = el('introFlash'),
      skip = el('introSkip'), snd = el('introSound');

    intro.active = true;
    document.body.classList.add('lock');
    root.classList.remove('gone');
    root.setAttribute('aria-hidden', 'false');

    const sound = Sound();
    let ended = false, fx = null;

    function finish(instant) {
      if (ended) return;
      ended = true;
      sound.stop();
      if (fx) fx.stop();
      const done = () => {
        root.classList.add('gone');
        root.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('lock');
        document.documentElement.classList.add('revealed');
        const ld = el('loader'); if (ld) ld.classList.add('gone');
        try { localStorage.setItem(KEY, '1'); } catch (e) {}
        setTimeout(() => { if (root.parentNode) root.parentNode.removeChild(root); }, 1000);
      };
      if (instant) { done(); return; }
      root.classList.add('closing');
      setTimeout(done, 420);
    }
    intro._finish = finish;

    if (skip) skip.addEventListener('click', () => finish(false));
    if (snd) snd.addEventListener('click', async () => {
      const on = await sound.toggle();
      snd.setAttribute('aria-pressed', on ? 'true' : 'false');
      snd.textContent = on ? '🔊' : '🔇';
      snd.setAttribute('aria-label', on ? 'إيقاف الصوت' : 'تشغيل الصوت');
    });

    /* حركة مخففة: نسخة ساكنة قصيرة */
    if (reduce) {
      if (ui) ui.classList.add('on');
      if (em) em.classList.add('on');
      if (word) word.classList.add('on');
      if (en) en.classList.add('on');
      if (ar) ar.classList.add('on');
      setTimeout(() => finish(false), 1500);
      return;
    }

    const canvas = el('introFx');
    let cine = null;
    if (canvas && !reduce && BELAHMA.intro3d && BELAHMA.intro3d.supported && BELAHMA.intro3d.supported()) {
      try {
        cine = BELAHMA.intro3d.create({
          canvas: canvas,
          mobile: Math.min(screen.width, screen.height) < 820 || /Mobi|Android/i.test(navigator.userAgent),
          onEnd: () => finish(false)
        });
      } catch (e) { cine = null; }
    }
    if (cine) {
      root.classList.add('is-3d');
      if (ui) ui.classList.add('on');
      cine.start();
      fx = { stop() { try { cine.stop(); } catch (e) {} } };
      setTimeout(() => finish(false), 19000);   // حزام أمان لو الجهاز اتلخم
      return;
    }
    if (canvas) fx = FX(canvas);

    const steps = [
      [500, () => ui && ui.classList.add('on')],
      [2100, () => em && em.classList.add('on')],
      [2200, () => em && em.classList.add('sweep')],
      [3350, () => word && word.classList.add('on')],
      [3950, () => en && en.classList.add('on')],
      [4450, () => ar && ar.classList.add('on')],
      [5150, () => { if (em) { em.classList.remove('sweep'); void em.offsetWidth; em.classList.add('sweep'); } }],
      [5700, () => flash && flash.classList.add('on')],
      [6150, () => { if (flash) flash.classList.remove('on'); root.classList.add('closing'); }]
    ];
    steps.forEach(([ms, fn]) => setTimeout(fn, ms));

    /* الإغلاق بيستنى الصفحة تكون جاهزة */
    const revealAt = 6600;
    const waitReady = () => {
      if (intro._pageReady) { finish(false); return; }
      let waited = 0;
      const iv = setInterval(() => {
        waited += 120;
        if (intro._pageReady || waited > 2500) { clearInterval(iv); finish(false); }
      }, 120);
    };
    setTimeout(waitReady, revealAt);

    /* لو المستخدم ساب التاب، نوقف الرسم */
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && fx) fx.stop();
    });
  }

  function boot() {
    const root = el('intro');
    if (!root) { document.documentElement.classList.add('revealed'); return; }
    let seen = false;
    try { seen = localStorage.getItem(KEY) === '1'; } catch (e) {}
    if ((seen && !force) || (noIntro && !force)) {
      root.remove();
      document.documentElement.classList.add('revealed');
      const ld = el('loader'); if (ld) ld.classList.add('gone');
      return;
    }
    if (document.documentElement.classList.contains('intro-skip')) {
      root.remove();
      document.documentElement.classList.add('revealed');
      return;
    }
    play();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
