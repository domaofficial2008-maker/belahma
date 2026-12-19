/* =====================================================================
   admin-qr.js — QR لكل ترابيزة: توليد، ألوان، تنزيل PNG و SVG، طباعة،
   وحفظ القائمة في جدول qr_codes.
   ===================================================================== */
window.BELAHMA = window.BELAHMA || {};
var BELAHMA = window.BELAHMA;

(function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const baseUrl = () => {
    const s = (BELAHMA.admin.state.menu || {}).settings || {};
    if (s.menu_url) return s.menu_url.replace(/#.*$/, '').replace(/\?.*$/, '');
    return location.href.replace(/admin\.html.*$/, '').replace(/#.*$/, '') + 'index.html';
  };
  const urlFor = (n) => baseUrl() + '?t=' + encodeURIComponent(n);

  function render(state) {
    const d = state.qr || (state.qr = { table: '1', color: '#08070a', bg: '#ffffff', size: 320 });
    return `<div class="pad">
      <div class="qrwrap">
        <div class="card">
          <h3>🔳 توليد QR لترابيزة</h3>
          <div class="three">
            <div class="field"><label>رقم الترابيزة</label><input id="qr_table" value="${esc(d.table)}" inputmode="numeric"></div>
            <div class="field"><label>لون الكود</label><input id="qr_color" type="color" value="${esc(d.color)}"></div>
            <div class="field"><label>الخلفية</label><input id="qr_bg" type="color" value="${esc(d.bg)}"></div>
          </div>
          <div class="field"><label>المقاس (بكسل)</label>
            <select id="qr_size">${[260, 320, 420, 600].map(v => `<option value="${v}" ${d.size === v ? 'selected' : ''}>${v}×${v}</option>`).join('')}</select></div>
          <div class="qrbox" id="qrbox"><canvas id="qrc"></canvas></div>
          <div class="qr-meta" id="qrmeta">${esc(urlFor(d.table))}</div>
          <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">
            <button class="btn sm" data-act="qrpng">تنزيل PNG</button>
            <button class="btn sm line" data-act="qrsvg">تنزيل SVG</button>
            <button class="btn sm line" data-act="qrprint">طباعة</button>
            <button class="btn sm gold" data-act="qrsave">حفظ الترابيزة</button>
          </div>
          <div class="muted-note">اطبع الورقة وحطها على الترابيزة: الزبون بيفتح المنيو ورقم الترابيزة بيتسجل لوحده في الطلب.</div>
        </div>

        <div class="card">
          <h3>ترابيزات محفوظة</h3>
          <div class="list" id="qrlist">
            ${(state.qrList || []).length ? state.qrList.map(q => `<div class="li">
              <span class="icon">${esc(q.table)}</span>
              <div style="min-width:0"><div class="nm">ترابيزة ${esc(q.table)}</div>
                <div class="sub" style="overflow:hidden;text-overflow:ellipsis">${esc(q.url)}</div></div>
              <div class="sp">
                <button class="icon" data-qrload="${esc(q.table)}">↻</button>
                <button class="icon" data-qrdel="${esc(q.id)}">🗑️</button>
              </div></div>`).join('') : `<div class="empty" style="padding:16px">مفيش ترابيزات محفوظة</div>`}
          </div>
        </div>
      </div>
    </div>`;
  }

  function paint(state) {
    const d = state.qr;
    const cv = document.getElementById('qrc'); if (!cv) return;
    BELAHMA.qr.draw(cv, urlFor(d.table), { ec: 'M', px: Number(d.size) || 320, dark: d.color, light: d.bg, quiet: 3 });
    const meta = document.getElementById('qrmeta'); if (meta) meta.textContent = urlFor(d.table);
  }

  function after(host, state) {
    paint(state);
    host.addEventListener('input', e => {
      const t = e.target;
      if (t.id === 'qr_table') { state.qr.table = t.value || '1'; paint(state); }
      if (t.id === 'qr_color') { state.qr.color = t.value; paint(state); }
      if (t.id === 'qr_bg') { state.qr.bg = t.value; paint(state); }
      if (t.id === 'qr_size') { state.qr.size = Number(t.value); paint(state); }
    });
  }

  function download(name, href) {
    const a = document.createElement('a');
    a.href = href; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
  }

  function svgText(state) {
    const cv = document.getElementById('qrc');
    const q = BELAHMA.qr.build(urlFor(state.qr.table), { ec: 'M' });
    const quiet = 3, dim = q.size + quiet * 2;
    let rects = '';
    for (let r = 0; r < q.size; r++) for (let c = 0; c < q.size; c++) {
      if (q.modules[r][c]) rects += `<rect x="${c + quiet}" y="${r + quiet}" width="1" height="1"/>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" width="512" height="512" shape-rendering="crispEdges">
      <rect width="${dim}" height="${dim}" fill="${state.qr.bg}"/>
      <g fill="${state.qr.color}">${rects}</g></svg>`;
  }

  function onClick(e, state, api) {
    const el = e.target.closest('[data-act],[data-qrload],[data-qrdel]');
    if (!el) return false;
    const d = el.dataset;
    if (d.act === 'qrpng') {
      const cv = document.getElementById('qrc');
      download('belahma-table-' + state.qr.table + '.png', cv.toDataURL('image/png'));
      return true;
    }
    if (d.act === 'qrsvg') {
      const blob = new Blob([svgText(state)], { type: 'image/svg+xml' });
      download('belahma-table-' + state.qr.table + '.svg', URL.createObjectURL(blob));
      return true;
    }
    if (d.act === 'qrprint') {
      const cv = document.getElementById('qrc');
      const w = window.open('', '_blank');
      w.document.write(`<html dir="rtl"><head><title>QR ترابيزة ${esc(state.qr.table)}</title>
        <style>body{font-family:sans-serif;display:grid;place-items:center;height:100vh;margin:0;text-align:center}
        h1{font-size:26px;margin:8px 0}h2{font-size:16px;color:#666;font-weight:400}</style></head>
        <body><div><h1>بلحمة · بلحمة</h1><h2>امسح الكود واطلب من موبايلك</h2>
        <img src="${cv.toDataURL('image/png')}" style="width:320px">
        <h1>ترابيزة ${esc(state.qr.table)}</h1></div></body></html>`);
      w.document.close(); setTimeout(() => w.print(), 400);
      return true;
    }
    if (d.act === 'qrsave') {
      BELAHMA.store.saveQr({ table: state.qr.table, url: urlFor(state.qr.table), color: state.qr.color, bg: state.qr.bg })
        .then(async () => { state.qrList = await BELAHMA.store.listQr(); api.toast('اتحفظت'); api.renderView(); })
        .catch(err => api.toast('فشل: ' + err.message));
      return true;
    }
    if (d.qrload) { state.qr.table = d.qrload; api.renderView(); return true; }
    if (d.qrdel) {
      BELAHMA.store.deleteQr(d.qrdel).then(async () => {
        state.qrList = await BELAHMA.store.listQr(); api.toast('اتمسحت'); api.renderView();
      }).catch(err => api.toast('فشل: ' + err.message));
      return true;
    }
    return false;
  }

  BELAHMA.adminQr = { render, after, onClick, paint };
})();
