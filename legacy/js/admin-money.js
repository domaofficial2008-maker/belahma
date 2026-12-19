/* =====================================================================
   admin-money.js — الفلوس: إيراد من الطلبات الحقيقية + إيرادات إضافية
   + مصاريف، والربح وهامشه. كله بيتكتب ويُقرأ من القاعدة.
   ===================================================================== */
window.BELAHMA = window.BELAHMA || {};
var BELAHMA = window.BELAHMA;

(function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 0 });
  const pct = n => (Number(n || 0)).toFixed(0) + '%';
  // تاريخ اليوم بالتوقيت المحلي (مش UTC) — عشان الفواتير الليلية متتسجلش بيوم غلط
  const localDate = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const today = () => localDate(new Date());

  const EXP_CATS = [['supplies', 'خامات'], ['salaries', 'أجور'], ['rent', 'إيجار'],
    ['utilities', 'كهربا ومياه وغاز'], ['delivery', 'توصيل'], ['maintenance', 'صيانة'], ['other', 'أخرى']];
  const catLabel = c => (EXP_CATS.find(x => x[0] === c) || [0, c])[1];
  const PAY = [['cash', 'كاش'], ['card', 'فيزا'], ['wallet', 'محفظة'], ['other', 'تحويل']];

  const cur = () => (BELAHMA.admin.state.menu && BELAHMA.admin.state.menu.settings.currency) || 'ج.م';
  const since = () => localDate(new Date(BELAHMA.admin.rangeStart()));

  function totals(state) {
    const ordersRev = state.orders.filter(o => o.status !== 'cancelled').reduce((s, o) => s + Number(o.total || 0), 0);
    const ordersCount = state.orders.filter(o => o.status !== 'cancelled').length;
    const extra = (state.money.revenue || []).reduce((s, r) => s + Number(r.amount || 0), 0);
    const spent = (state.money.expenses || []).reduce((s, e) => s + Number(e.amount || 0), 0);
    const revenue = ordersRev + extra;
    const profit = revenue - spent;
    return { ordersRev, ordersCount, extra, revenue, spent, profit, margin: revenue ? (profit / revenue * 100) : 0 };
  }

  function series(state, t) {
    const out = [];
    const now = new Date();
    if (state.range === 'today') {
      // المصاريف بتاريخ يوم مش بساعة، فمش بنوزّعها على الساعات — بنعرض إيراد الساعة
      for (let h = 0; h < 24; h += 3) {
        const rev = state.orders.filter(o => { const d = new Date(o.createdAt); return o.status !== 'cancelled' && d.getHours() >= h && d.getHours() < h + 3; })
          .reduce((s, o) => s + Number(o.total || 0), 0);
        out.push({ label: h + 'h', profit: rev });
      }
      return out;
    }
    const days = state.range === 'month' ? 14 : 7;
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const next = new Date(d.getTime() + 86400000);
      const rev = state.orders.filter(o => o.status !== 'cancelled' && o.createdAt >= d.getTime() && o.createdAt < next.getTime())
        .reduce((s, o) => s + Number(o.total || 0), 0);
      const exp = (state.money.expenses || []).filter(e => e.spentOn === key).reduce((s, e) => s + Number(e.amount || 0), 0);
      out.push({ label: d.getDate() + '/' + (d.getMonth() + 1), profit: rev - exp });
    }
    return out;
  }

  function render(state) {
    const t = totals(state);
    const ser = series(state, t);
    const max = Math.max.apply(null, ser.map(s => Math.abs(s.profit)).concat([1]));
    const byCat = {};
    (state.money.expenses || []).forEach(e => { byCat[e.category] = (byCat[e.category] || 0) + Number(e.amount || 0); });
    const catRows = Object.keys(byCat).map(k => ({ k, v: byCat[k] })).sort((a, b) => b.v - a.v);

    return `<div class="pad">
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px">
        <div class="seg">
          ${[['today', 'النهاردة'], ['week', '٧ أيام'], ['month', '٣٠ يوم']].map(([v, l]) =>
            `<button class="${state.range === v ? 'on' : ''}" data-range="${v}">${l}</button>`).join('')}
        </div>
        <button class="btn sm gold" data-act="addexpense">+ مصروف</button>
        <button class="btn sm line" data-act="addrevenue">+ إيراد إضافي</button>
        <button class="btn sm line" data-act="reload">تحديث</button>
      </div>

      <div class="kpis">
        <div class="kpi fire"><b>${money(t.revenue)}</b><span>إيراد الفترة (${esc(cur())})</span></div>
        <div class="kpi"><b>${money(t.spent)}</b><span>مصاريف</span></div>
        <div class="kpi ${t.profit >= 0 ? 'good' : 'fire'}"><b>${money(t.profit)}</b><span>صافي الربح</span></div>
        <div class="kpi gold"><b>${pct(t.margin)}</b><span>هامش الربح</span></div>
      </div>

      <div class="card" style="margin-top:14px">
        <h3>💵 من فين الإيراد</h3>
        <div class="list">
          <div class="li"><span class="icon">🧾</span><div><div class="nm">طلبات المنيو</div><div class="sub">${t.ordersCount} طلب · من غير الملغي</div></div><div class="sp"><b>${money(t.ordersRev)}</b></div></div>
          <div class="li"><span class="icon">➕</span><div><div class="nm">إيراد إضافي</div><div class="sub">${(state.money.revenue || []).length} بند (كاترينج، حجز، إلخ)</div></div><div class="sp"><b>${money(t.extra)}</b></div></div>
        </div>
      </div>

      <div class="card" style="margin-top:14px">
        <h3>${state.range === 'today' ? '📈 الإيراد بالساعة' : '📈 الربح باليوم'}</h3>
        <div style="display:flex;align-items:flex-end;gap:6px;height:120px">
          ${ser.map(s => `<div style="flex:1;height:100%;display:flex;flex-direction:column;justify-content:flex-end;gap:6px;align-items:center;min-width:0">
            <div title="${money(s.profit)}" style="width:100%;border-radius:8px 8px 3px 3px;background:linear-gradient(180deg,${s.profit >= 0 ? 'var(--c1),var(--c2)' : '#7f1d1d,#ef4444'});
              height:${Math.max(3, Math.round(Math.abs(s.profit) / max * 88))}%;opacity:${s.profit ? 1 : .22}"></div>
            <span style="font-size:9px;color:var(--dim);white-space:nowrap">${esc(s.label)}</span></div>`).join('')}
        </div>
        ${t.profit < 0 ? `<div class="muted-note" style="margin-top:8px;color:#f87171">المصاريف أكتر من الإيراد في الفترة دي.</div>` : ''}
        ${state.range === 'today' ? `<div class="muted-note" style="margin-top:8px">المصاريف مسجّلة بتاريخ اليوم، فبتظهر في الإجمالي فوق مش على الساعات.</div>` : ''}
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:14px" class="money-grid">
        <div class="card">
          <h3>📉 المصاريف <button class="btn sm line" style="margin-inline-start:auto" data-act="addexpense">+ مصروف</button></h3>
          ${(state.money.expenses || []).length ? `<div class="list">${state.money.expenses.map(e => `<div class="li">
            <div style="min-width:0"><div class="nm">${esc(e.title)}</div>
              <div class="sub">${esc(catLabel(e.category))} · ${esc(e.spentOn)}${e.note ? ' · ' + esc(e.note) : ''}</div></div>
            <div class="sp"><b>${money(e.amount)}</b>
              <button class="icon" data-editexpense="${esc(e.id)}">✏️</button>
              <button class="icon" data-delexpense="${esc(e.id)}">🗑️</button></div></div>`).join('')}</div>`
        : `<div class="empty" style="padding:18px">مفيش مصاريف مسجّلة في الفترة دي</div>`}
          ${catRows.length ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px">
            ${catRows.map(c => `<span class="chip">${esc(catLabel(c.k))} · ${money(c.v)}</span>`).join('')}</div>` : ''}
        </div>

        <div class="card">
          <h3>💰 إيرادات إضافية <button class="btn sm line" style="margin-inline-start:auto" data-act="addrevenue">+ إيراد</button></h3>
          ${(state.money.revenue || []).length ? `<div class="list">${state.money.revenue.map(r => `<div class="li">
            <div style="min-width:0"><div class="nm">${esc(r.title)}</div>
              <div class="sub">${esc((PAY.find(p => p[0] === r.method) || [0, r.method])[1])} · ${esc(r.receivedOn)}${r.note ? ' · ' + esc(r.note) : ''}</div></div>
            <div class="sp"><b>${money(r.amount)}</b>
              <button class="icon" data-editrevenue="${esc(r.id)}">✏️</button>
              <button class="icon" data-delrevenue="${esc(r.id)}">🗑️</button></div></div>`).join('')}</div>`
        : `<div class="empty" style="padding:18px">مفيش إيراد إضافي — الطلبات لوحدها كفاية لحد ما تحتاج</div>`}
        </div>
      </div>
      <div class="muted-note" style="margin-top:12px">الحساب: الإيراد (طلبات غير ملغية + إيراد إضافي) − المصاريف = الربح. الطلبات الملغية مش بتتحسب.</div>
    </div>`;
  }

  /* ---------- المودالات ---------- */
  function expenseModal(e, api) {
    const d = e || { title: '', category: 'supplies', amount: '', spentOn: today(), note: '' };
    api.openModal(`<h3>${e ? 'تعديل مصروف' : 'مصروف جديد'}</h3>
      <div class="field"><label>البيان</label><input id="x_title" value="${esc(d.title)}" placeholder="لحمة بلدي ١٠ كيلو"></div>
      <div class="two">
        <div class="field"><label>النوع</label><select id="x_cat">${EXP_CATS.map(([v, l]) => `<option value="${v}" ${d.category === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="field"><label>المبلغ (${esc(cur())})</label><input id="x_amount" inputmode="decimal" value="${esc(d.amount)}"></div>
      </div>
      <div class="two">
        <div class="field"><label>التاريخ</label><input id="x_date" type="date" value="${esc(d.spentOn)}"></div>
        <div class="field"><label>ملاحظة</label><input id="x_note" value="${esc(d.note)}" placeholder="اختياري"></div>
      </div>
      <div class="row-end">
        <button class="btn line" data-close="1">إلغاء</button>
        <button class="btn" data-xsave="${e ? esc(e.id) : '0'}">حفظ المصروف</button>
      </div>`);
  }

  function revenueModal(r, api) {
    const d = r || { title: '', amount: '', method: 'cash', receivedOn: today(), note: '' };
    api.openModal(`<h3>${r ? 'تعديل إيراد' : 'إيراد إضافي'}</h3>
      <div class="field"><label>البيان</label><input id="v_title" value="${esc(d.title)}" placeholder="حجز قاعة ٢٠ فرد"></div>
      <div class="two">
        <div class="field"><label>المبلغ (${esc(cur())})</label><input id="v_amount" inputmode="decimal" value="${esc(d.amount)}"></div>
        <div class="field"><label>طريقة الدفع</label><select id="v_method">${PAY.map(([v, l]) => `<option value="${v}" ${d.method === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      </div>
      <div class="two">
        <div class="field"><label>التاريخ</label><input id="v_date" type="date" value="${esc(d.receivedOn)}"></div>
        <div class="field"><label>ملاحظة</label><input id="v_note" value="${esc(d.note)}" placeholder="اختياري"></div>
      </div>
      <div class="row-end">
        <button class="btn line" data-close="1">إلغاء</button>
        <button class="btn" data-vsave="${r ? esc(r.id) : '0'}">حفظ</button>
      </div>`);
  }

  function val(id) { const el = document.getElementById(id); return el ? el.value.trim() : ''; }

  function onClick(e, state, api) {
    const el = e.target.closest('[data-act],[data-editexpense],[data-delexpense],[data-xsave],[data-editrevenue],[data-delrevenue],[data-vsave]');
    if (!el) return false;
    const d = el.dataset;
    const M = state.money;

    if (d.act === 'addexpense') { expenseModal(null, api); return true; }
    if (d.act === 'addrevenue') { revenueModal(null, api); return true; }
    if (d.editexpense) { expenseModal(M.expenses.find(x => x.id === d.editexpense), api); return true; }
    if (d.editrevenue) { revenueModal(M.revenue.find(x => x.id === d.editrevenue), api); return true; }

    if (d.delexpense) {
      if (!confirm('تحذف المصروف ده؟')) return true;
      BELAHMA.store.deleteExpense(d.delexpense).then(() => {
        M.expenses = M.expenses.filter(x => x.id !== d.delexpense);
        api.closeModal(); api.toast('اتمسح'); api.renderView();
      }).catch(err => api.toast('فشل: ' + err.message));
      return true;
    }
    if (d.delrevenue) {
      if (!confirm('تحذف الإيراد ده؟')) return true;
      BELAHMA.store.deleteRevenue(d.delrevenue).then(() => {
        M.revenue = M.revenue.filter(x => x.id !== d.delrevenue);
        api.closeModal(); api.toast('اتمسح'); api.renderView();
      }).catch(err => api.toast('فشل: ' + err.message));
      return true;
    }
    if (d.xsave !== undefined) {
      const item = { id: d.xsave === '0' ? null : d.xsave, title: val('x_title'), category: val('x_cat'), amount: Number(val('x_amount') || 0), spentOn: val('x_date') || today(), note: val('x_note') };
      if (!item.title) { api.toast('اكتب البيان'); return true; }
      if (!(item.amount > 0)) { api.toast('اكتب مبلغ صح'); return true; }
      BELAHMA.store.saveExpense(item).then(saved => {
        const i = M.expenses.findIndex(x => x.id === saved.id);
        if (i >= 0) M.expenses[i] = saved; else M.expenses.unshift(saved);
        api.closeModal(); api.toast('اتحفظ'); api.renderView();
      }).catch(err => api.toast('فشل: ' + err.message));
      return true;
    }
    if (d.vsave !== undefined) {
      const item = { id: d.vsave === '0' ? null : d.vsave, title: val('v_title'), amount: Number(val('v_amount') || 0), method: val('v_method'), receivedOn: val('v_date') || today(), note: val('v_note') };
      if (!item.title) { api.toast('اكتب البيان'); return true; }
      if (!(item.amount > 0)) { api.toast('اكتب مبلغ صح'); return true; }
      BELAHMA.store.saveRevenue(item).then(saved => {
        const i = M.revenue.findIndex(x => x.id === saved.id);
        if (i >= 0) M.revenue[i] = saved; else M.revenue.unshift(saved);
        api.closeModal(); api.toast('اتحفظ'); api.renderView();
      }).catch(err => api.toast('فشل: ' + err.message));
      return true;
    }
    return false;
  }

  async function load(state) {
    const from = since();
    const [exp, rev] = await Promise.all([BELAHMA.store.listExpenses(from), BELAHMA.store.listRevenue(from)]);
    state.money = { expenses: exp, revenue: rev };
  }

  BELAHMA.adminMoney = { render, onClick, load, totals, since };
})();
