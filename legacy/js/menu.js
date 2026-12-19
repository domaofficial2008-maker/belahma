/* =====================================================================
   menu.js — واجهة الزبون: الهيدر، الهيرو، الأقسام، الأصناف، التفاصيل،
   السلة، إرسال الطلب. كل البيانات من BELAHMA.store.
   ===================================================================== */
window.BELAHMA = window.BELAHMA || {};
var BELAHMA = window.BELAHMA;

(function () {
  const t = (k, v) => BELAHMA.i18n.t(k, v);
  const pick = (o, base) => BELAHMA.i18n.pick(o, base);
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => Number(n || 0).toLocaleString('en-US');
  const cur = () => BELAHMA.i18n.lang === 'ar'
    ? ((state.menu && state.menu.settings.currency) || 'ج.م')
    : 'EGP';

  const ICON = {
    cart: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.6 3.6h2.2l2.3 10.6a1.9 1.9 0 0 0 1.9 1.5h7.6a1.9 1.9 0 0 0 1.9-1.5L20 7H6.2"/><circle cx="9.6" cy="19.4" r="1.35"/><circle cx="17.2" cy="19.4" r="1.35"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.4"/><path d="M12 7.6V12l3 1.8"/></svg>',
    flame: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.2c3.2 3.4 5.6 5.9 5.6 9.1A5.6 5.6 0 0 1 12 18a5.6 5.6 0 0 1-5.6-5.7c0-1.6.7-2.9 1.7-4.2"/><path d="M12 18c1.5 0 2.6-1.1 2.6-2.6 0-1.4-1.3-2.6-2.6-4.2-1.3 1.6-2.6 2.8-2.6 4.2C9.4 16.9 10.5 18 12 18z"/></svg>',
    tag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.3 12.6l-7.7 7.7a1.9 1.9 0 0 1-2.7 0l-6.2-6.2a1.9 1.9 0 0 1-.6-1.4V5.4c0-1 .8-1.8 1.8-1.8h7.3c.5 0 1 .2 1.4.6l6.7 6.7a1.9 1.9 0 0 1 0 1.7z"/><circle cx="8.2" cy="8.2" r="1.3"/></svg>',
    menu: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>'
  };

  const state = {
    menu: null, activeCat: null, query: '', cart: {}, table: '', note: '',
    custName: '', custPhone: '',
    detail: null, sending: false
  };

  /* ---------- اسم ورقم الزبون ---------- */
  const arDigits = '٠١٢٣٤٥٦٧٨٩';
  function normPhone(v) {
    return String(v == null ? '' : v)
      .replace(/[٠-٩]/g, d => String(arDigits.indexOf(d)))
      .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
      .replace(/[^0-9]/g, '')
      .replace(/^0020/, '')
      .replace(/^20(?=1[0-9]{9}$)/, '')
      .replace(/^1(?=0[0-9]{9}$)/, '0');
  }
  const validPhone = v => /^01[0125][0-9]{8}$/.test(normPhone(v));
  const validName = v => String(v || '').trim().length >= 2 && !/^[0-9\s\p{P}\p{S}]+$/u.test(String(v).trim());

  /* ---------- colour helpers ---------- */
  function hexToHsl(hex) {
    hex = String(hex || '#ff4d1a').replace('#', '');
    if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
    const r = parseInt(hex.slice(0, 2), 16) / 255, g = parseInt(hex.slice(2, 4), 16) / 255, b = parseInt(hex.slice(4, 6), 16) / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0; const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > .5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0));
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return { h, s: s * 100, l: l * 100 };
  }
  function hashHue(str) {
    let h = 2166136261;
    for (let i = 0; i < String(str).length; i++) { h ^= String(str).charCodeAt(i); h = Math.imul(h, 16777619); }
    return Math.abs(h) % 360;
  }
  const hsl = (h, s, l) => 'hsl(' + ((h % 360) + 360) % 360 + ' ' + Math.round(s) + '% ' + Math.round(l) + '%)';

  function categoryPalette(cat) {
    const a = hexToHsl(cat.c1), b = hexToHsl(cat.c2);
    return { a, b, glow: hexToHsl(cat.glow || cat.c1) };
  }
  function itemPalette(cat, item) {
    const p = categoryPalette(cat);
    const jitter = (hashHue(item.id + '|bh') % 45) - 22;      // كل صنف بدرجة مختلفة
    const h1 = p.a.h + jitter, h2 = p.b.h + jitter * .6;
    return {
      s1: hsl(h1, Math.min(96, p.a.s + 6), Math.max(52, p.a.l)),
      s2: hsl(h2, Math.min(92, p.b.s), Math.max(26, p.b.l - 6)),
      sg: hsl(p.glow.h + jitter, 92, 52)
    };
  }

  function applyTheme(cat) {
    if (!cat) return;
    const p = categoryPalette(cat);
    const r = document.documentElement.style;
    r.setProperty('--c1', cat.c1); r.setProperty('--c2', cat.c2);
    r.setProperty('--glow', cat.glow || cat.c1);
    r.setProperty('--c1-soft', 'hsla(' + Math.round(p.a.h) + ',90%,58%,.18)');
    r.setProperty('--c2-soft', 'hsla(' + Math.round(p.b.h) + ',85%,60%,.13)');
  }

  /* ---------- open / closed (مصدر واحد للحالة في كل الصفحة) ---------- */
  const toMin = v => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(v || '').trim()); return m ? (+m[1]) * 60 + (+m[2]) : null; };
  function nowMinutes(tz) {
    try {
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: tz || (BELAHMA.config && BELAHMA.config.timezone) || 'Africa/Cairo',
        hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
      }).formatToParts(new Date());
      const h = Number((parts.find(p => p.type === 'hour') || {}).value);
      const m = Number((parts.find(p => p.type === 'minute') || {}).value);
      if (!isNaN(h) && !isNaN(m)) return h * 60 + m;
    } catch (e) { /* متصفح قديم؟ نرجع لساعة الجهاز */ }
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  }
  /* المواعيد من settings.hours — بتعدّي نص الليل (12:00 → 02:00) */
  function openStatus(s) {
    s = s || (state.menu && state.menu.settings) || {};
    const o = toMin(s.hours && s.hours.open), c = toMin(s.hours && s.hours.close);
    if (o == null || c == null) return { open: true, at: '' };
    const mins = nowMinutes(s.timezone);
    const open = o === c ? true : (c > o ? (mins >= o && mins < c) : (mins >= o || mins < c));
    return { open: open, at: open ? (s.hours.close) : (s.hours.open) };
  }

  /* ---------- nav ---------- */
  function renderTop() {
    const s = state.menu.settings;
    const st = openStatus(s);
    const count = cartCount();
    const mark = s.logo_url
      ? `<img src="${esc(s.logo_url)}" alt="">`
      : BELAHMA.brand.emblem({ metal: true });
    const stPill = `<span class="pill ${st.open ? 'live' : 'shut'}"><span class="dot-live"></span>${st.open ? t('open') : t('closed')}${st.at ? ' · ' + (st.open ? t('closesAt', { t: st.at }) : t('opensAt', { t: st.at })) : ''}</span>`;
    $('#top').innerHTML = `
      <div class="top-in">
        <a class="brand" href="#top" data-act="home" aria-label="${esc(pick(s, 'name'))}">
          <span class="logo">${mark}</span>
          <span class="brand-txt">
            <span class="brand-name">${esc(pick(s, 'name'))}</span>
            <span class="brand-sub">${esc(pick(s, 'tagline'))}</span>
          </span>
        </a>
        <nav class="nav-links" aria-label="${t('navMenu')}">
          <a href="#top" data-act="home">${t('navHome')}</a>
          <a href="#menu" data-act="toMenu">${t('navMenu')}</a>
          <a href="#foot" data-act="toFoot">${t('navLocation')}</a>
          <a href="#foot" data-act="toFoot">${t('navContact')}</a>
        </nav>
        <div class="top-actions">
          <button class="btn-brand primary nav-cta" data-act="order">${t('orderNow')}</button>
          <button class="icon-btn lang-btn" data-act="lang" aria-label="language">${t('langSwitch')}</button>
          <button class="icon-btn" data-act="cart" aria-label="${t('cart')}">${ICON.cart}${count ? `<span class="badge-dot">${count}</span>` : ''}</button>
          <button class="icon-btn burger" data-act="nav" aria-label="${t('navMenu')}" aria-expanded="false" aria-controls="navsheet">${ICON.menu}</button>
        </div>
      </div>
      <div class="nav-sheet" id="navsheet" aria-hidden="true">
        <div>
          <a href="#top" data-act="home">${t('navHome')} <span>Home</span></a>
          <a href="#menu" data-act="toMenu">${t('navMenu')} <span>Menu</span></a>
          <a href="#foot" data-act="toFoot">${t('navLocation')} <span>Location</span></a>
          <a href="#foot" data-act="toFoot">${t('navContact')} <span>Contact</span></a>
        </div>
        <div class="ns-foot">
          ${stPill}
          ${pick(s, 'location') ? `<span class="pill">${esc(pick(s, 'location'))}</span>` : ''}
          ${state.table ? `<span class="pill">${t('table')} ${esc(state.table)}</span>` : ''}
        </div>
      </div>`;
  }

  /* ---------- hero ---------- */
  function heroImage() {
    const cat = (state.menu.categories || []).find(c => c.image_url);
    if (cat) return cat.image_url;
    const it = (state.menu.items || []).find(i => i.image_url);
    return it ? it.image_url : '';
  }

  function renderHero() {
    const s = state.menu.settings;
    const total = state.menu.items.filter(i => i.available).length;
    const st = openStatus(s);
    const img = heroImage();
    const loc = pick(s, 'location');
    const hours = s.hours && s.hours.open ? `${s.hours.open} – ${s.hours.close}` : '';
    const embers = Array.from({ length: 10 }, () => {
      const l = (Math.random() * 100).toFixed(1), d = (9 + Math.random() * 11).toFixed(1), delay = (-Math.random() * 12).toFixed(1), dx = (Math.random() * 70 - 35).toFixed(0);
      return `<span class="ember" style="left:${l}%;animation-duration:${d}s;animation-delay:${delay}s;--dx:${dx}px"></span>`;
    }).join('');
    $('#hero').innerHTML = `
      <div class="hero-media">
        ${img ? `<img class="hero-img" src="${esc(img)}" alt="" fetchpriority="high" decoding="async">` : ''}
        <div class="hero-veil"></div>
        <div class="hero-grain"></div>
      </div>
      ${embers}
      <div class="hero-inner">
        <div class="hero-mark">${BELAHMA.brand.emblem({ metal: true, label: pick(s, 'name') })}</div>
        <p class="hero-kicker">${esc(pick(s, 'tagline'))}</p>
        <h1 class="hero-title">
          <span class="t-line">${esc(t('heroT1'))}</span>
          <span class="t-line accent">${esc(t('heroT2'))}</span>
        </h1>
        <p class="hero-en"><bdi>${esc(t('heroAlt'))}</bdi></p>
        <p class="hero-sub">${esc(pick(s, 'desc'))}</p>
        <div class="hero-cta">
          <button class="btn-brand primary" data-act="order">${t('orderNow')}</button>
          <button class="btn-brand ghost" data-act="toMenu">${t('explore')}</button>
        </div>
        <div class="hero-meta">
          <span class="pill ${st.open ? 'live' : 'shut'}"><span class="dot-live"></span>${st.open ? t('open') : t('closed')}${st.at ? ' · ' + (st.open ? t('closesAt', { t: st.at }) : t('opensAt', { t: st.at })) : ''}</span>
          ${hours ? `<span class="pill">${esc(hours)}</span>` : ''}
          <span class="pill">${t('items', { n: total })}</span>
          ${state.table ? `<span class="pill">${t('table')} ${esc(state.table)}</span>` : ''}
          ${loc ? `<span class="pill">${esc(loc)}</span>` : ''}
        </div>
      </div>
      <a class="hero-scroll" href="#menu" data-act="toMenu" aria-label="${t('scrollDown')}"><i></i></a>`;
  }

  /* ---------- footer ---------- */
  function renderFoot() {
    const s = state.menu.settings;
    const st = openStatus(s);
    const loc = pick(s, 'location');
    const hours = s.hours && s.hours.open ? `${s.hours.open} – ${s.hours.close}` : '';
    const tel = String(s.phone || '').replace(/[^0-9+]/g, '');
    const wa = String(s.whatsapp || '').replace(/[^0-9]/g, '');
    const social = s.social || {};
    const socialLinks = Object.keys(social).filter(k => social[k]).map(k =>
      `<a href="${esc(social[k])}" target="_blank" rel="noopener">${esc(k)}</a>`).join(' ');
    $('#foot').innerHTML = `
      <div class="foot-brand">
        <span class="logo">${s.logo_url ? `<img src="${esc(s.logo_url)}" alt="">` : BELAHMA.brand.emblem({ metal: true })}</span>
        <div><b>${esc(pick(s, 'name'))}</b><i>${esc(pick(s, 'tagline'))}</i></div>
      </div>
      <div class="foot-grid">
        <div>
          <h4>${t('navLocation')}</h4>
          <p>${loc ? esc(loc) : t('notSet')}</p>
          ${s.maps_url ? `<a href="${esc(s.maps_url)}" target="_blank" rel="noopener">${t('openMap')} ↗</a>` : ''}
        </div>
        <div>
          <h4>${t('navContact')}</h4>
          ${s.phone ? `<a href="tel:${esc(tel)}" dir="ltr">${esc(s.phone)}</a><br>` : `<p>${t('notSet')}</p>`}
          ${wa ? `<a href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener" dir="ltr">${t('waChat')} ↗</a>` : ''}
          ${socialLinks}
        </div>
        <div>
          <h4>${t('navHours')}</h4>
          <p class="hours">${hours ? esc(hours) : t('notSet')}</p>
          <span class="pill ${st.open ? 'live' : 'shut'}"><span class="dot-live"></span>${st.open ? t('open') : t('closed')}</span>
        </div>
      </div>
      <div class="foot-bottom">
        <span>© ${new Date().getFullYear()} ${esc(pick(s, 'name'))}</span>
        <div class="sp">
          <button data-act="replayIntro">${t('replayIntro')}</button>
          <button data-act="lang">${t('langSwitch')}</button>
        </div>
      </div>`;
  }

  /* ---------- category bar ---------- */
  function renderCats() {
    const cats = state.menu.categories;
    $('#cats').innerHTML = cats.map(c => {
      const n = state.menu.items.filter(i => i.cat === c.id && i.available).length;
      return `<button class="cat ${c.id === state.activeCat ? 'on' : ''}" data-cat="${esc(c.id)}"
        style="--cc1:${esc(c.c1)};--cc2:${esc(c.c2)};--ccg:${esc(c.glow || c.c1)}">
        <span class="ci">${esc(c.emoji)}</span>
        <span><span class="cn">${esc(pick(c, 'name'))}</span>${n}${BELAHMA.i18n.lang === 'ar' ? ' صنف' : ' items'}</span>
      </button>`;
    }).join('');
  }

  function cartCount() {
    return Object.keys(state.cart).reduce((s, k) => s + state.cart[k].qty, 0);
  }
  function cartTotal() {
    return Object.keys(state.cart).reduce((s, k) => {
      const l = state.cart[k];
      const it = state.menu.items.find(i => i.id === l.itemId);
      if (!it) return s;
      const size = it.sizes[l.size] ? Number(it.sizes[l.size].delta || 0) : 0;
      const ex = (l.extras || []).reduce((x, i2) => x + Number((it.extras[i2] || {}).price || 0), 0);
      return s + (Number(it.price) + size + ex) * l.qty;
    }, 0);
  }

  /* ---------- items ---------- */
  function itemCard(cat, it, idx) {
    const p = itemPalette(cat, it);
    const q = Object.keys(state.cart).filter(k => state.cart[k].itemId === it.id).reduce((s, k) => s + state.cart[k].qty, 0);
    const disc = it.old_price && it.old_price > it.price ? Math.round((1 - it.price / it.old_price) * 100) : 0;
    const badge = it.badge === 'best' ? t('bestSeller') : it.badge === 'new' ? t('isNew') : it.badge === 'special' ? t('special') : '';
    return `<article class="item ${it.available ? '' : 'off'} ${badge ? 'has-badge' : ''}" data-open="${esc(it.id)}"
        style="--s1:${p.s1};--s2:${p.s2};--sg:${p.sg};--d:${idx * 45}ms">
      ${badge ? `<span class="badge ${esc(it.badge)}">${badge}</span>` : ''}
      ${!it.available ? `<span class="badge off">${t('soldOut')}</span>` : ''}
      <div class="thumb">${it.image_url ? `<img src="${esc(it.image_url)}" alt="">` : esc(it.emoji)}</div>
      <div class="item-body">
        <div class="item-top"><div>
          <div class="item-name">${esc(pick(it, 'name'))}</div>
          <div class="item-en"><bdi>${esc(pick(it, 'name') === it.name_ar ? it.name_en : it.name_ar)}</bdi></div>
        </div></div>
        <div class="item-desc">${esc(pick(it, 'desc'))}</div>
        <div class="item-foot">
          <span class="price">${money(it.price)}<small>${esc(cur())}</small></span>
          ${disc ? `<span class="old-price">${money(it.old_price)}</span><span class="badge off" style="position:static;text-decoration:none">${t('discount', { n: disc })}</span>` : ''}
          ${!it.available ? '' : q ? `<div class="qty" data-stop="1">
              <button data-cart-dec="${esc(it.id)}">−</button><span>${q}</span>
              <button data-cart-add="${esc(it.id)}">+</button></div>`
            : `<button class="add" data-cart-add="${esc(it.id)}" aria-label="${t('add')}">+</button>`}
        </div>
      </div>
    </article>`;
  }

  function renderSections() {
    const q = state.query.trim().toLowerCase();
    const cats = state.menu.categories;
    const host = $('#sections');
    let html = '';
    cats.forEach(cat => {
      let items = state.menu.items.filter(i => i.cat === cat.id);
      if (q) items = items.filter(i => (i.name_ar + ' ' + i.name_en + ' ' + i.desc_ar + ' ' + i.desc_en).toLowerCase().includes(q));
      if (!items.length) return;
      const p = categoryPalette(cat);
      const s1 = hsl(p.a.h, Math.min(96, p.a.s + 4), Math.max(50, p.a.l));
      const s2 = hsl(p.b.h, p.b.s, Math.max(24, p.b.l - 8));
      const sg = hsl(p.glow.h, 92, 52);
      html += `<section class="sec" id="sec-${esc(cat.id)}" style="--s1:${s1};--s2:${s2};--sg:${sg}">
        <div class="sec-head">
          <div class="sec-em">${esc(cat.emoji)}</div>
          <div><div class="sec-title">${esc(pick(cat, 'name'))}</div>
            <div class="sec-sub"><bdi>${esc(pick(cat, 'name') === cat.name_ar ? cat.name_en : cat.name_ar)}</bdi> · <bdi>${t('items', { n: items.length })}</bdi></div></div>
          <div class="sec-line"></div>
        </div>
        <div class="items">${items.map((it, i) => itemCard(cat, it, i)).join('')}</div>
      </section>`;
    });
    host.innerHTML = html || `<div class="empty"><span class="em">🔍</span>${t('searchEmpty')}</div>`;
    observeReveal();
  }

  /* ---------- detail sheet ---------- */
  function openDetail(id) {
    const it = state.menu.items.find(i => i.id === id);
    if (!it) return;
    const cat = state.menu.categories.find(c => c.id === it.cat) || state.menu.categories[0];
    const p = itemPalette(cat, it);
    state.detail = { id: it.id, size: 0, extras: [], note: '', qty: 1 };
    const disc = it.old_price && it.old_price > it.price ? Math.round((1 - it.price / it.old_price) * 100) : 0;
    $('#sheet').innerHTML = `
      <div class="sheet-bg" data-close="1"></div>
      <div class="sheet-body d-sheet" style="--s1:${p.s1};--s2:${p.s2};--sg:${p.sg}">
        <div class="sheet-grab"></div>
        <button class="sheet-close" data-close="1">✕</button>
        <div class="d-hero">${it.image_url ? `<img src="${esc(it.image_url)}" alt="">` : esc(it.emoji)}</div>
        <div class="d-body">
          <div class="d-name">${esc(pick(it, 'name'))}</div>
          <div class="d-en">${esc(pick(it, 'name') === it.name_ar ? it.name_en : it.name_ar)}</div>
          <div class="d-desc">${esc(pick(it, 'desc'))}</div>
          <div class="d-meta">
            ${it.prep_time ? `<span class="pill">${ICON.clock} ${t('prepTime', { n: it.prep_time })}</span>` : ''}
            ${it.calories ? `<span class="pill">${ICON.flame} ${t('kcal', { n: it.calories })}</span>` : ''}
            ${disc ? `<span class="pill">${ICON.tag} ${t('discount', { n: disc })}</span>` : ''}
          </div>
          <div class="d-price"><b data-price>${money(it.price)}</b><span class="dim">${esc(cur())}</span>
            ${disc ? `<span class="old-price">${money(it.old_price)}</span>` : ''}</div>
          ${it.sizes && it.sizes.length ? `<div class="d-group"><h4>${t('size')}</h4><div class="opts">
            ${it.sizes.map((s, i) => `<div class="opt ${i === 0 ? 'on' : ''}" data-size="${i}">
              <span class="oi">✓</span><span class="on-txt">${esc(pick(s, 'name'))}</span>
              <span class="on-p">${s.delta ? '+' + money(s.delta) : '—'}</span></div>`).join('')}
          </div></div>` : ''}
          ${it.extras && it.extras.length ? `<div class="d-group"><h4>${t('extras')}</h4><div class="opts">
            ${it.extras.map((x, i) => `<div class="opt" data-extra="${i}">
              <span class="oi">+</span><span class="on-txt">${esc(pick(x, 'name'))}</span>
              <span class="on-p">${x.price ? '+' + money(x.price) : t('add')}</span></div>`).join('')}
          </div></div>` : ''}
          <div class="d-notes"><h4 style="font-size:12.5px;letter-spacing:1.6px;text-transform:uppercase;color:var(--dim);margin-bottom:9px">${t('notes')}</h4>
            <textarea data-dnote placeholder="${esc(t('notesPlaceholder'))}"></textarea></div>
        </div>
        <div class="d-actions">
          <div class="dq"><button data-dq="-1" aria-label="−">−</button><span data-dqty>1</span><button data-dq="1" aria-label="+">+</button></div>
          <button class="btn" data-dadd ${it.available ? '' : 'disabled'}>
            ${it.available ? t('add') + ' · ' : t('soldOut')}<span data-dtotal>${money(it.price)}</span>
          </button>
        </div>
      </div>`;
    $('#sheet').classList.add('on');
    document.body.classList.add('lock');
  }

  function detailTotal() {
    const d = state.detail; if (!d) return 0;
    const it = state.menu.items.find(i => i.id === d.id); if (!it) return 0;
    const size = it.sizes[d.size] ? Number(it.sizes[d.size].delta || 0) : 0;
    const ex = d.extras.reduce((s, i) => s + Number((it.extras[i] || {}).price || 0), 0);
    return (Number(it.price) + size + ex) * d.qty;
  }
  function refreshDetailPrice() {
    const d = state.detail; if (!d) return;
    const it = state.menu.items.find(i => i.id === d.id); if (!it) return;
    const size = it.sizes[d.size] ? Number(it.sizes[d.size].delta || 0) : 0;
    const ex = d.extras.reduce((s, i2) => s + Number((it.extras[i2] || {}).price || 0), 0);
    const unit = Number(it.price) + size + ex;
    const el = $('#sheet [data-dtotal]');
    if (el) el.textContent = money(unit * d.qty);
    const pr = $('#sheet [data-price]');
    if (pr) pr.textContent = money(unit);
  }

  function addDetailToCart() {
    const d = state.detail; if (!d) return;
    const it = state.menu.items.find(i => i.id === d.id); if (!it || !it.available) return;
    const key = d.id + '|' + d.size + '|' + d.extras.slice().sort().join(',');
    if (state.cart[key]) state.cart[key].qty += d.qty;
    else state.cart[key] = { itemId: d.id, size: d.size, extras: d.extras.slice(), note: d.note, qty: d.qty };
    closeSheet(); afterCartChange(); toast(t('added'));
  }
  function afterCartChange() { renderTop(); renderSections(); renderCartBar(); }

  function closeSheet() {
    $('#sheet').classList.remove('on');
    document.body.classList.remove('lock');
    state.detail = null;
    setTimeout(() => { if (!$('#sheet').classList.contains('on')) $('#sheet').innerHTML = ''; }, 420);
  }

  /* ---------- cart ---------- */
  function renderCartBar() {
    const n = cartCount(), total = cartTotal();
    const bar = $('#cartbar');
    if (!n) { bar.classList.remove('on'); return; }
    bar.innerHTML = `<div class="cartbar-in">
      <div class="cc"><b>${t('cart')} · ${n}</b><span>${money(total)} ${esc(cur())}</span></div>
      <button class="btn" data-act="cart">${t('cart')} →</button></div>`;
    bar.classList.add('on');
  }

  function openCart() {
    const keys = Object.keys(state.cart);
    const fee = state.table ? 0 : Number((state.menu.settings.delivery_fee || 0));
    const sub = cartTotal();
    const os = openStatus();
    const lines = keys.map(k => {
      const l = state.cart[k], it = state.menu.items.find(i => i.id === l.itemId);
      if (!it) return '';
      const cat = state.menu.categories.find(c => c.id === it.cat) || state.menu.categories[0];
      const p = itemPalette(cat, it);
      const size = it.sizes[l.size] ? pick(it.sizes[l.size], 'name') : '';
      const ex = l.extras.map(i => pick(it.extras[i], 'name')).filter(Boolean).join(' · ');
      const unit = Number(it.price) + (it.sizes[l.size] ? Number(it.sizes[l.size].delta || 0) : 0)
        + l.extras.reduce((s, i) => s + Number((it.extras[i] || {}).price || 0), 0);
      return `<div class="c-line" style="--s1:${p.s1};--s2:${p.s2}">
        <div class="ct">${it.image_url ? `<img src="${esc(it.image_url)}" alt="">` : esc(it.emoji)}</div>
        <div><div class="cn">${esc(pick(it, 'name'))}</div>
          ${size || ex ? `<div class="cs">${esc([size, ex].filter(Boolean).join(' · '))}</div>` : ''}
          <div class="cq"><button data-line-dec="${esc(k)}">−</button><span>${l.qty}</span><button data-line-add="${esc(k)}">+</button></div>
        </div>
        <div class="cp">${money(unit * l.qty)}</div>
      </div>`;
    }).join('');
    $('#sheet').innerHTML = `
      <div class="sheet-bg" data-close="1"></div>
      <div class="sheet-body">
        <div class="sheet-grab"></div>
        <button class="sheet-close" data-close="1">✕</button>
        <div class="c-head"><h3>${t('cart')}</h3>
          <span class="pill">${state.table ? t('table') + ' ' + esc(state.table) : t('takeaway')}</span></div>
        ${keys.length ? `<div class="c-lines">${lines}</div>` : `<div class="empty"><span class="em">🛒</span>${t('emptyCart')}</div>`}
        <div class="c-cust">
          <label class="c-field"><span>${t('yourName')} *</span>
            <input id="custname" autocomplete="name" value="${esc(state.custName)}" placeholder="${esc(t('yourNameHint'))}"></label>
          <label class="c-field"><span>${t('yourPhone')} *</span>
            <input id="custphone" type="tel" inputmode="numeric" autocomplete="tel" value="${esc(state.custPhone)}" placeholder="01xxxxxxxxx"></label>
          <div class="c-err" id="custerr" hidden></div>
          <div class="c-hint">${t('contactHint')}</div>
        </div>
        <div class="c-note"><textarea id="cartnote" placeholder="${esc(t('notesPlaceholder'))}">${esc(state.note || '')}</textarea></div>
        <div class="c-sum">
          <div class="c-row"><span>${t('subtotal')}</span><span class="money">${money(sub)}</span></div>
          <div class="c-row"><span>${t('delivery')}</span><span class="money">${fee ? money(fee) : '—'}</span></div>
          <div class="c-row total"><span>${t('total')}</span><span class="money">${money(sub + fee)} ${esc(cur())}</span></div>
        </div>
        <div class="c-foot">
          ${os.open ? '' : `<div class="c-closed">🔒 ${esc(t('closedOrder', { t: os.at }))}</div>`}
          <button class="btn" data-act="submit" ${keys.length && os.open ? '' : 'disabled'}>
          ${state.sending ? t('sending') : t('sendOrder')}</button></div>
      </div>`;
    $('#sheet').classList.add('on');
    document.body.classList.add('lock');
  }

  async function submitOrder() {
    if (state.sending) return;
    // بره مواعيد المطعم مفيش طلبات — والسيرفر بيرفض كمان
    const os = openStatus();
    if (!os.open) { openCart(); toast(t('closedOrder', { t: os.at })); return; }
    const noteEl = document.getElementById('cartnote');
    if (noteEl) state.note = noteEl.value;
    const nameEl = document.getElementById('custname');
    const phoneEl = document.getElementById('custphone');
    if (nameEl) state.custName = nameEl.value;
    if (phoneEl) state.custPhone = phoneEl.value;
    // الاسم والرقم شرط: مفيش طلب من غيرهم
    if (!validName(state.custName)) {
      cartError(t('nameRequired'));
      if (nameEl) nameEl.focus();
      return;
    }
    if (!validPhone(state.custPhone)) {
      cartError(t('phoneInvalid'));
      if (phoneEl) phoneEl.focus();
      return;
    }
    const items = Object.keys(state.cart).map(k => {
      const l = state.cart[k], it = state.menu.items.find(i => i.id === l.itemId);
      const size = it && it.sizes[l.size] ? it.sizes[l.size] : null;
      const unit = Number(it.price) + (size ? Number(size.delta || 0) : 0)
        + l.extras.reduce((s, i) => s + Number((it.extras[i] || {}).price || 0), 0);
      return {
        item_id: it.id, name_ar: it.name_ar, name_en: it.name_en, price: unit, qty: l.qty,
        size_ar: size ? size.name_ar : null, size_en: size ? size.name_en : null,
        extras: l.extras.map(i => ({ name_ar: it.extras[i].name_ar, name_en: it.extras[i].name_en, price: it.extras[i].price })),
        note: l.note || ''
      };
    });
    const fee = state.table ? 0 : Number((state.menu.settings.delivery_fee || 0));
    const sub = cartTotal();
    state.sending = true;
    openCart();
    try {
      const rec = await BELAHMA.store.createOrder({
        table: state.table, note: state.note, items: items,
        name: String(state.custName || '').trim(), phone: normPhone(state.custPhone),
        subtotal: sub, delivery: fee, total: sub + fee, currency: state.menu.settings.currency
      });
      state.cart = {}; state.note = '';
      showDone(rec);
    } catch (e) {
      console.error(e);
      toast(t('orderFailed'));
      state.sending = false;
      openCart();
    }
  }

  function showDone(rec) {
    $('#sheet').innerHTML = `
      <div class="sheet-bg" data-close="1"></div>
      <div class="sheet-body">
        <div class="done">
          <div class="tick"><svg viewBox="0 0 52 52"><path d="M14 27l8 8 16-17"/></svg></div>
          <h3>${t('orderSent')}</h3>
          <p>${t('orderSentBody')}</p>
          <div class="code">${esc(rec.code || '#')}</div>
          <button class="btn" data-close="1">${t('done')}</button>
        </div>
      </div>`;
    $('#sheet').classList.add('on');
    document.body.classList.add('lock');
    state.sending = false;
    afterCartChange();
  }

  function cartError(msg) {
    const el = document.getElementById('custerr');
    if (!el) { toast(msg); return; }
    el.textContent = msg;
    el.hidden = false;
  }
  function clearCartError() {
    const el = document.getElementById('custerr');
    if (el) { el.hidden = true; el.textContent = ''; }
  }

  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg; el.classList.add('on');
    clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove('on'), 2100);
  }

  /* ---------- scroll spy + reveal ---------- */
  let io = null;
  function observeReveal() {
    if (!('IntersectionObserver' in window)) { $$('.item').forEach(e => e.classList.add('reveal', 'in')); return; }
    if (!io) io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) e.target.classList.add('in'); }), { rootMargin: '0px 0px -8% 0px' });
    $$('.item:not(.reveal)').forEach(e => { e.classList.add('reveal'); io.observe(e); });
  }
  function spy() {
    const secs = $$('.sec'); if (!secs.length) return;
    let cur = secs[0].id.replace('sec-', '');
    for (const s of secs) if (s.getBoundingClientRect().top - 150 <= 0) cur = s.id.replace('sec-', '');
    if (cur !== state.activeCat) {
      state.activeCat = cur;
      const cat = state.menu.categories.find(c => c.id === cur);
      applyTheme(cat);
      $$('.cat').forEach(b => b.classList.toggle('on', b.dataset.cat === cur));
      const on = $('.cat.on');
      if (on && on.scrollIntoView) on.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    }
  }

  /* ---------- nav helpers ---------- */
  function closeNav() {
    const sh = $('#navsheet');
    if (!sh) return;
    sh.classList.remove('on');
    sh.setAttribute('aria-hidden', 'true');
    const b = $('.burger'); if (b) b.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('lock');
  }
  function navH() {
    const v = getComputedStyle(document.documentElement).getPropertyValue('--navh');
    return parseInt(v, 10) || 64;
  }
  function scrollToMenu() {
    const c = $('#cats') || $('#sections');
    if (!c) return;
    const y = c.getBoundingClientRect().top + window.scrollY - navH() - 6;
    window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
  }

  /* ---------- events ---------- */
  function bind() {
    document.addEventListener('click', e => {
      const el = e.target.closest('[data-act],[data-cat],[data-open],[data-add],[data-cart-add],[data-cart-dec],[data-line-add],[data-line-dec],[data-size],[data-extra],[data-dadd],[data-dq],[data-close]');
      if (!el) return;
      const d = el.dataset;
      if (d.cat) {
        const cat = state.menu.categories.find(c => c.id === d.cat);
        state.activeCat = d.cat; applyTheme(cat);
        $$('.cat').forEach(b => b.classList.toggle('on', b.dataset.cat === d.cat));
        const sec = document.getElementById('sec-' + d.cat);
        if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      if (d.act === 'nav') {
        const sh = $('#navsheet');
        const on = !!sh && !sh.classList.contains('on');
        if (sh) { sh.classList.toggle('on', on); sh.setAttribute('aria-hidden', on ? 'false' : 'true'); }
        el.setAttribute('aria-expanded', on ? 'true' : 'false');
        document.body.classList.toggle('lock', on);
        return;
      }
      if (d.act === 'home') { closeNav(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
      if (d.act === 'toMenu') { closeNav(); scrollToMenu(); return; }
      if (d.act === 'toFoot') { closeNav(); const f = $('#foot'); if (f) f.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      if (d.act === 'order') {
        closeNav();
        if (cartCount()) openCart();
        else { scrollToMenu(); toast(t('pickFirst')); }
        return;
      }
      if (d.act === 'replayIntro') { if (BELAHMA.intro) BELAHMA.intro.replay(); return; }
      if (d.act === 'lang') { BELAHMA.i18n.set(BELAHMA.i18n.other); return; }
      if (d.act === 'search') { const w = $('#searchwrap'); w.hidden = !w.hidden; if (!w.hidden) $('#search').focus(); return; }
      if (d.act === 'cart') { openCart(); return; }
      if (d.act === 'explore') { const s = $('#sec-' + state.activeCat); if (s) s.scrollIntoView({ behavior: 'smooth' }); return; }
      if (d.act === 'submit') { submitOrder(); return; }
      if (d.dq) {
        const d2 = state.detail; if (!d2) return;
        d2.qty = Math.max(1, Math.min(99, d2.qty + Number(d.dq)));
        const q = $('#sheet [data-dqty]'); if (q) q.textContent = d2.qty;
        refreshDetailPrice();
        return;
      }
      if (d.open) { openDetail(d.open); return; }
      if (d.close !== undefined) { closeSheet(); return; }
      if (d.cartAdd) {
        const key = d.cartAdd + '|0|';
        const it = state.menu.items.find(i => i.id === d.cartAdd);
        if (!it || !it.available) return;
        if (state.cart[key]) state.cart[key].qty++;
        else state.cart[key] = { itemId: d.cartAdd, size: 0, extras: [], note: '', qty: 1 };
        afterCartChange(); toast(t('added'));
        return;
      }
      if (d.cartDec) {
        const key = Object.keys(state.cart).find(k => k.indexOf(d.cartDec + '|') === 0);
        if (!key) return;
        state.cart[key].qty--;
        if (state.cart[key].qty <= 0) delete state.cart[key];
        afterCartChange(); return;
      }
      if (d.lineAdd) { state.cart[d.lineAdd].qty++; openCart(); return; }
      if (d.lineDec) {
        state.cart[d.lineDec].qty--;
        if (state.cart[d.lineDec].qty <= 0) delete state.cart[d.lineDec];
        afterCartChange(); openCart(); return;
      }
      if (d.size !== undefined) {
        state.detail.size = Number(d.size);
        $$('#sheet [data-size]').forEach(x => x.classList.toggle('on', Number(x.dataset.size) === state.detail.size));
        refreshDetailPrice(); return;
      }
      if (d.extra !== undefined) {
        const i = Number(d.extra);
        const arr = state.detail.extras;
        const at = arr.indexOf(i);
        if (at >= 0) arr.splice(at, 1); else arr.push(i);
        el.classList.toggle('on');
        refreshDetailPrice(); return;
      }
      if (d.dadd !== undefined) { addDetailToCart(); return; }
    });

    document.addEventListener('input', e => {
      if (e.target.id === 'search') { state.query = e.target.value; renderSections(); }
      if (e.target.id === 'custname') { state.custName = e.target.value; clearCartError(); }
      if (e.target.id === 'custphone') { state.custPhone = e.target.value; clearCartError(); }
      if (e.target.hasAttribute('data-dnote') && state.detail) state.detail.note = e.target.value;
    });

    window.addEventListener('scroll', spy, { passive: true });
  }

  /* ---------- embers ---------- */
  function embers() {
    const sky = $('#sky');
    for (let i = 0; i < 14; i++) {
      const s = document.createElement('span');
      s.className = 'ember';
      s.style.left = (Math.random() * 100).toFixed(1) + '%';
      s.style.animationDuration = (9 + Math.random() * 12).toFixed(1) + 's';
      s.style.animationDelay = (-Math.random() * 14).toFixed(1) + 's';
      s.style.setProperty('--dx', ((Math.random() * 80) - 40).toFixed(0) + 'px');
      s.style.opacity = 0;
      sky.appendChild(s);
    }
  }

  /* ---------- init ---------- */
  function readTable() {
    const p = new URLSearchParams(location.search);
    let v = p.get('t') || p.get('table') || p.get('table_number');
    if (!v && location.hash) {
      const m = /(?:^|[#&?\/])t(?:able)?[=\/](\d+)/i.exec(location.hash);
      if (m) v = m[1];
    }
    state.table = (v || '').toString().replace(/[^\d٠-٩]/g, '');
  }

  function renderAll() {
    renderTop(); renderHero(); renderCats(); renderSections(); renderFoot(); renderCartBar();
  }

  async function init() {
    if (/^#\/?(staff|kitchen)/i.test(location.hash)) { location.replace('staff.html'); return; }
    BELAHMA.i18n.apply();
    readTable();
    embers();
    bind();
    state.menu = await BELAHMA.store.getMenu();
    const first = state.menu.categories[0];
    state.activeCat = first ? first.id : null;
    if (first) applyTheme(first);
    renderAll();
    $('#searchwrap').hidden = false;
    const nav = $('#top');
    const solid = () => nav && nav.classList.toggle('solid', window.scrollY > 40);
    window.addEventListener('scroll', solid, { passive: true });
    solid();
    BELAHMA.i18n.subscribe(() => renderAll());
    BELAHMA.store.subscribe(() => {
      document.getElementById('netbar').hidden = !BELAHMA.store.offline;
      renderTop();
    });
    document.getElementById('netbar').hidden = !BELAHMA.store.offline;
    if (BELAHMA.store.mode === 'supabase') BELAHMA.store.watch();
    // لو الصفحة مفتوحة وعدّت ساعة الفتح/القفل، الحالة تتحدث لوحدها
    state.openNow = openStatus().open;
    setInterval(() => {
      const now = openStatus().open;
      if (now === state.openNow) return;
      state.openNow = now;
      renderTop();
      if (document.getElementById('cartnote')) openCart();
    }, 60000);
    const loader = $('#loader');
    if (BELAHMA.intro && BELAHMA.intro.active) {
      /* المقدمة شغالة: هي اللي هتشيل القفل في الآخر */
      loader.classList.add('gone');
      BELAHMA.intro.ready();
    } else {
      setTimeout(() => { loader.classList.add('gone'); document.body.classList.remove('lock'); }, 500);
    }
  }

  BELAHMA.menu = { state, init, renderAll, applyTheme, itemPalette, categoryPalette, cartCount, cartTotal, renderTop, renderHero, renderCats, toast };
  document.addEventListener('DOMContentLoaded', init);
})();
