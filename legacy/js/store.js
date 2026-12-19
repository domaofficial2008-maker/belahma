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
  let ADMIN_PIN = '', STAFF_TOKEN = '';
  let ADMIN_TOKEN = '';                            // جلسة إدارة من admin_login (باسورد)
  let AUTH = { access: '', refresh: '', exp: 0 };   // مسار الإيميل القديم — مش مستخدم في البوابة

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
    custName: r.customer_name || '', custPhone: r.customer_phone || '',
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
      timezone: r.timezone || cfg.timezone || 'Africa/Cairo',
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

    /* ============ الكتابة كلها بتمر بدوال محمية على القاعدة ============
       مفيش insert/update/delete مباشر بالمفتاح العام خلاص. */
    async adminWrite(table, op, id, row) {
      const r = await api.rpc('admin_write', { p_pin: ADMIN_PIN, p_table: table, p_op: op, p_id: id || null, p_row: row || null });
      if (!r || !r.ok) throw new Error((r && r.error) || 'مش قادر أكتب في القاعدة');
      return r.row;
    },

    async adminRead(what, args) {
      const r = await api.rpc('admin_read', { p_pin: ADMIN_PIN, p_what: what, p_args: args || {} });
      if (!r || !r.ok) throw new Error((r && r.error) || 'مش قادر أقرأ البيانات');
      return r.rows || [];
    },

    /* ---------- الطلبات ---------- */
    async createOrder(order) {
      if (state.mode === 'local') throw new Error('no backend configured');
      const items = (order.items || []).map(l => ({
        item_id: l.item_id || null, qty: Number(l.qty || 1),
        size_ar: l.size_ar || '', size_en: l.size_en || '', extras: l.extras || [], note: l.note || ''
      }));
      const r = await api.rpc('place_order', {
        p_table: order.table || null, p_name: order.name || '', p_phone: order.phone || '',
        p_note: order.note || '', p_lang: BELAHMA.i18n.lang, p_items: items
      });
      if (!r || !r.ok) throw new Error((r && r.error) || 'مش قادر أسجّل الطلب');
      setOffline(false); ordersCache = null;
      return { id: r.id, code: r.code, total: Number(r.total || 0), table: order.table || '',
               name: r.customer_name || '', phone: r.customer_phone || '' };
    },

    async listOrders(force) {
      if (state.mode === 'local') return [];
      // من غير جلسة طباخ أو جلسة إدارة مفيش قراءة للطلبات (الزبون مش بيشوف طلبات غيره)
      if (!STAFF_TOKEN && !ADMIN_TOKEN) return ordersCache ? clone(ordersCache) : [];
      if (!force && ordersCache && (Date.now() - ordersAt) < 1200) return clone(ordersCache);
      try {
        let rows;
        if (STAFF_TOKEN) {
          const r = await api.rpc('staff_orders', { p_token: STAFF_TOKEN });
          if (!r || !r.ok) throw new Error((r && r.error) || 'الجلسة خلصت');
          rows = r.orders || [];
        } else {
          rows = await api.adminRead('orders', { from: new Date(Date.now() - 86400000).toISOString() });
        }
        ordersCache = rows.map(toOrder); ordersAt = Date.now();
        setOffline(false);
        return clone(ordersCache);
      } catch (e) { setOffline(true, e); return ordersCache ? clone(ordersCache) : []; }
    },

    async updateOrder(id, patch) {
      if (patch.status) {
        const r = STAFF_TOKEN
          ? await api.rpc('staff_set_order_status', { p_token: STAFF_TOKEN, p_order_id: id, p_status: patch.status })
          : await api.rpc('admin_write', { p_pin: ADMIN_PIN, p_table: 'orders', p_op: 'update', p_id: id, p_row: { id: id, status: patch.status } });
        if (!r || !r.ok) throw new Error((r && r.error) || 'مش قادر أحدّث الطلب');
      }
      ordersCache = null;
      return null;
    },

    async checkPin(kind, pin) {
      const r = await api.rpc('check_pin', { kind: kind, pin: pin });
      return r === true;
    },

    async pinLockInfo() {
      try { return await api.rpc('pin_lock_info', {}); } catch (e) { return { fails: 0, locked_seconds: 0 }; }
    },

    async createRequest(req0) {
      if (!STAFF_TOKEN) throw new Error('اعمل دخول الأول');
      const r = await api.rpc('staff_create_request', { p_token: STAFF_TOKEN, p_items: req0.items || [], p_note: req0.note || '' });
      if (!r || !r.ok) throw new Error((r && r.error) || 'مش قادر أبعت الطلب');
      const row = r.request;
      return { id: row.id, staff: row.staff_name, items: row.items || [], note: row.note, status: row.status, createdAt: new Date(row.created_at).getTime() };
    },

    async listRequests() {
      try {
        if (!STAFF_TOKEN) return [];
        const r = await api.rpc('staff_requests', { p_token: STAFF_TOKEN });
        if (!r || !r.ok) throw new Error((r && r.error) || 'الجلسة خلصت');
        setOffline(false);
        return (r.requests || []).map(x => ({ id: x.id, staff: x.staff_name, items: x.items || [], note: x.note, status: x.status, createdAt: new Date(x.created_at).getTime() }));
      } catch (e) { setOffline(true, e); return []; }
    },

    /* ---------- لوحة الإدارة ---------- */
    async hasHue() {
      if (state.mode === 'local') return false;
      try {
        const r = await fetch(base + '/rest/v1/items?select=hue&limit=1', { headers: { apikey: KEY, Authorization: 'Bearer ' + KEY } });
        return r.ok;
      } catch (e) { return false; }
    },

    async setPin(currentPin, kind, pin) {
      const r = await api.rpc('set_pin', { p_current: currentPin, p_kind: kind, p_new: pin });
      if (!r || !r.ok) throw new Error((r && r.error) || 'مش قادر أغيّر الباسورد');
      return true;
    },

    async saveSettings(patch) {
      const row = Object.assign({ id: 1 }, patch);
      const saved = await api.adminWrite('settings', 'update', 1, row);
      try { localStorage.removeItem(CACHE); } catch (e) {}
      return saved;
    },

    async ordersSince(iso) {
      try {
        const rows = await api.adminRead('orders', { from: iso });
        setOffline(false);
        return rows.map(toOrder);
      } catch (e) { setOffline(true, e); return []; }
    },

    async saveCategory(cat) {
      const row = {
        id: cat.id, slug: cat.id, name_ar: cat.name_ar, name_en: cat.name_en,
        emoji: cat.emoji || '🍽️', color_primary: cat.c1, color_secondary: cat.c2,
        glow_color: cat.glow, animation: cat.anim || 'rise',
        visible: cat.visible !== false, position: cat.position || 0,
        image_url: cat.image_url || null
      };
      let saved;
      try { saved = await api.adminWrite('categories', 'update', cat.id, row); }
      catch (e) { saved = await api.adminWrite('categories', 'insert', null, row); }
      try { localStorage.removeItem(CACHE); } catch (e) {}
      return toCategory(saved || row);
    },

    async deleteCategory(id) {
      await api.adminWrite('categories', 'delete', id, null);
      try { localStorage.removeItem(CACHE); } catch (e) {}
    },

    async saveItem(it) {
      const row = {
        id: it.id, category_id: it.cat, name_ar: it.name_ar, name_en: it.name_en,
        description_ar: it.desc_ar || '', description_en: it.desc_en || '',
        price: Number(it.price || 0), old_price: it.old_price ? Number(it.old_price) : null,
        image_url: it.image_url || null, emoji: it.emoji || '🍽️', badge: it.badge || '',
        discount_pct: it.old_price && it.old_price > it.price ? Math.round((1 - it.price / it.old_price) * 100) : 0,
        available: it.available !== false, prep_time: it.prep_time || null,
        position: it.position || 0
      };
      if (it.hue != null) row.hue = Number(it.hue);
      let saved;
      try { saved = await api.adminWrite('items', 'update', it.id, row); }
      catch (e) { saved = await api.adminWrite('items', 'insert', null, row); }
      try { localStorage.removeItem(CACHE); } catch (e) {}
      return toItem(saved || row);
    },

    async deleteItem(id) {
      await api.adminWrite('items', 'delete', id, null);
      try { localStorage.removeItem(CACHE); } catch (e) {}
    },

    async saveSizes(itemId, sizes) {
      await api.adminWrite('item_sizes', 'delete', itemId, null);
      const rows = (sizes || []).filter(x => x.name_ar).map((x, i) => ({
        item_id: itemId, name_ar: x.name_ar, name_en: x.name_en || x.name_ar,
        price_delta: Number(x.price || 0), position: i
      }));
      for (const r of rows) await api.adminWrite('item_sizes', 'insert', null, r);
      try { localStorage.removeItem(CACHE); } catch (e) {}
    },

    async saveExtras(itemId, extras) {
      await api.adminWrite('item_extras', 'delete', itemId, null);
      const rows = (extras || []).filter(x => x.name_ar).map((x, i) => ({
        item_id: itemId, name_ar: x.name_ar, name_en: x.name_en || x.name_ar,
        price: Number(x.price || 0), position: i
      }));
      for (const r of rows) await api.adminWrite('item_extras', 'insert', null, r);
      try { localStorage.removeItem(CACHE); } catch (e) {}
    },

    async setPosition(table, id, position) {
      const t = table === 'categories' ? 'categories' : 'items';
      await api.adminWrite(t, 'update', id, { id: id, position: position });
      try { localStorage.removeItem(CACHE); } catch (e) {}
    },

    async upload(file, folder) {
      const clean = String(file.name || 'image').replace(/[^\w.\-]+/g, '-').toLowerCase();
      const path = (folder || 'uploads') + '/' + Date.now() + '-' + clean;
      const res = await fetch(base + '/storage/v1/object/' + cfg.storageBucket + '/' + path, {
        method: 'POST',
        headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': file.type || 'application/octet-stream', 'x-upsert': 'true' },
        body: file
      });
      if (!res.ok) throw new Error('upload failed: ' + res.status + ' ' + (await res.text()));
      return base + '/storage/v1/object/public/' + cfg.storageBucket + '/' + path;
    },

    async listQr() {
      try {
        const rows = await api.adminRead('qr');
        setOffline(false);
        return rows.map(r => ({ id: r.id, table: r.table_number, url: r.target_url, color: r.color, bg: r.bg_color, logo: r.logo_url, createdAt: new Date(r.created_at).getTime() }));
      } catch (e) { setOffline(true, e); return []; }
    },

    async saveQr(q) {
      const body = { table_number: String(q.table), target_url: q.url, color: q.color || '#000000', bg_color: q.bg || '#ffffff', logo_url: q.logo || null };
      const existing = await api.adminRead('qr');
      const mine = (existing || []).find(x => String(x.table_number) === String(q.table));
      const r = mine
        ? await api.adminWrite('qr_codes', 'update', mine.id, Object.assign({ id: mine.id }, body))
        : await api.adminWrite('qr_codes', 'insert', null, body);
      return { id: r.id, table: r.table_number, url: r.target_url, color: r.color, bg: r.bg_color };
    },

    async deleteQr(id) {
      await api.adminWrite('qr_codes', 'delete', id, null);
    },

    /* ---------- الفلوس: مصاريف وإيرادات إضافية ---------- */
    async listExpenses(fromDate) {
      const rows = await api.adminRead('expenses', { from: fromDate });
      return rows.map(r => ({ id: r.id, title: r.title, category: r.category || 'general', amount: Number(r.amount || 0), spentOn: r.spent_on, note: r.note || '', createdAt: r.created_at }));
    },

    async saveExpense(e) {
      const body = { title: e.title, category: e.category || 'general', amount: Number(e.amount || 0), spent_on: e.spentOn, note: e.note || '' };
      const r = e.id
        ? await api.adminWrite('expenses', 'update', e.id, Object.assign({ id: e.id }, body))
        : await api.adminWrite('expenses', 'insert', null, body);
      return { id: r.id, title: r.title, category: r.category, amount: Number(r.amount || 0), spentOn: r.spent_on, note: r.note || '' };
    },

    async deleteExpense(id) { await api.adminWrite('expenses', 'delete', id, null); },

    async listRevenue(fromDate) {
      const rows = await api.adminRead('revenue', { from: fromDate });
      return rows.map(r => ({ id: r.id, title: r.title, amount: Number(r.amount || 0), method: r.method || 'cash', receivedOn: r.received_on, note: r.note || '' }));
    },

    async saveRevenue(e) {
      const body = { title: e.title, amount: Number(e.amount || 0), method: e.method || 'cash', received_on: e.receivedOn, note: e.note || '' };
      const r = e.id
        ? await api.adminWrite('revenue_entries', 'update', e.id, Object.assign({ id: e.id }, body))
        : await api.adminWrite('revenue_entries', 'insert', null, body);
      return { id: r.id, title: r.title, amount: Number(r.amount || 0), method: r.method, receivedOn: r.received_on, note: r.note || '' };
    },

    async deleteRevenue(id) { await api.adminWrite('revenue_entries', 'delete', id, null); },

    /* ---------- الشركاء ---------- */
    async listPartners() {
      const rows = await api.adminRead('partners');
      return rows.map(r => ({ id: r.id, name: r.name, pct: Number(r.ownership_pct || 0), capital: Number(r.capital || 0), notes: r.notes || '' }));
    },

    async savePartner(p) {
      const body = { name: p.name, ownership_pct: Number(p.pct || 0), capital: Number(p.capital || 0), notes: p.notes || '' };
      const r = p.id
        ? await api.adminWrite('partners', 'update', p.id, Object.assign({ id: p.id }, body))
        : await api.adminWrite('partners', 'insert', null, body);
      return { id: r.id, name: r.name, pct: Number(r.ownership_pct || 0), capital: Number(r.capital || 0), notes: r.notes || '' };
    },

    async deletePartner(id) { await api.adminWrite('partners', 'delete', id, null); },

    /* ---------- المخزون والمعدات ---------- */
    async listInventory() {
      const rows = await api.adminRead('inventory');
      return rows.map(r => ({ id: r.id, name: r.name, category: r.category || 'general', qty: Number(r.qty || 0), unit: r.unit || 'كجم',
        purchasePrice: Number(r.purchase_price || 0), lowAt: Number(r.low_stock_at || 0), notes: r.notes || '', updatedAt: r.updated_at }));
    },

    async saveInventory(it) {
      const body = { name: it.name, category: it.category || 'general', qty: Number(it.qty || 0), unit: it.unit || 'كجم',
        purchase_price: Number(it.purchasePrice || 0), current_value: Number(it.qty || 0) * Number(it.purchasePrice || 0),
        low_stock_at: Number(it.lowAt || 0), notes: it.notes || '' };
      const r = it.id
        ? await api.adminWrite('inventory', 'update', it.id, Object.assign({ id: it.id }, body))
        : await api.adminWrite('inventory', 'insert', null, body);
      return { id: r.id, name: r.name, category: r.category, qty: Number(r.qty || 0), unit: r.unit, purchasePrice: Number(r.purchase_price || 0), lowAt: Number(r.low_stock_at || 0), notes: r.notes || '' };
    },

    async setStockQty(id, qty) {
      await api.adminWrite('inventory', 'update', id, { id: id, qty: Number(qty || 0) });
    },

    async deleteInventory(id) { await api.adminWrite('inventory', 'delete', id, null); },

    async listEquipment() {
      const rows = await api.adminRead('equipment');
      return rows.map(r => ({ id: r.id, name: r.name, qty: Number(r.qty || 1), purchasePrice: Number(r.purchase_price || 0),
        status: r.maintenance_status || 'ok', notes: r.notes || '', purchasedOn: r.purchased_on }));
    },

    async saveEquipment(e) {
      const body = { name: e.name, qty: Number(e.qty || 1), purchase_price: Number(e.purchasePrice || 0),
        current_value: Number(e.qty || 1) * Number(e.purchasePrice || 0), maintenance_status: e.status || 'ok',
        notes: e.notes || '', purchased_on: e.purchasedOn || null };
      const r = e.id
        ? await api.adminWrite('equipment', 'update', e.id, Object.assign({ id: e.id }, body))
        : await api.adminWrite('equipment', 'insert', null, body);
      return { id: r.id, name: r.name, qty: Number(r.qty || 1), purchasePrice: Number(r.purchase_price || 0), status: r.maintenance_status || 'ok', notes: r.notes || '', purchasedOn: r.purchased_on };
    },

    async deleteEquipment(id) { await api.adminWrite('equipment', 'delete', id, null); },

    /* ---------- الطباخين: دخول باسم مستخدم وباسورد + ورديات ---------- */
    async rpc(fn, body) {
      await api.ensureAuth();
      const bearer = AUTH.access || KEY;
      const headers = { apikey: KEY, Authorization: 'Bearer ' + bearer, 'Content-Type': 'application/json' };
      if (ADMIN_TOKEN) headers['x-admin-token'] = ADMIN_TOKEN;
      const res = await fetch(base + '/rest/v1/rpc/' + fn, {
        method: 'POST',
        headers: headers,
        body: JSON.stringify(body || {})
      });
      const txt = await res.text();
      let data = null;
      try { data = txt ? JSON.parse(txt) : null; } catch (e) { data = txt; }
      if (!res.ok) {
        const err = new Error((data && (data.message || data.hint)) || ('HTTP ' + res.status));
        err.status = res.status; err.detail = data;
        throw err;
      }
      return data;
    },

    setAdminPin(pin) { ADMIN_PIN = pin || ''; },

    /* ---------- بوابة الإدارة: باسورد على السيرفر ---------- */
    async adminLogin(password) {
      const r = await api.rpc('admin_login', { p_password: password });
      if (r && r.ok && r.token) ADMIN_TOKEN = r.token;
      return r || { ok: false, error: 'مفيش رد من السيرفر' };
    },
    async adminLogout() {
      try { if (ADMIN_TOKEN) await api.rpc('admin_logout', {}); } catch (e) {}
      ADMIN_TOKEN = '';
    },
    async adminSessionInfo() {
      try { return await api.rpc('admin_session_info', {}); } catch (e) { return { ok: false }; }
    },
    async adminLockInfo() {
      try { return await api.rpc('admin_lock_info', {}); } catch (e) { return { fails: 0, locked_seconds: 0 }; }
    },
    setAdminToken(t) { ADMIN_TOKEN = t || ''; },
    adminToken() { return ADMIN_TOKEN; },

    /* ---------- مسار الإيميل القديم (متقفل، سايبينه مش مؤذي) ---------- */
    setAuth(a) {
      AUTH = {
        access: (a && a.access_token) || '',
        refresh: (a && a.refresh_token) || '',
        exp: Date.now() + Number((a && a.expires_in) || 3600) * 1000
      };
    },
    authState() { return { access: AUTH.access, refresh: AUTH.refresh, exp: AUTH.exp }; },
    clearAuth() { AUTH = { access: '', refresh: '', exp: 0 }; },
    hasAuth() { return !!AUTH.access && Date.now() < AUTH.exp; },

    async ensureAuth() {
      if (!AUTH.access) return false;
      if (Date.now() < AUTH.exp - 60000) return true;
      if (!AUTH.refresh) return false;
      try {
        const r = await fetch(base + '/auth/v1/token?grant_type=refresh_token', {
          method: 'POST',
          headers: { apikey: KEY, 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh_token: AUTH.refresh })
        });
        const j = await r.json();
        if (!r.ok || !j.access_token) return false;
        api.setAuth(j);
        return true;
      } catch (e) { return false; }
    },

    async sendOtp(email, redirectTo) {
      const q = redirectTo ? ('?redirect_to=' + encodeURIComponent(redirectTo)) : '';
      const r = await fetch(base + '/auth/v1/otp' + q, {
        method: 'POST',
        headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email, create_user: true })
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        const err = new Error((j && (j.msg || j.message)) || 'مش قادر أبعت الكود');
        err.status = r.status; err.code = j && j.error_code;
        throw err;
      }
      return true;
    },

    async verifyOtp(email, code) {
      const r = await fetch(base + '/auth/v1/verify', {
        method: 'POST',
        headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'email', email: email, token: code })
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.access_token) {
        const err = new Error((j && (j.msg || j.message)) || 'الكود غلط');
        err.status = r.status; err.code = j && j.error_code;
        throw err;
      }
      api.setAuth(j);
      return { email: (j.user && j.user.email) || email, exp: AUTH.exp };
    },
    setStaffToken(tok) { STAFF_TOKEN = tok || ''; },

    async staffLogin(username, password) {
      const r = await api.rpc('staff_login', { p_username: username, p_password: password });
      return r || { ok: false, error: 'مفيش رد من السيرفر' };
    },

    async staffLogout(token) {
      try { return await api.rpc('staff_logout', { p_token: token }); } catch (e) { return { ok: false }; }
    },

    async staffAdminList(pin) { return api.rpc('staff_admin_list', { p_pin: pin }); },
    async staffAdminSave(pin, item) {
      return api.rpc('staff_admin_save', {
        p_pin: pin, p_id: item.id || null, p_name: item.name, p_username: item.username,
        p_password: item.password || null, p_active: item.active !== false
      });
    },
    async staffAdminDelete(pin, id) { return api.rpc('staff_admin_delete', { p_pin: pin, p_id: id }); },
    async staffAdminShifts(pin, days) { return api.rpc('staff_admin_shifts', { p_pin: pin, p_days: days || 14 }); },
    async staffAdminClose(pin, shiftId) { return api.rpc('staff_admin_close', { p_pin: pin, p_shift_id: shiftId }); },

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
