/* =====================================================================
   QR — مُولّد QR أوفلاين بالكامل (byte mode، من غير أي مكتبة).
   BELAHMA.qr.build(text, opts) → {size, modules, version, mask}
   BELAHMA.qr.draw(canvas, text, opts) → بيرسم على canvas
   ===================================================================== */
window.BELAHMA = window.BELAHMA || {};
var BELAHMA = window.BELAHMA;

BELAHMA.qr = (function () {

  const TOT = [0,26,44,70,100,134,172,196,242,292,346,404,466,532,581,655,733,815,901,991,1085,1156,1258,1364,1474,1588,1706,1828,1921,2051,2185,2323,2465,2611,2761,2876,3034,3196,3362,3532,3706];
  const BLK = [1,1,1,1,1,1,1,1,1,1,2,2,1,2,2,4,1,2,4,4,2,4,4,4,2,4,6,5,2,4,6,6,2,5,8,8,4,5,8,8,4,5,8,11,4,8,10,11,4,9,12,16,4,9,16,16,6,10,12,18,6,10,17,16,6,11,16,19,6,13,18,21,7,14,21,25,8,16,20,25,8,17,23,25,9,17,23,34,9,18,25,30,10,20,27,32,12,21,29,35,12,23,34,37,12,25,34,40,13,26,35,42,14,28,38,45,15,29,40,48,16,31,43,51,17,33,45,54,18,35,48,57,19,37,51,60,19,38,53,63,20,40,56,66,21,43,59,70,22,45,62,74,24,47,65,77,25,49,68,81];
  const ECW = [7,10,13,17,10,16,22,28,15,26,36,44,20,36,52,64,26,48,72,88,36,64,96,112,40,72,108,130,48,88,132,156,60,110,160,192,72,130,192,224,80,150,224,264,96,176,260,308,104,198,288,352,120,216,320,384,132,240,360,432,144,280,408,480,168,308,448,532,180,338,504,588,196,364,546,650,224,416,600,700,224,442,644,750,252,476,690,816,270,504,750,900,300,560,810,960,312,588,870,1050,336,644,952,1110,360,700,1020,1200,390,728,1050,1260,420,784,1140,1350,450,812,1200,1440,480,868,1290,1530,510,924,1350,1620,540,980,1440,1710,570,1036,1530,1800,570,1064,1590,1890,600,1120,1680,1980,630,1204,1770,2100,660,1260,1860,2220,720,1316,1950,2310,750,1372,2040,2430];

  const EXP = new Array(512), LOG = new Array(256);
  (function () { let x = 1; for (let i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; } for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255]; })();
  const mul = (a, b) => (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]];

  function genPoly(deg) {
    let p = [1];
    for (let i = 0; i < deg; i++) {
      const r = new Array(p.length + 1).fill(0);
      for (let j = 0; j < p.length; j++) { r[j] ^= p[j]; r[j + 1] ^= mul(p[j], EXP[i]); }
      p = r;
    }
    return p;
  }
  function rsRemainder(data, deg) {
    const g = genPoly(deg), res = data.concat(new Array(deg).fill(0));
    for (let i = 0; i < data.length; i++) {
      const f = res[i]; if (!f) continue;
      for (let j = 0; j < g.length; j++) res[i + j] ^= mul(g[j], f);
    }
    return res.slice(data.length);
  }
  const bchDigit = v => { let d = 0; while (v) { d++; v >>>= 1; } return d; };

  const MASKS = [
    (r, c) => (r + c) % 2 === 0,
    (r) => r % 2 === 0,
    (r, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => ((Math.floor(r / 2) + Math.floor(c / 3)) % 2) === 0,
    (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
    (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0
  ];

  function alignPos(v) {
    if (v === 1) return [];
    const n = Math.floor(v / 7) + 2, size = v * 4 + 17;
    const step = Math.ceil((size - 13) / (2 * n - 2)) * 2;
    const pos = [size - 7];
    for (let i = 1; i < n - 1; i++) pos[i] = pos[i - 1] - step;
    pos.push(6);
    return pos.reverse();
  }

  function build(text, opts) {
    opts = opts || {};
    const lvl = opts.ecLevel == null ? 1 : opts.ecLevel;      // 0 L, 1 M, 2 Q, 3 H
    const bytes = new TextEncoder().encode(text);
    let version = opts.version || 0;
    const needBits = v => 4 + (v < 10 ? 8 : 16) + bytes.length * 8;
    if (!version) {
      for (let v = 1; v <= 40; v++) {
        const idx = (v - 1) * 4 + lvl, cap = (TOT[v] - ECW[idx]) * 8;
        if (needBits(v) <= cap) { version = v; break; }
      }
    }
    const idx = (version - 1) * 4 + lvl, numBlocks = BLK[idx];
    const ecPer = ECW[idx] / numBlocks;               // table holds TOTAL ec codewords per version
    const dataCw = TOT[version] - ECW[idx];

    const bits = [];
    const put = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
    put(4, 4); put(bytes.length, version < 10 ? 8 : 16);
    for (const b of bytes) put(b, 8);
    const cap = dataCw * 8;
    for (let i = 0; i < Math.min(4, Math.max(0, cap - bits.length)); i++) bits.push(0);
    while (bits.length % 8) bits.push(0);
    const dcw = [];
    for (let i = 0; i < bits.length; i += 8) { let b = 0; for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j]; dcw.push(b); }
    let pad = 0;
    while (dcw.length < dataCw) dcw.push((pad++ % 2) ? 0x11 : 0xEC);

    const shortCount = numBlocks - (dataCw % numBlocks);
    const shortLen = Math.floor(dataCw / numBlocks);
    const blocks = []; let p = 0;
    for (let i = 0; i < numBlocks; i++) {
      const len = shortLen + (i < shortCount ? 0 : 1);
      const d = dcw.slice(p, p + len); p += len;
      blocks.push({ d, e: rsRemainder(d, ecPer) });
    }
    const cw = [];
    for (let i = 0; i <= shortLen; i++) for (const b of blocks) if (i < b.d.length) cw.push(b.d[i]);
    for (let i = 0; i < ecPer; i++) for (const b of blocks) cw.push(b.e[i]);

    const size = version * 4 + 17;
    const grid = [], func = [];
    for (let i = 0; i < size; i++) { grid.push(new Array(size).fill(0)); func.push(new Array(size).fill(false)); }
    const set = (r, c, v) => { if (r < 0 || c < 0 || r >= size || c >= size) return; grid[r][c] = v; func[r][c] = true; };

    const finder = (r0, c0) => {
      for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
        const ring = (r >= 0 && r <= 6 && (c === 0 || c === 6)) || (c >= 0 && c <= 6 && (r === 0 || r === 6)) || (r >= 2 && r <= 4 && c >= 2 && c <= 4);
        set(r0 + r, c0 + c, ring ? 1 : 0);
      }
    };
    finder(0, 0); finder(0, size - 7); finder(size - 7, 0);
    const ap = alignPos(version);
    for (let i = 0; i < ap.length; i++) for (let j = 0; j < ap.length; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === ap.length - 1) || (i === ap.length - 1 && j === 0)) continue;
      const cr = ap[i], cc = ap[j];
      for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) {
        const v = (Math.abs(r) === 2 || Math.abs(c) === 2) ? 1 : (Math.abs(r) === 1 || Math.abs(c) === 1) ? 0 : 1;
        set(cr + r, cc + c, v);
      }
    }
    for (let i = 8; i < size - 8; i++) { const v = i % 2 === 0 ? 1 : 0; set(6, i, v); set(i, 6, v); }
    set(size - 8, 8, 1);
    // reserve format + version areas
    for (let i = 0; i < 9; i++) { if (!func[8][i]) set(8, i, 0); if (!func[i][8]) set(i, 8, 0); }
    for (let i = 0; i < 8; i++) { set(8, size - 1 - i, 0); set(size - 1 - i, 8, 0); }
    if (version >= 7) {
      for (let i = 0; i < 18; i++) { set(Math.floor(i / 3), i % 3 + size - 11, 0); set(i % 3 + size - 11, Math.floor(i / 3), 0); }
    }

    // place data (unmasked)
    const dataBits = [];
    for (const b of cw) for (let i = 7; i >= 0; i--) dataBits.push((b >>> i) & 1);
    let inc = -1, row = size - 1, bi = 0;
    for (let col = size - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (;;) {
        for (let c = 0; c < 2; c++) {
          const cc = col - c;
          if (func[row][cc]) continue;
          grid[row][cc] = bi < dataBits.length ? dataBits[bi] : 0;
          bi++;
        }
        row += inc;
        if (row < 0 || row >= size) { row -= inc; inc = -inc; break; }
      }
    }

    function formatBits(mask) {
      const ecBits = [1, 0, 3, 2][lvl];
      const d = (ecBits << 3) | mask;
      let v = d << 10;
      while (bchDigit(v) - bchDigit(0x537) >= 0) v ^= 0x537 << (bchDigit(v) - bchDigit(0x537));
      return ((d << 10) | v) ^ 0x5412;
    }
    function writeFormat(g, mask) {
      const f = formatBits(mask);
      for (let i = 0; i < 15; i++) {
        const bit = (f >> i) & 1;
        if (i < 6) g[i][8] = bit; else if (i < 8) g[i + 1][8] = bit; else g[size - 15 + i][8] = bit;
        if (i < 8) g[8][size - 1 - i] = bit; else if (i < 9) g[8][15 - i] = bit; else g[8][14 - i] = bit;
      }
      g[size - 8][8] = 1;
    }
    function writeVersion(g) {
      if (version < 7) return;
      let v = version << 12;
      while (bchDigit(v) - bchDigit(0x1F25) >= 0) v ^= 0x1F25 << (bchDigit(v) - bchDigit(0x1F25));
      const vb = (version << 12) | v;
      for (let i = 0; i < 18; i++) {
        const bit = (vb >> i) & 1;
        g[Math.floor(i / 3)][i % 3 + size - 11] = bit;
        g[i % 3 + size - 11][Math.floor(i / 3)] = bit;
      }
    }
    function maskCopy(mask) {
      const g = grid.map(r => r.slice());
      for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (!func[r][c] && MASKS[mask](r, c)) g[r][c] ^= 1;
      writeFormat(g, mask); writeVersion(g);
      return g;
    }
    function penalty(g) {
      let s = 0;
      const line = arr => {
        let run = 1;
        for (let i = 1; i < arr.length; i++) {
          if (arr[i] === arr[i - 1]) { run++; if (run === 5) s += 3; else if (run > 5) s += 1; }
          else run = 1;
        }
        for (let i = 0; i + 10 < arr.length; i++) {
          const w = arr.slice(i, i + 11).join('');
          if (w === '10111010000' || w === '00001011101') s += 40;
        }
      };
      for (let r = 0; r < size; r++) { line(g[r]); line(g.map(row2 => row2[r])); }
      for (let r = 0; r < size - 1; r++) for (let c = 0; c < size - 1; c++) {
        const v = g[r][c]; if (v === g[r][c + 1] && v === g[r + 1][c] && v === g[r + 1][c + 1]) s += 3;
      }
      let dark = 0; for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) dark += g[r][c];
      s += 10 * Math.floor(Math.abs(dark * 100 / (size * size) - 50) / 5);
      return s;
    }

    let best = null, bestScore = Infinity, bestMask = 0;
    if (opts.mask != null) { best = maskCopy(opts.mask); bestMask = opts.mask; }
    else {
      for (let k = 0; k < 8; k++) {
        const g = maskCopy(k), sc = penalty(g);
        if (sc < bestScore) { bestScore = sc; best = g; bestMask = k; }
      }
    }
    return { size, modules: best, version, mask: bestMask, ecLevel: lvl };
  }

  function draw(canvas, text, opts) {
    opts = opts || {};
    const q = build(text, opts);
    const quiet = opts.quiet == null ? 4 : opts.quiet;
    const scale = Math.max(1, Math.floor((opts.px || 260) / (q.size + quiet * 2)));
    const dim = (q.size + quiet * 2) * scale;
    canvas.width = dim; canvas.height = dim;
    canvas.style.width = dim + 'px'; canvas.style.height = dim + 'px';
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = opts.light || '#ffffff';
    ctx.fillRect(0, 0, dim, dim);
    ctx.fillStyle = opts.dark || '#0b0a10';
    for (let r = 0; r < q.size; r++) for (let c = 0; c < q.size; c++)
      if (q.modules[r][c]) ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
    return q;
  }

  return { build, draw };
})();
