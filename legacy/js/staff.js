/* =====================================================================
   staff.js — شاشة المطبخ: تسجيل دخول بالـPIN من السيرفر، طلبات لايف،
   تغيير الحالة، وطلبات المستلزمات.
   ===================================================================== */
window.BELAHMA = window.BELAHMA || {};
var BELAHMA = window.BELAHMA;

(function () {
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => Number(n || 0).toLocaleString('en-US');
  const cur = () => (state.settings && state.settings.currency) || 'ج.م';

  const SESSION = 'belahma.staff.session';
  const IDLE_MS = 3 * 60 * 60 * 1000;      // خروج بعد ٣ ساعات سكون
  const MAX_MS = 10 * 60 * 60 * 1000;      // أقصى عمر للجلسة

  const STATUS = {
    new:       { label: 'جديد',        next: 'accepted',  btn: 'استلم الطلب',   color: '#ffb020' },
    accepted:  { label: 'مستلم',       next: 'preparing', btn: 'ابدأ التحضير',  color: '#60a5fa' },
    preparing: { label: 'قيد التحضير', next: 'ready',     btn: 'الطلب جاهز',    color: '#a78bfa' },
    ready:     { label: 'جاهز',        next: 'completed', btn: 'تم التسليم',    color: '#34d399' },
    completed: { label: 'تم التسليم',  next: null,        btn: '',              color: '#64748b' },
    cancelled: { label: 'ملغي',        next: null,        btn: '',              color: '#f87171' }
  };
  const TABS = ['new', 'accepted', 'preparing', 'ready', 'completed', 'cancelled'];
  const REQ_ITEMS = [
    { id: 'meat', name: 'لحمة', emoji: '🥩' },
    { id: 'bread', name: 'عيش', emoji: '🫓' },
    { id: 'vegetables', name: 'خضار', emoji: '🥬' },
    { id: 'charcoal', name: 'فحم', emoji: '🔥' },
    { id: 'packaging', name: 'تغليف', emoji: '📦' },
    { id: 'sauces', name: 'صوصات', emoji: '🥣' }
  ];
  const REQ_STATUS = { pending: 'قيد المراجعة', approved: 'تمت الموافقة', rejected: 'مرفوض', completed: 'تم التوريد' };

  const state = {
    ok: false, orders: [], tab: 'new', view: 'orders', settings: null,
    requests: [], reqSel: {}, reqQty: '', reqNote: '', reqCustom: '',
    sound: localStorage.getItem('belahma.staff.sound') !== 'off',
    sig: '', count: 0, err: '', loading: true,
    user: '', pass: '', staffName: '', shiftId: '', shiftStart: 0, staffRole: '', busy: false
  };

  /* ---------- جلسة ---------- */
  function readSession() {
    try {
      const s = JSON.parse(sessionStorage.getItem(SESSION) || 'null');
      if (!s) return null;
      if (Date.now() - s.at > IDLE_MS) return null;
      if (Date.now() - s.born > MAX_MS) return null;
      return s;
    } catch (e) { return null; }
  }
  function touchSession() {
    const s = readSession(); if (!s) return;
    s.at = Date.now();
    try { sessionStorage.setItem(SESSION, JSON.stringify(s)); } catch (e) {}
  }
  function startSession(login) {
    const s = { at: Date.now(), born: Date.now(), staff_id: login.staff_id, name: login.name,
      role: login.role || 'cook', shift_id: login.shift_id, token: login.token,
      shift_start: new Date(login.started_at).getTime() };
    try { sessionStorage.setItem(SESSION, JSON.stringify(s)); } catch (e) {}
    BELAHMA.store.setStaffToken(login.token);
  }
  function endSession(silent) {
    const s = readSession();
    if (s && s.token && !silent) {
      try { BELAHMA.store.staffLogout(s.token); } catch (e) {}
    }
    BELAHMA.store.setStaffToken('');
    try { sessionStorage.removeItem(SESSION); } catch (e) {}
    state.ok = false; state.staffName = ''; state.shiftId = ''; state.pass = '';
    render();
  }

  /* ---------- صوت ---------- */
  let audioCtx = null;
  function unlockAudio() { try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); audioCtx.resume(); } catch (e) {} }
  function beep() {
    if (!state.sound) return;
    try {
      unlockAudio();
      const t0 = audioCtx.currentTime;
      [880, 1180].forEach((f, i) => {
        const o = audioCtx.createOscillator(), g = audioCtx.createGain();
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(.0001, t0 + i * .16);
        g.gain.exponentialRampToValueAtTime(.14, t0 + i * .16 + .02);
        g.gain.exponentialRampToValueAtTime(.0001, t0 + i * .16 + .28);
        o.connect(g); g.connect(audioCtx.destination);
        o.start(t0 + i * .16); o.stop(t0 + i * .16 + .3);
      });
      if (navigator.vibrate) navigator.vibrate(60);
    } catch (e) {}
  }

  /* ---------- أدوات ---------- */
  const ago = ms => {
    const s = Math.floor((Date.now() - ms) / 1000);
    if (s < 60) return 'دلوقتي';
    const m = Math.floor(s / 60);
    if (m < 60) return 'من ' + m + ' د';
    const h = Math.floor(m / 60);
    return 'من ' + h + ' س';
  };

  /* ---------- تسجيل الدخول ---------- */
  function renderGate() {
    return `<div class="gate"><div class="gate-card">
      <div class="logo">🔥</div>
      <h1>شاشة المطبخ</h1>
      <p>ادخل باسم المستخدم والباسورد</p>
      <div class="gate-form">
        <input id="login_user" autocomplete="username" placeholder="اسم المستخدم" value="${esc(state.user)}" ${state.busy ? 'disabled' : ''}>
        <input id="login_pass" type="password" autocomplete="current-password" placeholder="الباسورد" value="${esc(state.pass)}" ${state.busy ? 'disabled' : ''}>
      </div>
      <div class="pin-err">${esc(state.err)}</div>
      <button class="btn gate-btn" data-act="login" ${state.busy ? 'disabled' : ''}>${state.busy ? 'بيدخل…' : 'دخول'}</button>
      <div class="gate-hint">مش عندك حساب؟ كلم مدير المطعم يضيفك من لوحة الإدارة.</div>
      <div style="margin-top:14px"><a class="btn glass" href="index.html" style="width:100%">المنيو</a></div>
    </div></div>`;
  }

  async function submitLogin() {
    if (state.busy) return;
    const u = (state.user || '').trim(), pw = state.pass || '';
    if (!u || !pw) { state.err = 'اكتب الاسم والباسورد'; render(); return; }
    state.err = ''; state.busy = true; render();
    try {
      const r = await BELAHMA.store.staffLogin(u, pw);
      state.busy = false;
      if (r && r.ok) {
        startSession(r);
        state.ok = true; state.staffName = r.name; state.staffRole = r.role || 'cook';
        state.shiftId = r.shift_id; state.shiftStart = new Date(r.started_at).getTime();
        state.pass = ''; unlockAudio(); render(); refresh(true);
      } else {
        state.err = (r && r.error) || 'الاسم أو الباسورد غلط';
        state.pass = ''; render();
      }
    } catch (e) {
      state.busy = false;
      const missing = e && (e.status === 404 || /PGRST202|Could not find the function/i.test(e.message || ''));
      state.err = missing ? 'حسابات الطباخين لسه مش متظبطة على القاعدة — كلم مدير المطعم' : 'مفيش اتصال بالسيرفر';
      state.pass = ''; render();
    }
  }

  const two = n => String(n).padStart(2, '0');
  const shiftClock = () => { const d = new Date(state.shiftStart || Date.now()); return two(d.getHours()) + ':' + two(d.getMinutes()); };

  /* ---------- الهيدر ---------- */
  function renderTop() {
    const s = state.settings || {};
    const counts = countBy();
    return `<div class="s-top-in">
      <div class="s-brand">
        <div class="logo">${s.logo_url ? `<img src="${esc(s.logo_url)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:14px">` : '🔥'}</div>
        <div><div class="s-title">${esc(s.name_ar || 'بلحمة')} · المطبخ</div>
          <div class="s-sub">${counts.new} طلب جديد · ${counts.preparing + counts.accepted} في التحضير</div>
          ${state.staffName ? `<div class="shift-chip">🧑‍🍳 ${esc(state.staffName)} · من ${shiftClock()}</div>` : ''}</div>
      </div>
      <div class="s-actions">
        <span class="live ${BELAHMA.store.offline ? 'off' : ''}"><i></i> ${BELAHMA.store.offline ? 'أوفلاين' : 'مباشر'}</span>
        <button class="icon-btn" data-act="sound" title="الصوت">${state.sound ? '🔔' : '🔕'}</button>
        <a class="txtbtn" href="index.html">المنيو</a>
        <button class="txtbtn" data-act="logout">خروج</button>
      </div>
    </div>`;
  }

  function countBy() {
    const c = { new: 0, accepted: 0, preparing: 0, ready: 0, completed: 0, cancelled: 0 };
    state.orders.forEach(o => { if (c[o.status] != null) c[o.status]++; });
    return c;
  }

  /* ---------- الطلبات ---------- */
  function orderCard(o) {
    const st = STATUS[o.status] || STATUS.new;
    const lines = (o.items || []).map(l => `<li>
        <b>${l.qty}×</b> <span style="margin:0;color:var(--ink)">${esc(l.name_ar)}${l.size ? ` <span class="osz">(${esc(l.size)})</span>` : ''}</span>
        <span>${money(l.qty * l.price)}</span></li>`).join('');
    return `<article class="order ${esc(o.status)}" style="--sc:${st.color}">
      <div class="ohead"><span class="ocode">${esc(o.code)}</span>
        <span class="ostatus">${st.label}</span>
        <span class="otime">${ago(o.createdAt)}</span></div>
      <div class="otable">${o.table ? 'ترابيزة <b>' + esc(o.table) + '</b>' : '<b>تيك أواي</b>'}</div>
      ${(o.custName || o.custPhone) ? `<div class="ocust">
        <span class="ocn">👤 <b>${esc(o.custName || '—')}</b></span>
        ${o.custPhone ? `<a class="ocp" href="tel:${esc(o.custPhone)}">📞 ${esc(o.custPhone)}</a>` : ''}
      </div>` : ''}
      <ul class="oitems">${lines}</ul>
      ${o.note ? `<div class="onote">📝 ${esc(o.note)}</div>` : ''}
      <div class="ototal"><span>الإجمالي</span><span>${money(o.total)} ${esc(cur())}</span></div>
      <div class="oactions">
        ${st.next ? `<button class="btn" data-next="${esc(o.id)}">${st.btn}</button>` : ''}
        ${(o.status !== 'completed' && o.status !== 'cancelled') ? `<button class="btn cancel" data-cancel="${esc(o.id)}">إلغاء</button>` : ''}
      </div>
    </article>`;
  }

  function renderOrders() {
    const c = countBy();
    const tabs = `<div class="stabs">${TABS.map(t => `<button class="stab ${state.tab === t ? 'on' : ''}" data-tab="${t}">
        ${STATUS[t].label}<span class="n">${c[t]}</span></button>`).join('')}</div>`;
    const shown = state.orders.filter(o => o.status === state.tab);
    return tabs + `<div class="olist">${shown.length ? shown.map(orderCard).join('')
      : `<div class="empty"><span class="em">🍽️</span>مفيش طلبات في «${STATUS[state.tab].label}» دلوقتي</div>`}</div>`;
  }

  /* ---------- المستلزمات ---------- */
  function renderRequests() {
    const chips = REQ_ITEMS.map(i => `<button class="chip ${state.reqSel[i.id] ? 'on' : ''}" data-req="${i.id}">${i.emoji} ${i.name}</button>`).join('');
    const list = state.requests.length ? state.requests.map(r => `
      <div class="rrow">
        <div><div style="font-size:13px;font-weight:700">${(r.items || []).map(x => esc(x.name) + ' ×' + x.qty).join(' · ') || 'طلب'}</div>
          ${r.note ? `<div class="rtime">${esc(r.note)}</div>` : ''}
          <div class="rtime">${ago(r.createdAt)}${r.staff ? ' · ' + esc(r.staff) : ''}</div></div>
        <span class="rstat ${esc(r.status)}">${REQ_STATUS[r.status] || r.status}</span>
      </div>`).join('') : `<div class="empty"><span class="em">📦</span>مفيش طلبات مستلزمات</div>`;
    return `<div class="reqform">
        <h3>طلب مستلزمات</h3>
        <div class="chips">${chips}</div>
        <div class="reqline">
          <input id="reqqty" inputmode="numeric" placeholder="الكمية (كجم/عدد)" value="${esc(state.reqQty)}">
          <input id="reqcustom" placeholder="حاجة تانية؟" value="${esc(state.reqCustom)}">
        </div>
        <div class="reqline"><input id="reqnote" placeholder="ملاحظات للمطبخ" value="${esc(state.reqNote)}"></div>
        <button class="btn" data-act="sendreq" style="width:100%;margin-top:12px">ابعت الطلب</button>
      </div>
      <h3 style="font-size:15px;font-weight:900;margin:4px 0 10px">طلباتي</h3>
      <div class="rlist">${list}</div>`;
  }

  async function sendRequest() {
    const items = Object.keys(state.reqSel).filter(k => state.reqSel[k]).map(k => {
      const it = REQ_ITEMS.find(x => x.id === k);
      return { name: it ? it.name : k, qty: Number(state.reqQty) || 1, unit: '' };
    });
    if (state.reqCustom.trim()) items.push({ name: state.reqCustom.trim(), qty: Number(state.reqQty) || 1, unit: '' });
    if (!items.length) { toast('اختار حاجة الأول'); return; }
    try {
      await BELAHMA.store.createRequest({ staff: 'المطبخ', items: items, note: state.reqNote });
      state.reqSel = {}; state.reqQty = ''; state.reqCustom = ''; state.reqNote = '';
      toast('الطلب اتبعت');
      state.requests = await BELAHMA.store.listRequests();
      render();
    } catch (e) { toast('مش قادر يبعت — اتأكد من النت'); }
  }

  /* ---------- تحديث ---------- */
  async function refresh(force) {
    const all = await BELAHMA.store.listOrders(force);
    const sig = all.map(o => o.id + o.status).join('|');
    const isNew = state.sig && all.filter(o => o.status === 'new').length > state.orders.filter(o => o.status === 'new').length;
    state.orders = all;
    if (isNew) beep();
    if (sig !== state.sig || force) { state.sig = sig; render(); }
    else { paintTimes(); }
  }
  function paintTimes() { $$('[data-ago]').forEach(el => { el.textContent = ago(Number(el.dataset.ago)); }); }

  async function advance(id) {
    const o = state.orders.find(x => x.id === id); if (!o) return;
    const next = (STATUS[o.status] || {}).next; if (!next) return;
    try {
      await BELAHMA.store.updateOrder(id, { status: next });
      o.status = next;
      if (next === 'completed') toast('تم التسليم ✅');
      render();
      refresh(true);
    } catch (e) { toast('مش قادر يحدّث — جرّب تاني'); }
  }
  async function cancelOrder(id) {
    try {
      await BELAHMA.store.updateOrder(id, { status: 'cancelled' });
      const o = state.orders.find(x => x.id === id); if (o) o.status = 'cancelled';
      render(); refresh(true);
    } catch (e) { toast('مش قادر يحدّث — جرّب تاني'); }
  }

  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg; el.classList.add('on');
    clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove('on'), 2000);
  }

  /* ---------- رسم ---------- */
  function render() {
    const root = $('#app');
    if (!state.ok) { root.innerHTML = renderGate(); return; }
    root.innerHTML = `<div class="s-top" id="stop">${renderTop()}</div>
      <div class="stats">
        <div class="stat hot"><b>${countBy().new}</b><span>جديد</span></div>
        <div class="stat"><b>${countBy().accepted + countBy().preparing}</b><span>في التحضير</span></div>
        <div class="stat ok"><b>${countBy().ready}</b><span>جاهز</span></div>
        <div class="stat"><b>${money(state.orders.filter(o => o.status !== 'cancelled').reduce((s, o) => s + Number(o.total || 0), 0))}</b><span>إجمالي اليوم ${esc(cur())}</span></div>
      </div>
      <div class="stabs" style="position:static;mask-image:none">
        <button class="stab ${state.view === 'orders' ? 'on' : ''}" data-view="orders">🧾 الطلبات</button>
        <button class="stab ${state.view === 'requests' ? 'on' : ''}" data-view="requests">📦 المستلزمات</button>
      </div>
      ${state.view === 'orders' ? renderOrders() : renderRequests()}`;
  }

  /* ---------- أحداث ---------- */
  function bind() {
    document.addEventListener('click', async e => {
      const el = e.target.closest('[data-act],[data-tab],[data-view],[data-next],[data-cancel],[data-req]');
      if (!el) return;
      const d = el.dataset;
      touchSession();
      if (d.act === 'login') { submitLogin(); return; }
      if (d.act === 'logout') { endSession(); return; }
      if (d.act === 'sound') { state.sound = !state.sound; localStorage.setItem('belahma.staff.sound', state.sound ? 'on' : 'off'); if (state.sound) unlockAudio(); render(); return; }
      if (d.act === 'sendreq') { sendRequest(); return; }
      if (d.tab) { state.tab = d.tab; render(); return; }
      if (d.view) { state.view = d.view; render(); if (d.view === 'requests') BELAHMA.store.listRequests().then(r => { state.requests = r; render(); }); return; }
      if (d.next) { advance(d.next); return; }
      if (d.cancel) { cancelOrder(d.cancel); return; }
      if (d.req) { state.reqSel[d.req] = !state.reqSel[d.req]; render(); return; }
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Enter' && (e.target.id === 'login_user' || e.target.id === 'login_pass')) { e.preventDefault(); submitLogin(); }
    });
    document.addEventListener('input', e => {
      if (e.target.id === 'login_user') state.user = e.target.value;
      if (e.target.id === 'login_pass') state.pass = e.target.value;
      if (e.target.id === 'reqqty') state.reqQty = e.target.value;
      if (e.target.id === 'reqcustom') state.reqCustom = e.target.value;
      if (e.target.id === 'reqnote') state.reqNote = e.target.value;
    });
    ['click', 'keydown', 'touchstart'].forEach(ev => window.addEventListener(ev, touchSession, { passive: true }));
  }

  /* ---------- إقلاع ---------- */
  async function init() {
    BELAHMA.i18n.apply();
    bind();
    const sess = readSession();
    state.ok = !!sess;
    if (sess) {
      state.staffName = sess.name || ''; state.shiftId = sess.shift_id || '';
      state.shiftStart = sess.shift_start || Date.now(); state.staffRole = sess.role || 'cook';
      BELAHMA.store.setStaffToken(sess.token || '');
    }
    render();
    if (state.ok) {
      const menu = await BELAHMA.store.getMenu();
      state.settings = menu.settings;
      document.title = (state.settings.name_ar || 'بلحمة') + ' · المطبخ';
      await refresh(true);
      setInterval(() => { if (!document.hidden && state.ok) refresh(); }, 3000);
      setInterval(() => { if (!readSession() && state.ok) endSession(); }, 60000);
    }
    BELAHMA.store.subscribe(() => { if (state.ok) render(); });
    const loader = document.getElementById('loader');
    if (loader) setTimeout(() => loader.classList.add('gone'), 400);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
