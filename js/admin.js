/* =====================================================================
   admin.js — هيكل لوحة الإدارة: جلسة، تنقّل، نظرة عامة، هوية المطعم.
   ===================================================================== */
window.BELAHMA = window.BELAHMA || {};
var BELAHMA = window.BELAHMA;

(function () {
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 0 });

  const SESSION = 'belahma.admin.session';
  const IDLE_MS = 3 * 60 * 60 * 1000;
  const MAX_MS = 10 * 60 * 60 * 1000;

  const state = {
    ok: false, view: 'overview', menu: null, pin: '', adminPin: '', err: '',
    step: 'email', email: '', code: '', auth: null, busy: false,
    range: 'today', orders: [], qrList: [], busy: false, draft: null, hueCol: false,
    money: { expenses: [], revenue: [] }, partners: [], stock: { inventory: [], equipment: [] }
  };

  /* ---------- جلسة ---------- */
  function readSession() {
    try {
      const s = JSON.parse(sessionStorage.getItem(SESSION) || 'null');
      if (!s) return null;
      if (Date.now() - s.at > IDLE_MS || Date.now() - s.born > MAX_MS) return null;
      return s;
    } catch (e) { return null; }
  }
  function touch() {
    const s = readSession(); if (!s) return;
    s.at = Date.now();
    try { sessionStorage.setItem(SESSION, JSON.stringify(s)); } catch (e) {}
  }
  function login(pin) {
    try {
      sessionStorage.setItem(SESSION, JSON.stringify({
        at: Date.now(), born: Date.now(), pin: pin || '',
        email: state.email || '', auth: BELAHMA.store.authState()
      }));
    } catch (e) {}
  }
  function logout() {
    try { sessionStorage.removeItem(SESSION); } catch (e) {}
    BELAHMA.store.setAdminPin(''); BELAHMA.store.clearAuth();
    state.adminPin = ''; state.auth = null; state.email = ''; state.step = 'email';
    state.ok = false; state.pin = ''; render();
  }

  function toast(msg) {
    const el = $('#toast'); if (!el) return;
    el.textContent = msg; el.classList.add('on');
    clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove('on'), 2200);
  }

  /* ---------- helpers مشتركة ---------- */
  function openModal(html) {
    const m = $('#modal');
    m.innerHTML = `<div class="modal-bg" data-close="1"></div><div class="modal-body">${html}</div>`;
    m.classList.add('on');
    document.body.classList.add('lock');
  }
  function closeModal() {
    const m = $('#modal');
    m.classList.remove('on'); m.innerHTML = '';
    document.body.classList.remove('lock');
  }

  const rangeStart = () => {
    const d = new Date(); d.setHours(0, 0, 0, 0);
    if (state.range === 'week') d.setDate(d.getDate() - 6);
    if (state.range === 'month') d.setDate(d.getDate() - 29);
    return d;
  };

  async function loadOrders() {
    state.orders = await BELAHMA.store.ordersSince(rangeStart().toISOString());
  }

  /* ---------- نظرة عامة ---------- */
  function kpis() {
    const live = state.orders.filter(o => o.status !== 'cancelled');
    const revenue = live.reduce((s, o) => s + Number(o.total || 0), 0);
    const count = live.length;
    const pending = state.orders.filter(o => ['new', 'accepted', 'preparing', 'ready'].indexOf(o.status) >= 0).length;
    const avg = count ? revenue / count : 0;
    return { revenue, count, pending, avg };
  }

  function topItems() {
    const map = {};
    state.orders.filter(o => o.status !== 'cancelled').forEach(o => {
      (o.items || []).forEach(l => {
        const k = l.name_ar || l.name_en || '—';
        map[k] = map[k] || { name: k, qty: 0, total: 0 };
        map[k].qty += Number(l.qty || 0);
        map[k].total += Number(l.qty || 0) * Number(l.price || 0);
      });
    });
    return Object.values(map).sort((a, b) => b.qty - a.qty).slice(0, 6);
  }

  const ST_AR = { new: 'جديد', accepted: 'مستلم', preparing: 'قيد التحضير', ready: 'جاهز', completed: 'تم التسليم', cancelled: 'ملغي' };

  function hourlySeries() {
    const out = [];
    for (let h = 0; h < 24; h += 3) {
      const total = state.orders.filter(o => {
        const d = new Date(o.createdAt);
        return o.status !== 'cancelled' && d.getHours() >= h && d.getHours() < h + 3;
      }).reduce((s, o) => s + Number(o.total || 0), 0);
      out.push({ label: h + 'h', total });
    }
    return out;
  }

  function dailySeries() {
    if (state.range === 'today') return hourlySeries();
    const days = state.range === 'month' ? 14 : 7;
    const out = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i);
      const next = new Date(d.getTime() + 86400000);
      const total = state.orders.filter(o => {
        const t = o.createdAt;
        return o.status !== 'cancelled' && t >= d.getTime() && t < next.getTime();
      }).reduce((s, o) => s + Number(o.total || 0), 0);
      out.push({ label: d.getDate() + '/' + (d.getMonth() + 1), total });
    }
    return out;
  }

  function viewOverview() {
    const k = kpis(), top = topItems(), series = dailySeries();
    const max = Math.max.apply(null, series.map(s => s.total).concat([1]));
    return `<div class="pad">
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px">
        <div class="seg">
          ${[['today', 'النهاردة'], ['week', '٧ أيام'], ['month', '٣٠ يوم']].map(([v, l]) =>
            `<button class="${state.range === v ? 'on' : ''}" data-range="${v}">${l}</button>`).join('')}
        </div>
        <button class="btn sm line" data-act="reload">تحديث</button>
      </div>

      <div class="kpis">
        <div class="kpi fire"><b>${money(k.revenue)}</b><span>إيراد الفترة (${esc(cur())})</span></div>
        <div class="kpi"><b>${k.count}</b><span>طلبات</span></div>
        <div class="kpi gold"><b>${k.pending}</b><span>طلبات مفتوحة</span></div>
        <div class="kpi good"><b>${money(k.avg)}</b><span>متوسط الطلب</span></div>
      </div>

      <div class="card" style="margin-top:14px">
        <h3>📈 الإيراد ${state.range === 'today' ? 'بالساعة' : 'باليوم'}</h3>
        <div style="display:flex;align-items:flex-end;gap:6px;height:120px">
          ${series.map(s => `<div style="flex:1;height:100%;display:flex;flex-direction:column;justify-content:flex-end;gap:6px;align-items:center;min-width:0">
            <div style="width:100%;border-radius:8px 8px 3px 3px;background:linear-gradient(180deg,var(--c1),var(--c2));
              height:${Math.max(3, Math.round(s.total / max * 88))}%;opacity:${s.total ? 1 : .22}"></div>
            <span style="font-size:9px;color:var(--dim);white-space:nowrap">${esc(s.label)}</span></div>`).join('')}
        </div>
      </div>

      <div class="card" style="margin-top:14px">
        <h3>🔥 الأكثر مبيعًا</h3>
        ${top.length ? `<div class="list">${top.map((t, i) => `<div class="li">
          <span class="icon" style="background:linear-gradient(135deg,var(--c1),var(--c2));color:#120a06">${i + 1}</span>
          <div><div class="nm">${esc(t.name)}</div><div class="sub">${t.qty} طلب</div></div>
          <div class="sp"><b>${money(t.total)}</b></div></div>`).join('')}</div>`
        : `<div class="empty" style="padding:20px">مفيش مبيعات في الفترة دي</div>`}
      </div>

      <div class="card" style="margin-top:14px">
        <h3>🕒 آخر الطلبات</h3>
        ${state.orders.slice(0, 6).map(o => `<div class="li">
          <div><div class="nm">${esc(o.code)} · ${o.table ? 'ترابيزة ' + esc(o.table) : 'تيك أواي'}</div>
            <div class="sub">${new Date(o.createdAt).toLocaleString('ar-EG', { hour: '2-digit', minute: '2-digit' })}</div></div>
          <div class="sp"><span class="sub">${esc(ST_AR[o.status] || o.status)}</span><b>${money(o.total)}</b></div></div>`).join('') || '<div class="empty">مفيش طلبات لسه</div>'}
      </div>
    </div>`;
  }

  const cur = () => (state.menu && state.menu.settings && state.menu.settings.currency) || 'ج.م';

  /* ---------- الهوية ---------- */
  function viewIdentity() {
    const s = state.menu.settings;
    const f = (k, label, ph) => `<div class="field"><label>${label}</label><input data-sf="${k}" value="${esc(s[k] || '')}" placeholder="${esc(ph || '')}"></div>`;
    return `<div class="pad">
      <div class="card">
        <h3>🏷️ الاسم والشعار</h3>
        <div class="two">
          ${f('name_ar', 'الاسم بالعربي')}
          ${f('name_en', 'الاسم بالإنجليزي')}
          ${f('tagline_ar', 'السطر تحت الاسم (عربي)')}
          ${f('tagline_en', 'السطر تحت الاسم (إنجليزي)')}
        </div>
        <div class="field"><label>الوصف (عربي)</label><textarea data-sf="desc_ar">${esc(s.desc_ar || '')}</textarea></div>
        <div class="field"><label>الوصف (إنجليزي)</label><textarea data-sf="desc_en">${esc(s.desc_en || '')}</textarea></div>
        <div class="up" style="margin-top:8px">
          <div class="prev">${s.logo_url ? `<img src="${esc(s.logo_url)}">` : '🖼️'}</div>
          <div style="flex:1">
            <div class="sub" style="font-size:11.5px;color:var(--muted)">اللوجو (PNG/JPG، يفضل مربع)</div>
            <label class="btn sm line" style="margin-top:6px;cursor:pointer">ارفع صورة
              <input type="file" accept="image/*" data-upload="logo_url"></label>
          </div>
        </div>
        <div class="up" style="margin-top:12px">
          <div class="prev">${s.favicon_url ? `<img src="${esc(s.favicon_url)}">` : '⭐'}</div>
          <div style="flex:1">
            <div class="sub" style="font-size:11.5px;color:var(--muted)">Favicon (32×32)</div>
            <label class="btn sm line" style="margin-top:6px;cursor:pointer">ارفع صورة
              <input type="file" accept="image/*" data-upload="favicon_url"></label>
          </div>
        </div>
      </div>

      <div class="card" style="margin-top:14px">
        <h3>📍 المكان والتواصل</h3>
        <div class="two">
          ${f('location_ar', 'العنوان (عربي)')}
          ${f('location_en', 'العنوان (إنجليزي)')}
          ${f('phone', 'التليفون')}
          ${f('whatsapp', 'واتساب')}
          ${f('maps_url', 'لينك جوجل ماب')}
          ${f('menu_url', 'لينك المنيو (للQR)')}
        </div>
      </div>

      <div class="card" style="margin-top:14px">
        <h3>⏰ المواعيد والفلوس</h3>
        <div class="three">
          <div class="field"><label>يفتح</label><input data-sf="hours_open" value="${esc((s.hours && s.hours.open) || '12:00')}" placeholder="12:00"></div>
          <div class="field"><label>يقفل</label><input data-sf="hours_close" value="${esc((s.hours && s.hours.close) || '02:00')}" placeholder="02:00"></div>
          ${f('currency', 'العملة')}
          ${f('delivery_fee', 'التوصيل')}
          <div class="field"><label>إنستجرام</label><input data-sf="instagram" value="${esc((s.social && s.social.instagram) || '')}" placeholder="@belahma"></div>
          <div class="field"><label>فيسبوك</label><input data-sf="facebook" value="${esc((s.social && s.social.facebook) || '')}" placeholder="belahma"></div>
        </div>
        <div class="muted-note">المواعيد 24 ساعة بصيغة 12:00 و 02:00. لو المطعم بيقفل بعد نص الليل، حط 02:00 عادي.</div>
      </div>

      <div class="card" style="margin-top:14px">
        <h3>🔒 الأمان</h3>
        <div class="two">
          <div class="field"><label>باسورد الإدارة الجديد (٤ أرقام)</label><input id="newadminpin" inputmode="numeric" maxlength="4" placeholder="••••"></div>
          <div class="field"><label>باسورد العاملين الجديد</label><input id="newstaffpin" inputmode="numeric" maxlength="4" placeholder="••••"></div>
        </div>
        <button class="btn sm line" data-act="savepins">حفظ الباسوردات</button>
        <div class="muted-note">الباسورد بيتحفظ مشفّر في القاعدة (bcrypt) عن طريق دالة <code>set_pin</code>، مش نص.</div>
      </div>

      <div style="display:flex;gap:10px;margin-top:16px">
        <button class="btn" data-act="saveidentity" style="flex:1">حفظ كل التغييرات</button>
        <a class="btn line" href="index.html" target="_blank" style="flex:0 0 auto">شوف المنيو</a>
      </div>
    </div>`;
  }

  async function saveIdentity() {
    const val = k => { const el = document.querySelector(`[data-sf="${k}"]`); return el ? el.value.trim() : undefined; };
    const s = state.menu.settings;
    const patch = {
      name_ar: val('name_ar'), name_en: val('name_en'),
      tagline_ar: val('tagline_ar'), tagline_en: val('tagline_en'),
      description_ar: val('desc_ar'), description_en: val('desc_en'),
      location_ar: val('location_ar'), location_en: val('location_en'),
      phone: val('phone'), whatsapp: val('whatsapp'),
      maps_url: val('maps_url'), menu_url: val('menu_url'),
      currency: val('currency') || 'ج.م',
      delivery_fee: Number(val('delivery_fee') || 0),
      hours: { open: val('hours_open') || '12:00', close: val('hours_close') || '02:00' },
      social: { instagram: val('instagram') || '', facebook: val('facebook') || '' },
      logo_url: state.draftLogo || s.logo_url || null,
      favicon_url: state.draftFavicon || s.favicon_url || null
    };
    state.busy = true;
    try {
      const fresh = await BELAHMA.store.saveSettings(patch);
      state.menu.settings = fresh;
      toast('اتحفظ — المنيو اتحدّث');
    } catch (e) { console.error(e); toast('الحفظ فشل: ' + e.message); }
    state.busy = false;
  }

  async function savePins() {
    const a = ($('#newadminpin') || {}).value || '';
    const s = ($('#newstaffpin') || {}).value || '';
    try {
      if (a) {
        if (!/^\d{4,}$/.test(a)) return toast('باسورد الإدارة ٤ أرقام على الأقل');
        await BELAHMA.store.setPin(state.adminPin, 'admin', a);
        state.adminPin = a; BELAHMA.store.setAdminPin(a);
        try { sessionStorage.setItem(SESSION, JSON.stringify({ at: Date.now(), born: Date.now(), pin: a })); } catch (e) {}
      }
      if (s) { if (!/^\d{4,}$/.test(s)) return toast('باسورد العاملين ٤ أرقام على الأقل'); await BELAHMA.store.setPin(state.adminPin, 'staff', s); }
      toast(a || s ? 'الباسوردات اتغيّرت' : 'مفيش تغيير');
      render();
    } catch (e) { toast('فشل: ' + e.message); }
  }

  /* ---------- تنقّل ---------- */
  const NAV = [
    { id: 'overview', label: 'نظرة عامة', ico: '📊' },
    { id: 'identity', label: 'هوية المطعم', ico: '🏷️' },
    { id: 'menu', label: 'المنيو', ico: '🍽️' },
    { id: 'qr', label: 'QR الترابيزات', ico: '🔳' },
    { id: 'finance', label: 'الفلوس', ico: '💰' },
    { id: 'partners', label: 'الشركاء', ico: '🤝' },
    { id: 'stock', label: 'المخزون والمعدات', ico: '📦' },
    { id: 'staff', label: 'الطباخين', ico: '🧑‍🍳' }
  ];

  function renderShell() {
    const s = state.menu.settings;
    const title = (NAV.find(n => n.id === state.view) || {}).label || '';
    return `<div class="shell">
      <aside class="side" id="side">
        <div class="side-brand">
          <div class="logo">${s.logo_url ? `<img src="${esc(s.logo_url)}" style="width:100%;height:100%;object-fit:cover;border-radius:13px">` : '🔥'}</div>
          <div><b>${esc(s.name_ar)}</b><span>لوحة الإدارة</span></div>
        </div>
        <nav class="nav">
          ${NAV.map(n => `<button class="${state.view === n.id ? 'on' : ''} ${n.soon ? 'soon' : ''}" ${n.soon ? 'disabled' : `data-view="${n.id}"`}>
            <span class="ico">${n.ico}</span>${n.label}${n.soon ? ' <span style="font-size:9px;opacity:.8">قريب</span>' : ''}</button>`).join('')}
        </nav>
        <div class="side-foot">
          <a class="btn sm line" href="staff.html" target="_blank">شاشة المطبخ</a>
          <a class="btn sm line" href="index.html" target="_blank">المنيو</a>
          <button class="btn sm danger" data-act="logout">خروج</button>
        </div>
      </aside>
      <main class="main">
        <div class="atop">
          <button class="icon-btn burger" data-act="burger">☰</button>
          <h1>${title}</h1>
          <span class="live ${BELAHMA.store.offline ? 'off' : ''}"><i></i> ${BELAHMA.store.offline ? 'أوفلاين' : 'مباشر'}</span>
        </div>
        <div id="view"></div>
      </main>
    </div>`;
  }

  async function renderView() {
    const host = $('#view'); if (!host) return;
    if (state.view === 'overview') host.innerHTML = viewOverview();
    else if (state.view === 'identity') host.innerHTML = viewIdentity();
    else if (state.view === 'menu' && BELAHMA.adminMenu) {
      host.innerHTML = BELAHMA.adminMenu.render(state.menu, state);
      BELAHMA.adminMenu.after(host, state);
    } else if (state.view === 'qr' && BELAHMA.adminQr) {
      if (!state.qrList) state.qrList = await BELAHMA.store.listQr();
      host.innerHTML = BELAHMA.adminQr.render(state);
      BELAHMA.adminQr.after(host, state);
    } else if (state.view === 'finance' && BELAHMA.adminMoney) {
      host.innerHTML = BELAHMA.adminMoney.render(state);
    } else if (state.view === 'partners' && BELAHMA.adminPartners) {
      host.innerHTML = BELAHMA.adminPartners.render(state);
    } else if (state.view === 'stock' && BELAHMA.adminStock) {
      host.innerHTML = BELAHMA.adminStock.render(state);
    } else if (state.view === 'staff' && BELAHMA.adminStaff) {
      host.innerHTML = BELAHMA.adminStaff.render(state);
      BELAHMA.adminStaff.after(host, state);
    }
  }

  function render() {
    const app = $('#app');
    if (!state.ok) { app.innerHTML = gate(); return; }
    app.innerHTML = renderShell() + `<div class="modal" id="modal"></div><div id="toast" class="toast"></div>`;
    renderView();
  }

  function gate() {
    const step = state.step || 'email';
    const dots = [0, 1, 2, 3].map(i => `<i class="${i < state.pin.length ? 'on' : ''}"></i>`).join('');
    const head = (t, sub) => `<div class="logo">🔥</div>
      <h1 style="font-size:21px;font-weight:900">${t}</h1>
      <p style="font-size:13px;color:var(--muted);margin-top:6px">${sub}</p>`;

    if (step === 'email') {
      return `<div class="gate"><div class="gate-card">
        ${head('لوحة الإدارة', 'اكتب إيميلك وهنبعتلك لينك دخول على الإيميل')}
        <div class="gate-form">
          <input id="adm_email" type="email" inputmode="email" autocomplete="email" placeholder="الإيميل"
            value="${esc(state.email || '')}" ${state.busy ? 'disabled' : ''}>
        </div>
        <div class="pin-err">${esc(state.err)}</div>
        <button class="btn gate-btn" data-act="sendotp" ${state.busy ? 'disabled' : ''}>${state.busy ? 'بيبعت…' : 'ابعت لينك الدخول'}</button>
        <div class="gate-hint">الكود بيوصل على إيميل صاحب المطعم بس.</div>
      </div></div>`;
    }

    if (step === 'sent') {
      return `<div class="gate"><div class="gate-card">
        ${head('افتح الإيميل', 'بعتنا لينك دخول على ' + esc(state.email || ''))}
        <div class="gate-hint" style="text-align:center;font-size:12.5px;line-height:1.9">
          افتح الرسالة اللي جاتلك من بلحمة ودوس على اللينك،<br>وهترجع تاني على الصفحة دي لوحدها.
        </div>
        <div class="pin-err">${esc(state.err)}</div>
        <button class="btn gate-btn line" data-act="resend" ${state.busy ? 'disabled' : ''}>${state.busy ? 'بيبعت…' : 'ابعت اللينك تاني'}</button>
        <div class="gate-hint"><button class="linkbtn" data-act="backemail">غيّر الإيميل</button></div>
      </div></div>`;
    }

    return `<div class="gate"><div class="gate-card">
      ${head('لوحة الإدارة', 'باسورد الإدارة')}
      <div class="pin-dots">${dots}</div>
      <div class="pin-err">${esc(state.err)}</div>
      <div class="keypad">
        ${[1,2,3,4,5,6,7,8,9].map(n => `<button data-key="${n}">${n}</button>`).join('')}
        <button data-key="clear">مسح</button><button data-key="0">0</button><button data-key="del">⌫</button>
      </div>
      <div class="gate-hint" style="text-align:center">${esc(state.email || '')} · <button class="linkbtn" data-act="logout">تغيير الحساب</button></div>
    </div></div>`;
  }

  function pickSessionFromUrl() {
    try {
      const hash = location.hash || '';
      const qs = location.search || '';
      if (hash.indexOf('access_token=') >= 0) {
        const p = new URLSearchParams(hash.replace(/^#/, ''));
        const access = p.get('access_token');
        if (access) {
          BELAHMA.store.setAuth({ access_token: access, refresh_token: p.get('refresh_token') || '', expires_in: Number(p.get('expires_in') || 3600) });
          state.auth = { email: '' };
          state.step = 'pin';
          state.err = '';
          history.replaceState(null, '', location.pathname);
          return true;
        }
      }
      if (qs.indexOf('error_description=') >= 0 || qs.indexOf('error=') >= 0) {
        const p = new URLSearchParams(qs);
        state.err = 'اللينك انتهت صلاحيته — اطلب واحد جديد';
        state.step = 'email';
        history.replaceState(null, '', location.pathname);
      }
    } catch (e) {}
    return false;
  }

  async function sendOtp() {
    if (state.busy) return;
    const em = (((document.getElementById('adm_email') || {}).value) || state.email || '').trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { state.err = 'اكتب إيميل صح'; render(); return; }
    state.busy = true; state.err = ''; render();
    try {
      const back = location.origin + location.pathname;
      await BELAHMA.store.sendOtp(em, back);
      state.busy = false; state.step = 'sent'; state.code = ''; state.err = ''; render();
    } catch (e) {
      state.busy = false;
      const wait = /after (\d+) seconds/i.exec(e.message || '');
      state.err = e.status === 429
        ? ('استنى شوية قبل ما تطلب كود تاني' + (wait ? ' (' + wait[1] + ' ثانية)' : ''))
        : 'مش قادر أبعت الكود — جرب تاني';
      render();
    }
  }

  async function verifyOtp() {
    if (state.busy) return;
    const code = (((document.getElementById('adm_code') || {}).value) || state.code || '').trim();
    if (!/^\d{6}$/.test(code)) { state.err = 'الكود ٦ أرقام'; render(); return; }
    state.busy = true; state.err = ''; render();
    try {
      const a = await BELAHMA.store.verifyOtp(state.email.trim().toLowerCase(), code);
      state.auth = a; state.busy = false; state.step = 'pin'; state.code = ''; render();
    } catch (e) {
      state.busy = false;
      state.err = (e.code === 'otp_expired' || e.status === 403) ? 'الكود غلط أو انتهت صلاحيته' : 'مش قادر أتحقق — جرب تاني';
      state.code = ''; render();
    }
  }

  async function submitPin() {
    state.err = '';
    try {
      const ok = await BELAHMA.store.checkPin('admin', state.pin);
      if (ok) {
        login(state.pin); state.adminPin = state.pin;
        BELAHMA.store.setAdminPin(state.pin);
        state.ok = true; state.pin = ''; await boot();
      }
      else { state.err = 'الباسورد غلط'; state.pin = ''; render(); }
    } catch (e) { state.err = 'مفيش اتصال بالسيرفر'; state.pin = ''; render(); }
  }

  /* ---------- أحداث ---------- */
  function bind() {
    const SUB_API = () => ({ render, renderView, toast, openModal, closeModal });
    const routeModules = e => {
      const api = SUB_API();
      return ['adminMenu', 'adminQr', 'adminMoney', 'adminPartners', 'adminStock', 'adminStaff']
        .some(k => BELAHMA[k] && BELAHMA[k].onClick && BELAHMA[k].onClick(e, state, api));
    };

    document.addEventListener('input', e => {
      if (!e.target) return;
      if (e.target.id === 'adm_email') state.email = e.target.value;
      if (e.target.id === 'adm_code') { state.code = e.target.value.replace(/\D/g, '').slice(0, 6); }
    });
    document.addEventListener('keydown', e => {
      if (!e.target) return;
      if (e.key === 'Enter' && e.target.id === 'adm_email') { e.preventDefault(); sendOtp(); }
      if (e.key === 'Enter' && e.target.id === 'adm_code') { e.preventDefault(); verifyOtp(); }
    });
    document.addEventListener('click', async e => {
      const el = e.target.closest('[data-key],[data-view],[data-act],[data-range],[data-close]');
      touch();
      if (!el) {
        // أزرار المنيو والـ QR والفلوس (تعديل/حذف/سحب/حفظ) مالهاش data-act — لازم توصل للموديولات
        if (routeModules(e)) return;
        return;
      }
      const d = el.dataset;
      if (d.key !== undefined) {
        if (d.key === 'clear') state.pin = '';
        else if (d.key === 'del') state.pin = state.pin.slice(0, -1);
        else if (state.pin.length < 4) state.pin += d.key;
        if (state.pin.length === 4) { render(); setTimeout(submitPin, 100); return; }
        render(); return;
      }
      if (d.close !== undefined) { closeModal(); return; }
      if (d.view) {
        state.view = d.view;
        $('#side').classList.remove('open');
        render();
        await loadForView();
        renderView();
        return;
      }
      if (d.range) { state.range = d.range; await loadForView(); renderView(); return; }
      if (d.act === 'sendotp') { await sendOtp(); return; }
      if (d.act === 'verifyotp') { await verifyOtp(); return; }
      if (d.act === 'resend') { await sendOtp(); return; }
      if (d.act === 'backemail') { state.step = 'email'; state.err = ''; state.code = ''; render(); return; }
      if (d.act === 'logout') { logout(); return; }
      if (d.act === 'burger') { $('#side').classList.toggle('open'); return; }
      if (d.act === 'reload') { await loadForView(); renderView(); toast('اتحدّث'); return; }
      if (d.act === 'saveidentity') { await saveIdentity(); renderView(); return; }
      if (d.act === 'savepins') { await savePins(); return; }
      if (routeModules(e)) return;
    });

    document.addEventListener('change', async e => {
      const f = e.target.closest('[data-upload]');
      if (!f || !f.files || !f.files[0]) return;
      const key = f.dataset.upload;
      try {
        toast('بنرفع…');
        const url = await BELAHMA.store.upload(f.files[0], key === 'logo_url' ? 'logo' : 'favicon');
        if (key === 'logo_url') state.draftLogo = url; else state.draftFavicon = url;
        state.menu.settings[key] = url;
        await BELAHMA.store.saveSettings({ [key === 'logo_url' ? 'logo_url' : 'favicon_url']: url });
        toast('اترفعت');
        renderView();
      } catch (err) { console.error(err); toast('الرفع فشل'); }
    });

    ['click', 'keydown', 'touchstart'].forEach(ev => window.addEventListener(ev, touch, { passive: true }));
  }

  async function boot() {
    state.menu = await BELAHMA.store.getMenu();
    state.hueCol = await BELAHMA.store.hasHue();
    await loadOrders();
    render();
  }

  async function init() {
    BELAHMA.i18n.apply();
    bind();
    pickSessionFromUrl();
    const sess = readSession();
    // الجلسة ما تفتحش اللوحة غير لو فيها جلسة إيميل سارية
    const authOk = !!(sess && sess.auth && sess.auth.access && sess.auth.exp > Date.now());
    state.ok = !!sess && authOk;
    if (sess && !authOk) { try { sessionStorage.removeItem(SESSION); } catch (e) {} }
    state.adminPin = (sess && sess.pin) || '';
    BELAHMA.store.setAdminPin(state.adminPin);
    if (sess && sess.auth && sess.auth.access && sess.auth.exp > Date.now()) {
      BELAHMA.store.setAuth({ access_token: sess.auth.access, refresh_token: sess.auth.refresh, expires_in: Math.max(60, (sess.auth.exp - Date.now()) / 1000) });
      state.email = sess.email || '';
      state.auth = { email: state.email };
      state.step = 'pin';
    }
    render();
    if (state.ok) await boot();
    BELAHMA.store.subscribe(() => { if (state.ok && state.view === 'overview') { loadOrders().then(renderView); } });
  }

  async function loadForView() {
    const v = state.view;
    try {
      if (v === 'overview' || v === 'finance' || v === 'partners') await loadOrders();
      if ((v === 'finance' || v === 'partners') && BELAHMA.adminMoney) await BELAHMA.adminMoney.load(state);
      if (v === 'partners' && BELAHMA.adminPartners) await BELAHMA.adminPartners.load(state);
      if (v === 'stock' && BELAHMA.adminStock) await BELAHMA.adminStock.load(state);
      if (v === 'staff' && BELAHMA.adminStaff) await BELAHMA.adminStaff.load(state);
    } catch (err) { console.error(err); toast('مشكلة في تحميل البيانات'); }
  }

  BELAHMA.admin = { state, render, renderView, toast, openModal, closeModal, loadOrders, rangeStart, loadForView };
  document.addEventListener('DOMContentLoaded', init);
})();
