/* =====================================================================
   store — الطبقة الوحيدة اللي تعرف البيانات فين.
   Supabase عبر REST عادي (fetch)، ومفيش أي مكتبة خارجية.
   لو الشبكة قطعت: آخر منيو محفوظ، وإلا المنيو المدمج (seed).
   ===================================================================== */
window.BELAHMA = window.BELAHMA || {};
var BELAHMA = window.BELAHMA;

BELAHMA.store = (function () {
  const cfg = BELAHMA.config;
  const base = String(cfg.supabaseUrl || '').replace(/\/+$/, '');
  const KEY = cfg.supabaseKey;
  const CACHE = 'belahma.menu.cache.v2';
  const listeners = new Set();
  const state = { offline: false, mode: (base && KEY && KEY !== 'PLACEHOLDER_KEY') ? 'supabase' : 'local', lastError: null };
  let pollTimer = null, lastSig = '', ordersCache = null, ordersAt = 0;

  const fire = () => listeners.forEach(fn => { try { fn(); } catch (e) { console.error(e); } });
  const clone = o => JSON.parse(JSON.stringify(o));

  function setOffline(v, err) {
    state.lastError = err ? String(err.message || err) : null;
    if (state.offline === v) return;
    state.offline = v;
    document.documentElement.setAttribute('data-net', v ? 'off' : 'on');
    fire();
  }

  async function req(path, opts) {
    opts = opts || {};
    const headers = { apikey: KEY, Authorization: 'Bearer ' + KEY };
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    if (opts.prefer) headers.Prefer = opts.prefer;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), opts.timeout || 12000);
    let res;
    try {
      res = await fetch(base + '/rest/v1/' + path, {
        method: opts.method || 'GET', headers: headers, cache: 'no-store',
        body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
        signal: ctrl.signal
      });
    } finally { clearTimeout(timer); }
    const txt = await res.text();
    let data = null;
    try { data = txt ? JSON.parse(txt) : null; } catch (e) { data = txt; }
    if (!res.ok) {
      const err = new Error((data && (data.message || data.hint)) || ('HTTP ' + res.status));
      err.status = res.status; err.detail = data;
      throw err;
    }
    return data;
  }

  /* ---------- تحويل صفوف القاعدة إلى شكل الواجهة ---------- */
  const toCategory = r => ({
    id: r.id, name_ar: r.name_ar, name_en: r.name_en, emoji: r.emoji || '🍽️',
    c1: r.color_primary || '#ff4d1a', c2: r.color_secondary || '#ffb020',
    glow: r.glow_color || r.color_primary || '#ff6a00', anim: r.animation || 'rise',
    image_url: r.image_url || null, position: r.position || 0, visible: r.visible !== false
  });
  const toItem = r => ({
    id: r.id, cat: r.category_id, name_ar: r.name_ar, name_en: r.name_en,
    desc_ar: r.description_ar || '', desc_en: r.description_en || '',
    price: Number(r.price || 0), old_price: r.old_price == null ? null : Number(r.old_price),
    badge: r.badge || '', emoji: r.emoji || '🍽️', image_url: r.image_url || null,
    available: r.available !== false, position: r.position || 0,
    prep_time: r.prep_time || null, calories: r.calories || null,
    sizes: [], extras: []
  });
  const toOrder = r => ({
    id: r.id, code: r.code, table: r.table_number || '', note: r.note || '',
    subtotal: Number(r.subtotal || 0), delivery: Number(r.delivery_fee || 0),
    total: Number(r.total || 0), currency: r.currency || cfg.currency,
    status: r.status || 'new', createdAt: new Date(r.created_at).getTime(),
    items: (r.order_items || []).map(l => ({
      name_ar: l.name_ar, name_en: l.name_en, qty: l.qty,
      price: Number(l.unit_price || 0), size: l.size_name_ar || null, extras: l.extras || []
    }))
  });

  function toSettings(r) {
    if (!r || !r.id) return clone(BELAHMA.seed.settings);
    return {
      name_ar: r.name_ar, name_en: r.name_en,
      tagline_ar: r.tagline_ar, tagline_en: r.tagline_en,
      desc_ar: r.description_ar || '', desc_en: r.description_en || '',
      emoji: BELAHMA.seed.settings.emoji,
      logo_url: r.logo_url || null, favicon_url: r.favicon_url || null,
      location_ar: r.location_ar || '', location_en: r.location_en || '',
      maps_url: r.maps_url || null, phone: r.phone || '', whatsapp: r.whatsapp || '',
      social: r.social || {}, hours: r.hours || BELAHMA.seed.settings.hours,
      weekly_hours: r.weekly_hours || {}, holidays: r.holidays || [], temp_closed: !!r.temp_closed,
      currency: r.currency || BELAHMA.seed.settings.currency,
      delivery_fee: Number(r.delivery_fee || 0),
      brand_color: r.brand_color || '#ff4d1a',
      menu_url: r.menu_url || null, website_url: r.website_url || null, domain: r.domain || null
    };
  }

  function seedMenu() {
    const s = BELAHMA.seed;
    return {
      settings: clone(s.settings),
      categories: clone(s.categories).filter(c => c.visible !== false),
      items: clone(s.items).map(it => Object.assign(it, {
        sizes: clone((s.sizes || {})[it.id] || []),
        extras: clone((s.extras || {})[it.id] || [])
      }))
    };
  }

  function readCache() {
    try { const raw = localStorage.getItem(CACHE); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }
  function writeCache(menu) {
    try { localStorage.setItem(CACHE, JSON.stringify(menu)); } catch (e) {}
  }

  const api = {
    get mode() { return state.mode; },
    get offline() { return state.offline; },
    get lastError() { return state.lastError; },
    seedMenu,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },

    async getMenu() {
      if (state.mode === 'local') return readCache() || seedMenu();
      try {
        const [setts, cats, items, sizes, extras] = await Promise.all([
          req('settings?id=eq.1&select=*'),
          req('categories?select=*&order=position.asc'),
          req('items?select=*&order=position.asc'),
          req('item_sizes?select=*&order=position.asc'),
          req('item_extras?select=*&order=position.asc')
        ]);
        const s0 = (setts && setts[0]) || {};
        const menu = {
          settings: toSettings(s0),
          categories: (cats || []).map(toCategory).filter(c => c.visible),
          items: (items || []).map(toItem)
        };
        const byId = {};
        menu.items.forEach(it => { byId[it.id] = it; });
        (sizes || []).forEach(r => { if (byId[r.item_id]) byId[r.item_id].sizes.push({ name_ar: r.name_ar, name_en: r.name_en, delta: Number(r.price_delta || 0) }); });
        (extras || []).forEach(r => { if (byId[r.item_id]) byId[r.item_id].extras.push({ name_ar: r.name_ar, name_en: r.name_en, price: Number(r.price || 0) }); });
        if (!menu.categories.length || !menu.items.length) throw new Error('empty menu in database');
        setOffline(false);
        writeCache(menu);
        return menu;
      } catch (e) {
        console.warn('[belahma] getMenu failed:', e.message);
        setOffline(true, e);
        return readCache() || seedMenu();
      }
    },

    async createOrder(order) {
      if (state.mode === 'local') throw new Error('no backend configured');
      const head = {
        table_number: order.table || null,
        note: order.note || '',
        subtotal: Number(order.subtotal || 0),
        delivery_fee: Number(order.delivery || 0),
        total: Number(order.total || 0),
        currency: order.currency || cfg.currency,
        lang: BELAHMA.i18n.lang,
        status: 'new'
      };
      const lines = (order.items || []).map(l => ({
        item_id: l.item_id || null, name_ar: l.name_ar, name_en: l.name_en,
        unit_price: Number(l.price || 0), qty: Number(l.qty || 1),
        size_name_ar: l.size_ar || null, size_name_en: l.size_en || null,
        extras: l.extras || [], note: l.note || ''
      }));
      // PostgREST مش بيدعم إدخال الأب والابناء في نفس الطلب، فبنعملهم خطوتين،
      // ولو السطور فشلت بنلغي الطلب بدل ما يفضل ناقص.
      const h = await req('orders?select=*', { method: 'POST', prefer: 'return=representation', body: head });
      const row = Array.isArray(h) ? h[0] : h;
      try {
        if (lines.length) {
          await req('order_items', {
            method: 'POST', prefer: 'return=minimal',
            body: lines.map(l => Object.assign({ order_id: row.id }, l))
          });
        }
      } catch (e) {
        try {
          await req('orders?id=eq.' + encodeURIComponent(row.id), {
            method: 'PATCH', prefer: 'return=minimal',
            body: { status: 'cancelled', note: (head.note ? head.note + ' · ' : '') + 'فشل إرسال السطور' }
          });
        } catch (e2) {}
        throw e;
      }
      setOffline(false);
      ordersCache = null;
      return toOrder(Object.assign({}, row, { order_items: lines }));
    },

    async listOrders(force) {
      if (state.mode === 'local') return [];
      if (!force && ordersCache && (Date.now() - ordersAt) < 1200) return clone(ordersCache);
      try {
        const rows = await req('orders?select=*,order_items(*)&order=created_at.desc&limit=100');
        ordersCache = rows.map(toOrder); ordersAt = Date.now();
        setOffline(false);
        return clone(ordersCache);
      } catch (e) { setOffline(true, e); return ordersCache ? clone(ordersCache) : []; }
    },

    async updateOrder(id, patch) {
      const body = {};
      if (patch.status) body.status = patch.status;
      const rows = await req('orders?id=eq.' + encodeURIComponent(id) + '&select=*', { method: 'PATCH', prefer: 'return=representation', body });
      ordersCache = null;
      return rows && rows[0] ? toOrder(rows[0]) : null;
    },

    async checkPin(kind, pin) {
      if (state.mode === 'local') return pin === (kind === 'staff' ? '2000' : '2008');
      try {
        const ok = await req('rpc/check_pin', { method: 'POST', body: { kind: kind, pin: String(pin) } });
        setOffline(false);
        return ok === true;
      } catch (e) { setOffline(true, e); throw e; }
    },

    async createRequest(req0) {
      const rows = await req('resource_requests?select=*', {
        method: 'POST', prefer: 'return=representation',
        body: { staff_name: req0.staff || '', items: req0.items || [], note: req0.note || '', status: 'pending' }
      });
      const row = Array.isArray(rows) ? rows[0] : rows;
      return {
        id: row.id, staff: row.staff_name, items: row.items || [], note: row.note,
        status: row.status, createdAt: new Date(row.created_at).getTime()
      };
    },

    async listRequests() {
      try {
        const rows = await req('resource_requests?select=*&order=created_at.desc&limit=40');
        setOffline(false);
        return rows.map(r => ({
          id: r.id, staff: r.staff_name, items: r.items || [], note: r.note,
          status: r.status, createdAt: new Date(r.created_at).getTime()
        }));
      } catch (e) { setOffline(true, e); return []; }
    },

    /* polling: بيبلّغ الواجهة لما حاجة تتغير */
    watch() {
      if (pollTimer || state.mode === 'local') return;
      pollTimer = setInterval(async () => {
        if (document.hidden) return;
        const all = await api.listOrders(true);
        const sig = all.map(o => o.id + o.status).join('|');
        if (sig !== lastSig) { lastSig = sig; fire(); }
      }, Math.max(2000, Number(cfg.pollMs) || 4000));
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) { lastSig = ''; api.listOrders(true).then(fire); }
      });
    }
  };
  return api;
})();
