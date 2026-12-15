/* =====================================================================
   admin-menu.js — إدارة المنيو: أقسام وأصناف، CRUD، سحب وترتيب، صور،
   أحجام وإضافات. كل تغيير بيتكتب في القاعدة.
   ===================================================================== */
window.BELAHMA = window.BELAHMA || {};
var BELAHMA = window.BELAHMA;

(function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 0 });
  const ANIMS = [['flicker', 'لهب'], ['pulse', 'نبض'], ['sway', 'تمايل'], ['rise', 'صعود'], ['spark', 'شرر']];
  const BADGES = [['', 'بدون'], ['best', 'الأكثر طلبًا'], ['new', 'جديد'], ['special', 'طبق الشيف'], ['offer', 'عرض']];

  let sel = null;          // القسم المفتوح
  let dragId = null;

  const cats = m => m.categories;
  const itemsOf = (m, id) => m.items.filter(i => i.cat === id).sort((a, b) => (a.position || 0) - (b.position || 0));

  function render(menu, state) {
    if (!sel || !menu.categories.some(c => c.id === sel)) sel = (menu.categories[0] || {}).id;
    const cat = menu.categories.find(c => c.id === sel);
    const its = cat ? itemsOf(menu, cat.id) : [];
    return `<div class="pad">
      <div style="display:grid;grid-template-columns:300px 1fr;gap:14px" class="menu-grid">
        <div class="card">
          <h3>الأقسام <button class="btn sm line" style="margin-inline-start:auto" data-act="addcat">+ قسم</button></h3>
          <div class="list" id="catlist">
            ${cats(menu).map(c => `<div class="li" draggable="true" data-drag="cat" data-id="${esc(c.id)}">
              <span class="grip">⋮⋮</span>
              <span class="dot" style="background:linear-gradient(135deg,${esc(c.c1)},${esc(c.c2)})"></span>
              <div style="min-width:0"><div class="nm">${esc(c.name_ar)}</div>
                <div class="sub">${itemsOf(menu, c.id).length} صنف · ${esc(c.anim)}</div></div>
              <div class="sp">
                <button class="icon" data-selcat="${esc(c.id)}">✏️</button>
              </div>
            </div>`).join('')}
          </div>
        </div>

        <div class="card">
          <h3>${cat ? esc(cat.name_ar) : 'اختار قسم'}
            ${cat ? `<button class="btn sm line" style="margin-inline-start:auto" data-act="additem">+ صنف</button>` : ''}</h3>
          ${cat ? `<div class="list" id="itemlist">
            ${its.length ? its.map(it => `<div class="li" draggable="true" data-drag="item" data-id="${esc(it.id)}">
              <span class="grip">⋮⋮</span>
              <div class="thumb-s" style="${it.image_url ? '' : `background:radial-gradient(120% 120% at 30% 20%,${esc(cat.c1)},${esc(cat.c2)})`}">
                ${it.image_url ? `<img src="${esc(it.image_url)}">` : esc(it.emoji)}</div>
              <div style="min-width:0">
                <div class="nm">${esc(it.name_ar)} ${it.badge ? `<span class="sub">· ${esc((BADGES.find(b => b[0] === it.badge) || [0, it.badge])[1])}</span>` : ''}</div>
                <div class="sub">${esc(it.name_en)} · ${money(it.price)} ${it.old_price ? `<s>${money(it.old_price)}</s>` : ''} ${it.sizes.length ? '· ' + it.sizes.length + ' حجم' : ''} ${it.extras.length ? '· ' + it.extras.length + ' إضافة' : ''}</div>
              </div>
              <div class="sp">
                <div class="switch ${it.available ? 'on' : ''}" data-avail="${esc(it.id)}"></div>
                <button class="icon" data-edititem="${esc(it.id)}">✏️</button>
                <button class="icon" data-delitem="${esc(it.id)}">🗑️</button>
              </div>
            </div>`).join('') : `<div class="empty" style="padding:18px">مفيش أصناف في القسم ده</div>`}
          </div>` : ''}
        </div>
      </div>
      <div class="muted-note">اسحب ⋮⋮ لترتيب الأقسام أو الأصناف. أي تغيير بيتحفظ على طول في قاعدة البيانات وبيظهر في المنيو.</div>
    </div>`;
  }

  /* ---------- مودال القسم ---------- */
  function catModal(c, api) {
    const d = c || { id: '', name_ar: '', name_en: '', emoji: '🍽️', c1: '#ff4d1a', c2: '#ffb020', glow: '#ff6a00', anim: 'rise', visible: true };
    api.openModal(`<h3>${c ? 'تعديل قسم' : 'قسم جديد'}</h3>
      <div class="two">
        <div class="field"><label>الاسم بالعربي</label><input id="c_name_ar" value="${esc(d.name_ar)}"></div>
        <div class="field"><label>الاسم بالإنجليزي</label><input id="c_name_en" value="${esc(d.name_en)}"></div>
        <div class="field"><label>المعرّف (حروف إنجليزي)</label><input id="c_id" value="${esc(d.id)}" ${c ? 'disabled' : ''} placeholder="grill"></div>
        <div class="field"><label>الإيموجي</label><input id="c_emoji" value="${esc(d.emoji)}" maxlength="4"></div>
      </div>
      <div class="three">
        <div class="field"><label>لون ١</label><input id="c_c1" type="color" value="${esc(d.c1)}"></div>
        <div class="field"><label>لون ٢</label><input id="c_c2" type="color" value="${esc(d.c2)}"></div>
        <div class="field"><label>لون الوهج</label><input id="c_glow" type="color" value="${esc(d.glow || d.c1)}"></div>
      </div>
      <div class="field"><label>الحركة</label><select id="c_anim">
        ${ANIMS.map(([v, l]) => `<option value="${v}" ${d.anim === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="modal-actions">
        <button class="btn" data-catsave="${c ? '1' : '0'}" data-edit-id="${esc(d.id)}">حفظ</button>
        ${c ? `<button class="btn danger" data-catdel="${esc(c.id)}">حذف القسم</button>` : ''}
      </div>`);
  }

  /* ---------- مودال الصنف ---------- */
  function itemModal(it, menu, catId, api, hueCol) {
    const d = it || { id: '', cat: catId, name_ar: '', name_en: '', desc_ar: '', desc_en: '', price: '', old_price: '', emoji: '🍽️', badge: '', prep_time: '', available: true, sizes: [], extras: [], image_url: null };
    BELAHMA.admin.state.__img = d.image_url || null;
    const sizes = (d.sizes || []).map(s => ({ name_ar: s.name_ar, name_en: s.name_en, delta: s.delta }));
    const extras = (d.extras || []).map(x => ({ name_ar: x.name_ar, name_en: x.name_en, price: x.price }));
    api.openModal(`<h3>${it ? 'تعديل صنف' : 'صنف جديد'}</h3>
      <div class="two">
        <div class="field"><label>الاسم بالعربي</label><input id="i_name_ar" value="${esc(d.name_ar)}"></div>
        <div class="field"><label>الاسم بالإنجليزي</label><input id="i_name_en" value="${esc(d.name_en)}"></div>
      </div>
      <div class="field"><label>الوصف بالعربي</label><textarea id="i_desc_ar">${esc(d.desc_ar || '')}</textarea></div>
      <div class="field"><label>الوصف بالإنجليزي</label><textarea id="i_desc_en">${esc(d.desc_en || '')}</textarea></div>
      <div class="three">
        <div class="field"><label>السعر</label><input id="i_price" inputmode="decimal" value="${esc(d.price)}"></div>
        <div class="field"><label>السعر قبل الخصم</label><input id="i_old" inputmode="decimal" value="${esc(d.old_price || '')}"></div>
        <div class="field"><label>وقت التحضير (دقيقة)</label><input id="i_prep" inputmode="numeric" value="${esc(d.prep_time || '')}"></div>
      </div>
      <div class="three">
        <div class="field"><label>البادج</label><select id="i_badge">${BADGES.map(([v, l]) => `<option value="${v}" ${d.badge === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="field"><label>القسم</label><select id="i_cat">${menu.categories.map(c => `<option value="${esc(c.id)}" ${d.cat === c.id ? 'selected' : ''}>${esc(c.name_ar)}</option>`).join('')}</select></div>
        <div class="field"><label>الإيموجي</label><input id="i_emoji" value="${esc(d.emoji)}" maxlength="4"></div>
      </div>
      ${hueCol ? `<div class="field"><label>لون الصنف (درجة 0-360، اختياري)</label><input id="i_hue" inputmode="numeric" value="${d.hue == null ? '' : d.hue}" placeholder="اتركه فاضي = ياخد لون القسم"></div>` : ''}
      <div class="up" style="margin:6px 0 14px">
        <div class="prev">${d.image_url ? `<img src="${esc(d.image_url)}">` : esc(d.emoji)}</div>
        <div style="flex:1"><div class="sub" style="font-size:11.5px;color:var(--muted)">صورة الصنف</div>
          <label class="btn sm line" style="margin-top:6px;cursor:pointer">ارفع صورة
            <input type="file" accept="image/*" id="i_file"></label>
          ${d.image_url ? `<button class="btn sm danger" style="margin-inline-start:6px" data-imgclear="1">شيل</button>` : ''}
        </div>
      </div>
      <div class="field"><label>الأحجام (اسم + فرق السعر)</label><div id="sizes">
        ${sizes.map((s, i) => `<div class="reqline" data-size-row="${i}">
          <input value="${esc(s.name_ar)}" data-sz="name_ar" placeholder="٣ أسياخ">
          <input value="${esc(s.delta)}" data-sz="delta" inputmode="numeric" placeholder="0" style="flex:0 0 26%">
          <button class="icon" data-szdel="${i}">✕</button></div>`).join('')}
      </div><button class="btn sm line" data-szadd="1" style="margin-top:6px">+ حجم</button></div>
      <div class="field"><label>الإضافات (اسم + سعر)</label><div id="extras">
        ${extras.map((x, i) => `<div class="reqline" data-extra-row="${i}">
          <input value="${esc(x.name_ar)}" data-ex="name_ar" placeholder="جبنة زيادة">
          <input value="${esc(x.price)}" data-ex="price" inputmode="numeric" placeholder="0" style="flex:0 0 26%">
          <button class="icon" data-exdel="${i}">✕</button></div>`).join('')}
      </div><button class="btn sm line" data-exadd="1" style="margin-top:6px">+ إضافة</button></div>
      <div class="modal-actions">
        <button class="btn" data-itemsave="${it ? '1' : '0'}" data-edit-id="${esc(d.id)}">حفظ الصنف</button>
        ${it ? `<button class="btn danger" data-itemdel="${esc(it.id)}">حذف</button>` : ''}
      </div>`);
  }

  function readRows(sel2, attr) {
    return Array.from(document.querySelectorAll(sel2 + ' .reqline')).map(row => {
      const o = {};
      row.querySelectorAll('[' + attr + ']').forEach(inp => { o[inp.getAttribute(attr)] = inp.value.trim(); });
      return o;
    }).filter(o => o.name_ar);
  }

  /* ---------- أحداث ---------- */
  function onClick(e, state, api) {
    const el = e.target.closest('[data-act],[data-selcat],[data-edititem],[data-delitem],[data-avail],[data-catsave],[data-catdel],[data-itemsave],[data-itemdel],[data-szadd],[data-exadd],[data-szdel],[data-exdel],[data-imgclear]');
    if (!el) return false;
    const d = el.dataset, menu = state.menu;

    if (d.act === 'addcat') { catModal(null, api); return true; }
    if (d.selcat) {
      const c = menu.categories.find(x => x.id === d.selcat);
      if (d.selcat === sel) { catModal(c, api); } else { sel = d.selcat; api.renderView(); }
      return true;
    }
    if (d.act === 'additem') { itemModal(null, menu, sel, api, state.hueCol); return true; }
    if (d.edititem) {
      const it = menu.items.find(x => x.id === d.edititem);
      itemModal(it, menu, sel, api, state.hueCol); return true;
    }
    if (d.delitem) {
      if (!confirm('تحذف الصنف ده نهائيًا؟')) return true;
      BELAHMA.store.deleteItem(d.delitem).then(async () => {
        menu.items = menu.items.filter(x => x.id !== d.delitem);
        api.toast('اتحذف'); api.renderView();
      }).catch(err => api.toast('فشل الحذف: ' + err.message));
      return true;
    }
    if (d.avail) {
      const it = menu.items.find(x => x.id === d.avail);
      it.available = !it.available;
      el.classList.toggle('on', it.available);
      BELAHMA.store.saveItem(it).catch(err => api.toast('فشل: ' + err.message));
      return true;
    }
    if (d.catsave !== undefined) {
      const val = id => (document.getElementById(id) || {}).value || '';
      const existing = menu.categories.find(c => c.id === d.editId);
      const id = (d.catsave === '1' ? d.editId : (val('c_id') || 'c' + Date.now())).replace(/[^a-z0-9_-]/gi, '');
      const cat = {
        id: id, name_ar: val('c_name_ar'), name_en: val('c_name_en') || val('c_name_ar'),
        emoji: val('c_emoji') || '🍽️', c1: val('c_c1'), c2: val('c_c2'), glow: val('c_glow'),
        anim: val('c_anim'), visible: true,
        position: existing ? existing.position : menu.categories.length
      };
      if (!cat.name_ar) { api.toast('الاسم مطلوب'); return true; }
      BELAHMA.store.saveCategory(cat).then(saved => {
        if (existing) Object.assign(existing, saved);
        else menu.categories.push(saved);
        api.closeModal(); api.toast('اتحفظ'); api.renderView();
      }).catch(err => api.toast('فشل: ' + err.message));
      return true;
    }
    if (d.catdel) {
      if (!confirm('حذف القسم هيمسح كل أصنافه. متأكد؟')) return true;
      BELAHMA.store.deleteCategory(d.catdel).then(() => {
        menu.categories = menu.categories.filter(c => c.id !== d.catdel);
        menu.items = menu.items.filter(i => i.cat !== d.catdel);
        sel = (menu.categories[0] || {}).id;
        api.closeModal(); api.toast('اتحذف'); api.renderView();
      }).catch(err => api.toast('فشل: ' + err.message));
      return true;
    }
    if (d.itemsave !== undefined) {
      const val = id => (document.getElementById(id) || {}).value || '';
      const existing = d.itemsave === '1' ? menu.items.find(x => x.id === d.editId) : null;
      const old = existing || null;
      const it = {
        id: old ? old.id : 'i' + Date.now().toString(36),
        cat: val('i_cat'), name_ar: val('i_name_ar'), name_en: val('i_name_en') || val('i_name_ar'),
        desc_ar: val('i_desc_ar'), desc_en: val('i_desc_en'),
        price: Number(val('i_price') || 0), old_price: val('i_old') ? Number(val('i_old')) : null,
        emoji: val('i_emoji') || '🍽️', badge: val('i_badge'),
        prep_time: val('i_prep') ? Number(val('i_prep')) : null,
        available: old ? old.available : true,
        position: old ? old.position : menu.items.filter(i => i.cat === val('i_cat')).length,
        image_url: state.__img !== undefined ? state.__img : (old ? old.image_url : null)
      };
      if (state.hueCol && document.getElementById('i_hue')) {
        const h = val('i_hue'); it.hue = h === '' ? null : Number(h);
      }
      if (!it.name_ar) { api.toast('الاسم مطلوب'); return true; }
      const sizes = readRows('#sizes', 'data-sz');
      const extras = readRows('#extras', 'data-ex');
      BELAHMA.store.saveItem(it).then(async saved => {
        await BELAHMA.store.saveSizes(saved.id, sizes);
        await BELAHMA.store.saveExtras(saved.id, extras);
        if (old) Object.assign(old, saved); else menu.items.push(saved);
        state.__img = undefined;
        api.closeModal(); api.toast('اتحفظ'); api.renderView();
      }).catch(err => api.toast('فشل: ' + err.message));
      return true;
    }
    if (d.itemdel) {
      if (!confirm('حذف الصنف نهائيًا؟')) return true;
      BELAHMA.store.deleteItem(d.itemdel).then(() => {
        menu.items = menu.items.filter(x => x.id !== d.itemdel);
        api.closeModal(); api.toast('اتحذف'); api.renderView();
      }).catch(err => api.toast('فشل: ' + err.message));
      return true;
    }
    if (d.szadd) {
      const host = document.getElementById('sizes');
      const i = host.querySelectorAll('.reqline').length;
      host.insertAdjacentHTML('beforeend', `<div class="reqline"><input data-sz="name_ar" placeholder="حجم جديد">
        <input data-sz="delta" inputmode="numeric" placeholder="0" style="flex:0 0 26%"><button class="icon" data-szdel="${i}">✕</button></div>`);
      return true;
    }
    if (d.exadd) {
      const host = document.getElementById('extras');
      const i = host.querySelectorAll('.reqline').length;
      host.insertAdjacentHTML('beforeend', `<div class="reqline"><input data-ex="name_ar" placeholder="إضافة جديدة">
        <input data-ex="price" inputmode="numeric" placeholder="0" style="flex:0 0 26%"><button class="icon" data-exdel="${i}">✕</button></div>`);
      return true;
    }
    if (d.szdel !== undefined || d.exdel !== undefined) { el.closest('.reqline').remove(); return true; }
    if (d.imgclear) { state.__img = null; el.closest('.up').querySelector('.prev').innerHTML = '🖼️'; return true; }
    return false;
  }

  /* ---------- رفع الصور داخل المودال ---------- */
  function after(host, state) {
    // المودال بره #view، فالليسنر لازم يكون على المستند مرة واحدة
    if (!BELAHMA.__imgHook) {
      BELAHMA.__imgHook = true;
      document.addEventListener('change', async e => {
        const f = e.target.closest && e.target.closest('#i_file');
        if (!f || !f.files || !f.files[0]) return;
        const st = BELAHMA.admin.state;
        try {
          BELAHMA.admin.toast('بنرفع الصورة…');
          const url = await BELAHMA.store.upload(f.files[0], 'items');
          st.__img = url;
          const prev = document.querySelector('#i_file').closest('.up').querySelector('.prev');
          prev.innerHTML = `<img src="${url}">`;
          BELAHMA.admin.toast('اترفعت — اضغط حفظ');
        } catch (err) { console.error(err); BELAHMA.admin.toast('الرفع فشل'); }
      });
    }

    // drag & drop للترتيب
    host.addEventListener('dragstart', e => {
      const li = e.target.closest('[data-drag]');
      if (!li) return;
      dragId = li;
      li.classList.add('drag');
      e.dataTransfer.effectAllowed = 'move';
    });
    host.addEventListener('dragend', () => { if (dragId) dragId.classList.remove('drag'); dragId = null; });
    host.addEventListener('dragover', e => {
      const li = e.target.closest('[data-drag]');
      if (!li || !dragId || li === dragId) return;
      e.preventDefault();
      const box = li.getBoundingClientRect();
      const afterEl = (e.clientY - box.top) > box.height / 2;
      li.parentNode.insertBefore(dragId, afterEl ? li.nextSibling : li);
    });
    host.addEventListener('drop', async e => {
      e.preventDefault();
      const list = e.target.closest('#catlist, #itemlist');
      if (!list) return;
      const kind = list.id === 'catlist' ? 'categories' : 'items';
      const ids = Array.from(list.querySelectorAll('[data-drag]')).map(x => x.dataset.id);
      try {
        for (let i = 0; i < ids.length; i++) {
          await BELAHMA.store.setPosition(kind, ids[i], i);
          const target = kind === 'categories'
            ? state.menu.categories.find(c => c.id === ids[i])
            : state.menu.items.find(it => it.id === ids[i]);
          if (target) target.position = i;
        }
        BELAHMA.admin.toast('الترتيب اتحدّث');
      } catch (err) { BELAHMA.admin.toast('الترتيب فشل'); }
    });
  }

  BELAHMA.adminMenu = { render, after, onClick, get sel() { return sel; } };
})();
