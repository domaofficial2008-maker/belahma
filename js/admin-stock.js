/* =====================================================================
   admin-stock.js — المخزون والمعدات: كميات، حد الطلب (low stock),
   سعر الشراء، قيمة المخزون، وتعديل سريع بالزيادة والنقص.
   ===================================================================== */
window.BELAHMA = window.BELAHMA || {};
var BELAHMA = window.BELAHMA;

(function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 0 });
  const num = n => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
  const cur = () => (BELAHMA.admin.state.menu && BELAHMA.admin.state.menu.settings.currency) || 'ج.م';

  const CATS = [['meat', 'لحوم'], ['bread', 'عيش'], ['vegetables', 'خضار'], ['charcoal', 'فحم'],
    ['packaging', 'تغليف'], ['sauces', 'صوصات'], ['drinks', 'مشروبات'], ['general', 'عام']];
  const catLabel = c => (CATS.find(x => x[0] === c) || [0, c])[1];
  const UNITS = ['كجم', 'جرام', 'لتر', 'علبة', 'كرتونة', 'شيكارة', 'قطعة'];
  const STATUS = [['ok', 'شغّال'], ['needs_service', 'محتاج صيانة'], ['broken', 'عطلان']];

  function render(state) {
    const inv = state.stock.inventory || [];
    const eq = state.stock.equipment || [];
    const low = inv.filter(i => Number(i.qty) <= Number(i.lowAt));
    const value = inv.reduce((s, i) => s + Number(i.qty || 0) * Number(i.purchasePrice || 0), 0);

    return `<div class="pad">
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px">
        <button class="btn sm gold" data-act="addstock">+ صنف مخزون</button>
        <button class="btn sm line" data-act="addequip">+ معدة</button>
        <button class="btn sm line" data-act="reload">تحديث</button>
      </div>

      <div class="kpis">
        <div class="kpi"><b>${inv.length}</b><span>أصناف في المخزن</span></div>
        <div class="kpi ${low.length ? 'fire' : 'good'}"><b>${low.length}</b><span>واصلين حد الطلب</span></div>
        <div class="kpi gold"><b>${money(value)}</b><span>قيمة المخزون (${esc(cur())})</span></div>
        <div class="kpi"><b>${eq.length}</b><span>معدات مسجّلة</span></div>
      </div>

      ${low.length ? `<div class="card" style="margin-top:14px;border-color:#f59e0b">
        <h3>⚠️ محتاج طلب</h3>
        <div class="list">${low.map(i => `<div class="li">
          <span class="icon">📦</span>
          <div><div class="nm">${esc(i.name)}</div><div class="sub">فاضل ${num(i.qty)} ${esc(i.unit)} · حد الطلب ${num(i.lowAt)}</div></div>
          <div class="sp"><button class="btn sm line" data-restock="${esc(i.id)}">اطلب</button></div></div>`).join('')}</div></div>` : ''}

      <div class="card" style="margin-top:14px">
        <h3>📦 المخزون <button class="btn sm line" style="margin-inline-start:auto" data-act="addstock">+ صنف</button></h3>
        ${inv.length ? `<div class="list">${inv.map(i => {
          const isLow = Number(i.qty) <= Number(i.lowAt);
          return `<div class="li">
            <span class="icon" style="${isLow ? 'background:#7f1d1d;color:#fecaca' : ''}">${isLow ? '⚠️' : '📦'}</span>
            <div style="min-width:0"><div class="nm">${esc(i.name)}</div>
              <div class="sub">${esc(catLabel(i.category))} · ${num(i.qty)} ${esc(i.unit)} · حد الطلب ${num(i.lowAt)} · ${money(i.purchasePrice)} / ${esc(i.unit)}</div></div>
            <div class="sp">
              <button class="icon" data-qty="-" data-id="${esc(i.id)}">−</button>
              <b style="min-width:34px;text-align:center">${num(i.qty)}</b>
              <button class="icon" data-qty="+" data-id="${esc(i.id)}">+</button>
              <button class="icon" data-editstock="${esc(i.id)}">✏️</button>
              <button class="icon" data-delstock="${esc(i.id)}">🗑️</button>
            </div></div>`;
        }).join('')}</div>`
        : `<div class="empty" style="padding:22px">المخزن فاضي — ضيف اللحمة والفحم والعيش الأول</div>`}
      </div>

      <div class="card" style="margin-top:14px">
        <h3>🛠️ المعدات <button class="btn sm line" style="margin-inline-start:auto" data-act="addequip">+ معدة</button></h3>
        ${eq.length ? `<div class="list">${eq.map(x => `<div class="li">
          <span class="icon">${x.status === 'ok' ? '🛠️' : x.status === 'needs_service' ? '⚠️' : '⛔'}</span>
          <div style="min-width:0"><div class="nm">${esc(x.name)}</div>
            <div class="sub">${x.qty} قطعة · ${money(x.purchasePrice)} · ${esc((STATUS.find(s => s[0] === x.status) || [0, x.status])[1])}${x.notes ? ' · ' + esc(x.notes) : ''}</div></div>
          <div class="sp"><button class="icon" data-editequip="${esc(x.id)}">✏️</button>
            <button class="icon" data-delequip="${esc(x.id)}">🗑️</button></div></div>`).join('')}</div>`
        : `<div class="empty" style="padding:18px">مفيش معدات مسجّلة (شواية، فريزر، ماكينة كاشير…)</div>`}
      </div>
    </div>`;
  }

  function stockModal(it, api) {
    const d = it || { name: '', category: 'meat', qty: 0, unit: 'كجم', purchasePrice: '', lowAt: '', notes: '' };
    api.openModal(`<h3>${it ? 'تعديل صنف مخزون' : 'صنف مخزون جديد'}</h3>
      <div class="field"><label>الاسم</label><input id="s_name" value="${esc(d.name)}" placeholder="لحمة بلدي"></div>
      <div class="two">
        <div class="field"><label>النوع</label><select id="s_cat">${CATS.map(([v, l]) => `<option value="${v}" ${d.category === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="field"><label>الوحدة</label><select id="s_unit">${UNITS.map(u => `<option value="${u}" ${d.unit === u ? 'selected' : ''}>${u}</option>`).join('')}</select></div>
      </div>
      <div class="two">
        <div class="field"><label>الكمية الحالية</label><input id="s_qty" inputmode="decimal" value="${esc(d.qty)}"></div>
        <div class="field"><label>حد الطلب (تحت كده ينبهك)</label><input id="s_low" inputmode="decimal" value="${esc(d.lowAt)}"></div>
      </div>
      <div class="two">
        <div class="field"><label>سعر الشراء للوحدة (${esc(cur())})</label><input id="s_price" inputmode="decimal" value="${esc(d.purchasePrice)}"></div>
        <div class="field"><label>ملاحظات</label><input id="s_notes" value="${esc(d.notes)}" placeholder="اختياري"></div>
      </div>
      <div class="row-end">
        <button class="btn line" data-close="1">إلغاء</button>
        <button class="btn" data-ssave="${it ? esc(it.id) : '0'}">حفظ</button>
      </div>`);
  }

  function equipModal(x, api) {
    const d = x || { name: '', qty: 1, purchasePrice: '', status: 'ok', notes: '' };
    api.openModal(`<h3>${x ? 'تعديل معدة' : 'معدة جديدة'}</h3>
      <div class="field"><label>الاسم</label><input id="e_name" value="${esc(d.name)}" placeholder="شواية فحم كبيرة"></div>
      <div class="two">
        <div class="field"><label>العدد</label><input id="e_qty" inputmode="numeric" value="${esc(d.qty)}"></div>
        <div class="field"><label>سعر الشراء (${esc(cur())})</label><input id="e_price" inputmode="decimal" value="${esc(d.purchasePrice)}"></div>
      </div>
      <div class="two">
        <div class="field"><label>الحالة</label><select id="e_status">${STATUS.map(([v, l]) => `<option value="${v}" ${d.status === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="field"><label>ملاحظات</label><input id="e_notes" value="${esc(d.notes)}" placeholder="اختياري"></div>
      </div>
      <div class="row-end">
        <button class="btn line" data-close="1">إلغاء</button>
        <button class="btn" data-esave="${x ? esc(x.id) : '0'}">حفظ</button>
      </div>`);
  }

  const val = id => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };

  function onClick(e, state, api) {
    const el = e.target.closest('[data-act],[data-qty],[data-restock],[data-editstock],[data-delstock],[data-ssave],[data-editequip],[data-delequip],[data-esave]');
    if (!el) return false;
    const d = el.dataset;
    const S = state.stock;
    const find = id => (S.inventory || []).find(x => x.id === id);

    if (d.act === 'addstock') { stockModal(null, api); return true; }
    if (d.act === 'addequip') { equipModal(null, api); return true; }
    if (d.editstock) { stockModal(find(d.editstock), api); return true; }
    if (d.editequip) { equipModal((S.equipment || []).find(x => x.id === d.editequip), api); return true; }

    if (d.qty !== undefined) {
      const it = find(d.id); if (!it) return true;
      const step = it.unit === 'جرام' ? 100 : 1;
      const next = Math.max(0, Number(it.qty || 0) + (d.qty === '+' ? step : -step));
      it.qty = next;
      BELAHMA.store.setStockQty(it.id, next).then(() => api.renderView())
        .catch(err => api.toast('فشل: ' + err.message));
      return true;
    }
    if (d.restock) {
      const it = find(d.restock); if (!it) return true;
      stockModal(it, api);
      return true;
    }
    if (d.delstock) {
      if (!confirm('تحذف صنف المخزون ده؟')) return true;
      BELAHMA.store.deleteInventory(d.delstock).then(() => {
        S.inventory = (S.inventory || []).filter(x => x.id !== d.delstock);
        api.closeModal(); api.toast('اتمسح'); api.renderView();
      }).catch(err => api.toast('فشل: ' + err.message));
      return true;
    }
    if (d.delequip) {
      if (!confirm('تحذف المعدة دي؟')) return true;
      BELAHMA.store.deleteEquipment(d.delequip).then(() => {
        S.equipment = (S.equipment || []).filter(x => x.id !== d.delequip);
        api.closeModal(); api.toast('اتمسح'); api.renderView();
      }).catch(err => api.toast('فشل: ' + err.message));
      return true;
    }
    if (d.ssave !== undefined) {
      const item = { id: d.ssave === '0' ? null : d.ssave, name: val('s_name'), category: val('s_cat'), unit: val('s_unit'),
        qty: Number(val('s_qty') || 0), lowAt: Number(val('s_low') || 0), purchasePrice: Number(val('s_price') || 0), notes: val('s_notes') };
      if (!item.name) { api.toast('اكتب الاسم'); return true; }
      BELAHMA.store.saveInventory(item).then(saved => {
        S.inventory = S.inventory || [];
        const i = S.inventory.findIndex(x => x.id === saved.id);
        if (i >= 0) S.inventory[i] = saved; else S.inventory.push(saved);
        S.inventory.sort((a, b) => a.name.localeCompare(b.name, 'ar'));
        api.closeModal(); api.toast('اتحفظ'); api.renderView();
      }).catch(err => api.toast('فشل: ' + err.message));
      return true;
    }
    if (d.esave !== undefined) {
      const item = { id: d.esave === '0' ? null : d.esave, name: val('e_name'), qty: Number(val('e_qty') || 1),
        purchasePrice: Number(val('e_price') || 0), status: val('e_status'), notes: val('e_notes') };
      if (!item.name) { api.toast('اكتب الاسم'); return true; }
      BELAHMA.store.saveEquipment(item).then(saved => {
        S.equipment = S.equipment || [];
        const i = S.equipment.findIndex(x => x.id === saved.id);
        if (i >= 0) S.equipment[i] = saved; else S.equipment.push(saved);
        api.closeModal(); api.toast('اتحفظ'); api.renderView();
      }).catch(err => api.toast('فشل: ' + err.message));
      return true;
    }
    return false;
  }

  async function load(state) {
    const [inv, eq] = await Promise.all([BELAHMA.store.listInventory(), BELAHMA.store.listEquipment()]);
    state.stock = { inventory: inv, equipment: eq };
  }

  BELAHMA.adminStock = { render, onClick, load };
})();
