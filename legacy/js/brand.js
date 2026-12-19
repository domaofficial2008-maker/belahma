/* =====================================================================
   brand.js — الهوية: الشعار (الختم) بنسختين — مسطّح بلون واحد ومعدني.
   الشعار: سداسي الفحم (شكل الفحمة) بقفص مزدوج، جوّاه لهب، وفي قلب اللهب
   جمرة فيروزية. شغّال بلون واحد (النسخة المسطّحة) وعند 16px.
   ===================================================================== */
window.BELAHMA = window.BELAHMA || {};
var BELAHMA = window.BELAHMA;

BELAHMA.brand = (function () {
  let seq = 0;

  const HEX_OUT = 'M80 14 L137.2 47 L137.2 113 L80 146 L22.8 113 L22.8 47 Z';
  const HEX_IN = 'M80 23.5 L128.9 51.5 L128.9 108.5 L80 136.5 L31.1 108.5 L31.1 51.5 Z';
  const FLAME = 'M80 38 C80 38 103 66 103 88 C103 104 93 114 80 118 C67 114 57 104 57 88 C57 66 80 38 80 38 Z';
  const HOLE = 'M80 79.5 a8.5 8.5 0 1 0 0 17 a8.5 8.5 0 1 0 0 -17 Z';

  /* الشعار المسطّح: fill=currentColor — بيتلوّن مع أي لون */
  function flat(o) {
    o = o || {};
    const size = o.size ? ` width="${o.size}" height="${o.size}"` : '';
    const cls = o.className ? ` class="${o.className}"` : '';
    const a11y = o.label ? ` role="img" aria-label="${o.label}"` : ' aria-hidden="true" focusable="false"';
    return `<svg${cls}${size} viewBox="0 0 160 160" fill="none"${a11y}>
<path d="${HEX_OUT}" stroke="currentColor" stroke-width="4.6" stroke-linejoin="round"/>
<path d="${HEX_IN}" stroke="currentColor" stroke-width="1.7" opacity=".45" stroke-linejoin="round"/>
<path fill-rule="evenodd" fill="currentColor" d="${FLAME} ${HOLE}"/>
</svg>`;
  }

  /* الشعار المعدني: برونز/شامبانيا + جمرة فيروزية في القلب */
  function metal(o) {
    o = o || {};
    const id = 'bm' + (++seq);
    const size = o.size ? ` width="${o.size}" height="${o.size}"` : '';
    const cls = o.className ? ` class="${o.className}"` : '';
    const a11y = o.label ? ` role="img" aria-label="${o.label}"` : ' aria-hidden="true" focusable="false"';
    return `<svg${cls}${size} viewBox="0 0 160 160" fill="none"${a11y}>
<defs>
<linearGradient id="${id}r" x1="26" y1="8" x2="134" y2="152" gradientUnits="userSpaceOnUse">
<stop offset="0" stop-color="#FBEFD6"/><stop offset=".22" stop-color="#D3AB6C"/>
<stop offset=".44" stop-color="#8A5F2A"/><stop offset=".63" stop-color="#E7CFA0"/>
<stop offset=".82" stop-color="#9C7136"/><stop offset="1" stop-color="#6B4A1F"/>
</linearGradient>
<linearGradient id="${id}f" x1="80" y1="36" x2="80" y2="120" gradientUnits="userSpaceOnUse">
<stop offset="0" stop-color="#FDF3DC"/><stop offset=".38" stop-color="#EBCB94"/>
<stop offset=".78" stop-color="#C08C42"/><stop offset="1" stop-color="#8A5F2A"/>
</linearGradient>
<radialGradient id="${id}e" cx="80" cy="88" r="13" gradientUnits="userSpaceOnUse">
<stop offset="0" stop-color="#B6FFF9"/><stop offset=".5" stop-color="#16C6BE"/><stop offset="1" stop-color="#0B6E69"/>
</radialGradient>
<linearGradient id="${id}s" x1="34" y1="18" x2="86" y2="60" gradientUnits="userSpaceOnUse">
<stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
</linearGradient>
</defs>
<path d="${HEX_OUT}" stroke="url(#${id}r)" stroke-width="5" stroke-linejoin="round"/>
<path d="${HEX_IN}" stroke="url(#${id}r)" stroke-width="1.8" opacity=".55" stroke-linejoin="round"/>
<path d="${FLAME}" fill="url(#${id}f)"/>
<path d="${FLAME}" fill="url(#${id}s)" opacity=".35"/>
<circle cx="80" cy="88" r="8.6" fill="url(#${id}e)"/>
<circle cx="80" cy="88" r="8.6" fill="none" stroke="#0A3B39" stroke-width=".8" opacity=".5"/>
</svg>`;
  }

  function emblem(o) { return (o && o.metal) ? metal(o) : flat(o); }

  return { emblem, flat, metal, HEX_OUT, HEX_IN, FLAME };
})();
