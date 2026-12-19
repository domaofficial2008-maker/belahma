/* =====================================================================
   admin-staff.js — الطباخين: إضافة حساب باسم مستخدم وباسورد مشفّر،
   مين في الشغل دلوقتي (ساعة الدخول)، وسجل الورديات.
   كل النداءات بتمر بدوال محمية بباسورد الإدارة على القاعدة.
   ===================================================================== */
window.BELAHMA = window.BELAHMA || {};
var BELAHMA = window.BELAHMA;

(function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const two = n => String(n).padStart(2, '0');
  const clock = iso => { if (!iso) return '—'; const d = new Date(iso); return two(d.getHours()) + ':' + two(d.getMinutes()); };
  const dayAr = iso => { if (!iso) return ''; const d = new Date(iso); return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' }); };
  const dur = m => {
    const n = Number(m || 0);
    if (n < 60) return n + ' د';
    const h = Math.floor(n / 60), r = n % 60;
    return h + ' س' + (r ? ' ' + r + ' د' : '');
  };
  const since = ms => {
    const s = Math.floor((Date.now() - ms) / 1000);
    if (s < 60) return 'لسه';
    const m = Math.floor(s / 60);
    if (m < 60) return 'من ' + m + ' دقيقة';
    return 'من ' + Math.floor(m / 60) + ' ساعة';
  };

  const pin = () => BELAHMA.admin.state.adminPin || '';

  function render(state) {
    const S = state.staffAdmin || { staff: [], shifts: [], err: '' };
    const list = S.staff || [];
    const onShift = list.filter(s => s.shift_id);
    const shifts = (S.shifts || []).slice(0, 40);

    return `<div class="pad">
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px">
        <button class="btn sm gold" data-act="addcook">+ طباخ</button>
        <button class="btn sm line" data-act="reload">تحديث</button>
        <span class="sub" style="font-size:11.5px;color:var(--muted)">الباسوردات مشفّرة في القاعدة ومش بتظهر لحد — لو الطباخ نسيها اعملها من جديد من ✏️</span>
      </div>

      ${S.err ? `<div class="card" style="border-color:#f87171;margin-bottom:14px"><div class="nm" style="color:#f87171">${esc(S.err)}</div></div>` : ''}

      <div class="kpis">
        <div class="kpi"><b>${list.length}</b><span>طباخين</span></div>
        <div class="kpi ${onShift.length ? 'good' : ''}"><b>${onShift.length}</b><span>في الشغل دلوقتي</span></div>
        <div class="kpi gold"><b>${list.filter(s => s.active !== false).length}</b><span>حسابات شغّالة</span></div>
        <div class="kpi"><b>${shifts.filter(s => !s.ended_at).length}</b><span>ورديات مفتوحة</span></div>
      </div>

      <div class="card" style="margin-top:14px;${onShift.length ? 'border-color:rgba(52,211,153,.45)' : ''}">
        <h3>🟢 في الشغل دلوقتي</h3>
        ${onShift.length ? `<div class="list">${onShift.map(s => `<div class="li">
          <span class="icon" style="background:rgba(52,211,153,.15);color:#6ee7b7">🧑‍🍳</span>
          <div style="min-width:0"><div class="nm">الطباخ ${esc(s.name)} دخل الساعة ${clock(s.shift_started_at)}</div>
            <div class="sub">@${esc(s.username || '')} · ${since(new Date(s.shift_started_at).getTime())}</div></div>
          <div class="sp"><span class="chip" style="border-color:rgba(52,211,153,.4);color:#6ee7b7">شغّال</span>
            <button class="btn sm line" data-closeshift="${esc(s.shift_id)}">اقفل الوردية</button></div></div>`).join('')}</div>`
        : `<div class="empty" style="padding:18px">مفيش حد مسجّل دخول دلوقتي</div>`}
      </div>

      <div class="card" style="margin-top:14px">
        <h3>🧑‍🍳 حسابات الطباخين <button class="btn sm line" style="margin-inline-start:auto" data-act="addcook">+ طباخ</button></h3>
        ${list.length ? `<div class="list">${list.map(s => `<div class="li">
          <span class="icon">${s.active === false ? '⛔' : (s.shift_id ? '🟢' : '🧑‍🍳')}</span>
          <div style="min-width:0"><div class="nm">${esc(s.name)}${s.active === false ? ' <span class="sub">· موقوف</span>' : ''}</div>
            <div class="sub">@${esc(s.username || '—')} · آخر دخول ${s.last_login_at ? dayAr(s.last_login_at) + ' ' + clock(s.last_login_at) : 'ولا مرة'}</div></div>
          <div class="sp">
            <button class="btn sm line" data-togglecook="${esc(s.id)}">${s.active === false ? 'تشغيل' : 'إيقاف'}</button>
            <button class="icon" data-editcook="${esc(s.id)}">✏️</button>
            <button class="icon" data-delcook="${esc(s.id)}">🗑️</button>
          </div></div>`).join('')}</div>`
        : `<div class="empty" style="padding:22px">مفيش طباخين لسه — ضيف أول حساب من "+ طباخ"</div>`}
      </div>

      <div class="card" style="margin-top:14px">
        <h3>🕒 سجل الورديات (آخر ١٤ يوم)</h3>
        ${shifts.length ? `<div class="list">${shifts.map(s => `<div class="li">
          <span class="icon">${s.ended_at ? '✅' : '🟢'}</span>
          <div style="min-width:0"><div class="nm">${esc(s.name)} · ${dayAr(s.started_at)}</div>
            <div class="sub">دخل ${clock(s.started_at)}${s.ended_at ? ' · خرج ' + clock(s.ended_at) : ' · لسه في الشغل'} · ${dur(s.minutes)}</div></div>
          <div class="sp"><b style="font-size:12px;color:${s.ended_at ? 'var(--muted)' : '#6ee7b7'}">${s.ended_at ? dur(s.minutes) : 'مفتوحة'}</b></div></div>`).join('')}</div>`
        : `<div class="empty" style="padding:18px">مفيش ورديات مسجّلة بعد</div>`}
      </div>
    </div>`;
  }

  function cookModal(s, api) {
    const d = s || { name: '', username: '', active: true };
    api.openModal(`<h3>${s ? 'تعديل حساب طباخ' : 'طباخ جديد'}</h3>
      <div class="field"><label>اسم الطباخ</label><input id="k_name" value="${esc(d.name)}" placeholder="محمود"></div>
      <div class="field"><label>اسم المستخدم (بالإنجليزي، من غير مسافات)</label><input id="k_user" value="${esc(d.username || '')}" placeholder="mahmoud" autocomplete="off"></div>
      <div class="field"><label>${s ? 'باسورد جديد (سيبه فاضي لو مش هتغيّره)' : 'الباسورد'}</label>
        <input id="k_pass" type="text" autocomplete="off" placeholder="${s ? 'اتركه فاضي = الباسورد زي ما هو' : '٤ حروف على الأقل'}"></div>
      <div class="row-end">
        <button class="btn line" data-close="1">إلغاء</button>
        <button class="btn" data-ksave="${s ? esc(s.id) : '0'}">${s ? 'حفظ' : 'إضافة الطباخ'}</button>
      </div>
      <div class="muted-note" style="margin-top:10px">الباسورد بيتحول bcrypt على السيرفر قبل ما يتخزن، ومحدش يقدر يقراه بعد كده — لو ضاع اعمل واحد جديد.</div>`);
  }

  const val = id => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };

  function onClick(e, state, api) {
    const el = e.target.closest('[data-act],[data-addcook],[data-editcook],[data-delcook],[data-togglecook],[data-ksave],[data-closeshift]');
    if (!el) return false;
    const d = el.dataset;
    const S = state.staffAdmin || (state.staffAdmin = { staff: [], shifts: [] });

    if (d.act === 'addcook') { cookModal(null, api); return true; }
    if (d.editcook) { cookModal((S.staff || []).find(x => x.id === d.editcook), api); return true; }

    if (d.togglecook) {
      const s = (S.staff || []).find(x => x.id === d.togglecook); if (!s) return true;
      BELAHMA.store.staffAdminSave(pin(), { id: s.id, name: s.name, username: s.username, active: s.active === false })
        .then(r => { if (!r || !r.ok) throw new Error((r && r.error) || 'فشل'); return BELAHMA.adminStaff.load(state); })
        .then(() => { api.toast('اتحفظ'); api.renderView(); })
        .catch(err => api.toast('فشل: ' + err.message));
      return true;
    }
    if (d.closeshift) {
      if (!confirm('تقفل وردية الطباخ ده دلوقتي؟')) return true;
      BELAHMA.store.staffAdminClose(pin(), d.closeshift)
        .then(r => { if (!r || !r.ok) throw new Error((r && r.error) || 'فشل'); return BELAHMA.adminStaff.load(state); })
        .then(() => { api.toast('الوردية اتقفلت'); api.renderView(); })
        .catch(err => api.toast('فشل: ' + err.message));
      return true;
    }
    if (d.delcook) {
      if (!confirm('تحذف حساب الطباخ ده وكل وردياته؟')) return true;
      BELAHMA.store.staffAdminDelete(pin(), d.delcook)
        .then(r => { if (!r || !r.ok) throw new Error((r && r.error) || 'فشل'); return BELAHMA.adminStaff.load(state); })
        .then(() => { api.toast('اتمسح'); api.renderView(); })
        .catch(err => api.toast('فشل: ' + err.message));
      return true;
    }
    if (d.ksave !== undefined) {
      const item = { id: d.ksave === '0' ? null : d.ksave, name: val('k_name'), username: val('k_user'), password: document.getElementById('k_pass') ? document.getElementById('k_pass').value : '' };
      if (!item.name) { api.toast('اكتب اسم الطباخ'); return true; }
      if (!/^[a-zA-Z0-9._-]{3,}$/.test(item.username)) { api.toast('اسم المستخدم ٣ حروف إنجليزي على الأقل'); return true; }
      if (!item.id && item.password.length < 4) { api.toast('الباسورد ٤ حروف على الأقل'); return true; }
      BELAHMA.store.staffAdminSave(pin(), item)
        .then(r => { if (!r || !r.ok) throw new Error((r && r.error) || 'فشل'); return BELAHMA.adminStaff.load(state); })
        .then(() => { api.closeModal(); api.toast(item.id ? 'اتحدّث' : 'اتضاف'); api.renderView(); })
        .catch(err => api.toast(err.message));
      return true;
    }
    return false;
  }

  async function load(state) {
    try {
      const [l, sh] = await Promise.all([
        BELAHMA.store.staffAdminList(pin()),
        BELAHMA.store.staffAdminShifts(pin(), 14)
      ]);
      if (!l || !l.ok) { state.staffAdmin = { staff: [], shifts: [], err: (l && l.error) || 'مش قادر أقرأ الطباخين' }; return; }
      state.staffAdmin = { staff: l.staff || [], shifts: (sh && sh.ok && sh.shifts) || [], err: '' };
    } catch (e) {
      state.staffAdmin = { staff: [], shifts: [], err: 'الطباخين محتاجين ترقية القاعدة (003_staff_login.sql) — ' + e.message };
    }
  }

  /* تحديث تلقائي لطالما التاب مفتوح: مين دخل ومين خرج */
  let timer = null;
  function after(host, state) {
    clearInterval(timer);
    timer = setInterval(async () => {
      if (BELAHMA.admin.state.view !== 'staff' || document.hidden) return;
      await load(BELAHMA.admin.state);
      const h = document.getElementById('view');
      if (h && BELAHMA.admin.state.view === 'staff') h.innerHTML = render(BELAHMA.admin.state);
    }, 20000);
  }

  BELAHMA.adminStaff = { render, onClick, load, after };
})();
