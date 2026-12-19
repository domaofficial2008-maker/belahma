/* =====================================================================
   admin-partners.js — الشركاء ونسبهم: مين شريك في إيه، رأس ماله،
   ونصيبه من ربح الفترة. الحساب من نفس أرقام تاب الفلوس.
   ===================================================================== */
window.BELAHMA = window.BELAHMA || {};
var BELAHMA = window.BELAHMA;

(function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 0 });
  const cur = () => (BELAHMA.admin.state.menu && BELAHMA.admin.state.menu.settings.currency) || 'ج.م';

  function render(state) {
    const list = state.partners || [];
    const t = BELAHMA.adminMoney ? BELAHMA.adminMoney.totals(state) : { profit: 0, revenue: 0, spent: 0 };
    const pctSum = list.reduce((s, p) => s + Number(p.pct || 0), 0);
    const capital = list.reduce((s, p) => s + Number(p.capital || 0), 0);
    const warn = list.length && Math.abs(pctSum - 100) > 0.01;

    return `<div class="pad">
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px">
        <div class="seg">
          ${[['today', 'النهاردة'], ['week', '٧ أيام'], ['month', '٣٠ يوم']].map(([v, l]) =>
            `<button class="${state.range === v ? 'on' : ''}" data-range="${v}">${l}</button>`).join('')}
        </div>
        <button class="btn sm gold" data-act="addpartner">+ شريك</button>
        <button class="btn sm line" data-act="reload">تحديث</button>
      </div>

      <div class="kpis">
        <div class="kpi"><b>${list.length}</b><span>شركاء</span></div>
        <div class="kpi ${warn ? 'fire' : 'good'}"><b>${pctSum.toFixed(0)}%</b><span>مجموع النسب</span></div>
        <div class="kpi gold"><b>${money(capital)}</b><span>رأس المال (${esc(cur())})</span></div>
        <div class="kpi ${t.profit >= 0 ? 'good' : 'fire'}"><b>${money(t.profit)}</b><span>ربح الفترة</span></div>
      </div>

      ${warn ? `<div class="card" style="margin-top:12px;border-color:#f87171">
        <div class="nm" style="color:#f87171">⚠️ مجموع النسب ${pctSum.toFixed(1)}% مش ١٠٠%</div>
        <div class="sub">ظبط النسب قبل ما تعتمد توزيع الأرباح.</div></div>` : ''}

      <div class="card" style="margin-top:14px">
        <h3>🤝 الشركاء ونصيبهم من ربح الفترة</h3>
        ${list.length ? `<div class="list">${list.map(p => {
          const share = Number(p.pct || 0) / 100 * t.profit;
          return `<div class="li">
            <span class="icon" style="background:linear-gradient(135deg,var(--c1),var(--c2));color:#120a06">${esc(String(p.name || '؟').slice(0, 1))}</span>
            <div style="min-width:0"><div class="nm">${esc(p.name)}</div>
              <div class="sub">${Number(p.pct || 0)}% · رأس مال ${money(p.capital)}${p.notes ? ' · ' + esc(p.notes) : ''}</div></div>
            <div class="sp"><b style="color:${share >= 0 ? '#34d399' : '#f87171'}">${money(share)}</b>
              <button class="icon" data-editpartner="${esc(p.id)}">✏️</button>
              <button class="icon" data-delpartner="${esc(p.id)}">🗑️</button></div></div>`;
        }).join('')}</div>`
        : `<div class="empty" style="padding:22px">مفيش شركاء مسجّلين — ضيف الأول وحدد نسبته</div>`}
      </div>

      <div class="card" style="margin-top:14px">
        <h3>📊 توزيع رأس المال</h3>
        ${capital > 0 ? `<div style="display:flex;height:16px;border-radius:8px;overflow:hidden;margin:10px 0">
          ${list.filter(p => Number(p.capital) > 0).map((p, i) => `<div title="${esc(p.name)}"
            style="width:${(Number(p.capital) / capital * 100).toFixed(2)}%;background:${['#ff4d1a', '#ffb020', '#35c4b5', '#8bc34a', '#b5651d', '#6b8afd'][i % 6]}"></div>`).join('')}
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">${list.map((p, i) => `<span class="chip">
          <i style="display:inline-block;width:8px;height:8px;border-radius:3px;background:${['#ff4d1a', '#ffb020', '#35c4b5', '#8bc34a', '#b5651d', '#6b8afd'][i % 6]}"></i>
          ${esc(p.name)} · ${money(p.capital)}</span>`).join('')}</div>`
        : `<div class="empty" style="padding:18px">لسه مفيش رؤوس أموال مسجّلة</div>`}
      </div>

      <div class="muted-note" style="margin-top:12px">نصيب الشريك = نسبته × ربح الفترة (نفس أرقام تاب الفلوس: الطلبات غير الملغية + الإيراد الإضافي − المصاريف).</div>
    </div>`;
  }

  function partnerModal(p, api) {
    const d = p || { name: '', pct: '', capital: '', notes: '' };
    api.openModal(`<h3>${p ? 'تعديل شريك' : 'شريك جديد'}</h3>
      <div class="field"><label>الاسم</label><input id="p_name" value="${esc(d.name)}" placeholder="اسم الشريك"></div>
      <div class="two">
        <div class="field"><label>النسبة (%)</label><input id="p_pct" inputmode="decimal" value="${esc(d.pct)}" placeholder="مثلاً 50"></div>
        <div class="field"><label>رأس المال (${esc(cur())})</label><input id="p_capital" inputmode="decimal" value="${esc(d.capital)}" placeholder="0"></div>
      </div>
      <div class="field"><label>ملاحظات</label><input id="p_notes" value="${esc(d.notes)}" placeholder="اختياري"></div>
      <div class="row-end">
        <button class="btn line" data-close="1">إلغاء</button>
        <button class="btn" data-psave="${p ? esc(p.id) : '0'}">حفظ</button>
      </div>`);
  }

  const val = id => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };

  function onClick(e, state, api) {
    const el = e.target.closest('[data-act],[data-editpartner],[data-delpartner],[data-psave]');
    if (!el) return false;
    const d = el.dataset;
    if (d.act === 'addpartner') { partnerModal(null, api); return true; }
    if (d.editpartner) { partnerModal((state.partners || []).find(x => x.id === d.editpartner), api); return true; }
    if (d.delpartner) {
      if (!confirm('تحذف الشريك ده؟')) return true;
      BELAHMA.store.deletePartner(d.delpartner).then(() => {
        state.partners = (state.partners || []).filter(x => x.id !== d.delpartner);
        api.closeModal(); api.toast('اتمسح'); api.renderView();
      }).catch(err => api.toast('فشل: ' + err.message));
      return true;
    }
    if (d.psave !== undefined) {
      const item = { id: d.psave === '0' ? null : d.psave, name: val('p_name'), pct: Number(val('p_pct') || 0), capital: Number(val('p_capital') || 0), notes: val('p_notes') };
      if (!item.name) { api.toast('اكتب اسم الشريك'); return true; }
      if (item.pct < 0 || item.pct > 100) { api.toast('النسبة من ٠ لـ١٠٠'); return true; }
      BELAHMA.store.savePartner(item).then(saved => {
        state.partners = state.partners || [];
        const i = state.partners.findIndex(x => x.id === saved.id);
        if (i >= 0) state.partners[i] = saved; else state.partners.push(saved);
        state.partners.sort((a, b) => b.pct - a.pct);
        api.closeModal(); api.toast('اتحفظ'); api.renderView();
      }).catch(err => api.toast('فشل: ' + err.message));
      return true;
    }
    return false;
  }

  async function load(state) {
    state.partners = await BELAHMA.store.listPartners();
  }

  BELAHMA.adminPartners = { render, onClick, load };
})();
