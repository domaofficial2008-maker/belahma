/* =====================================================================
   i18n — كل نصوص الواجهة عربي/إنجليزي. العربية أساسي.
   ===================================================================== */
window.BELAHMA = window.BELAHMA || {};
var BELAHMA = window.BELAHMA;

BELAHMA.i18n = (function () {
  const dict = {
    ar: {
      dir: 'rtl', lang: 'ar',
      loading: 'بنجهّز الفحم…',
      slogan: 'من عالم الفحم',
      explore: 'اتفرج على المنيو',
      menu: 'المنيو',
      search: 'دوّر على أكلة…',
      searchEmpty: 'مفيش حاجة بالاسم ده',
      cart: 'السلة',
      emptyCart: 'السلة فاضية لسه',
      open: 'مفتوح دلوقتي',
      closed: 'مقفول دلوقتي',
      closesAt: 'بيقفل {t}',
      opensAt: 'بيفتح {t}',
      items: '{n} صنف',
      available: 'متاح',
      soldOut: 'خلص النهاردة',
      add: 'أضف',
      added: 'اتضاف للسلة',
      qty: 'الكمية',
      bestSeller: 'الأكثر طلبًا',
      isNew: 'جديد',
      special: 'طبق الشيف',
      offer: 'عرض',
      size: 'الحجم',
      extras: 'إضافات',
      notes: 'ملاحظات',
      notesPlaceholder: 'مثلاً: من غير شطة، زيادة أرز…',
      yourName: 'اسمك',
      yourNameHint: 'الاسم اللي هننده عليك بيه',
      yourPhone: 'رقم التليفون',
      contactHint: 'محتاجين اسمك ورقمك عشان المطبخ يوصلك لو فيه أي حاجة في الطلب.',
      nameRequired: 'اكتب اسمك الأول (حرفين على الأقل)',
      phoneInvalid: 'رقم التليفون مش صح — اكتب رقم موبايل مصري زي 01012345678',
      subtotal: 'المجموع',
      delivery: 'التوصيل',
      total: 'الإجمالي',
      table: 'ترابيزة',
      takeaway: 'تيك أواي',
      sendOrder: 'ابعت الطلب',
      sending: 'بنبعت…',
      orderSent: 'طلبك وصل للمطبخ',
      orderSentBody: 'هنبدأ نحضّره حالاً. رقم طلبك',
      done: 'تمام',
      close: 'اقفل',
      off: 'مفيش اتصال — منيو محفوظ',
      retry: 'جرّب تاني',
      orderFailed: 'الطلب مابعتش. اتأكد من النت وجرّب تاني.',
      closedOrder: 'المطعم مقفول دلوقتي — بنستقبل الطلبات من {t}',
      egp: 'ج.م',
      from: 'يبدأ من',
      discount: 'خصم {n}%',
      prepTime: '{n} دقيقة',
      kcal: '{n} كالوري',
      langSwitch: 'EN',
      navHome: 'الرئيسية',
      navMenu: 'المنيو',
      navLocation: 'موقعنا',
      navContact: 'كلمنا',
      navHours: 'المواعيد',
      orderNow: 'اطلب دلوقتي',
      heroT1: 'أصل الطعم...',
      heroT2: 'من دنيا الفحم.',
      heroAlt: 'THE ART OF FIRE. THE TASTE OF BELAHMA.',
      scrollDown: 'انزل للمنيو',
      openMap: 'افتح الخريطة',
      replayIntro: 'شاهد المقدمة',
      notSet: 'مش متسجل',
      waChat: 'واتساب',
      pickFirst: 'اختار أكلة من المنيو الأول',
      backToMenu: 'رجوع للمنيو',
      reduceMotion: 'تقليل الحركة'
    },
    en: {
      dir: 'ltr', lang: 'en',
      loading: 'Warming the charcoal…',
      slogan: 'From the World of Charcoal',
      explore: 'Explore our menu',
      menu: 'Menu',
      search: 'Search the menu…',
      searchEmpty: 'Nothing matches that',
      cart: 'Cart',
      emptyCart: 'Your cart is empty',
      open: 'Open now',
      closed: 'Closed now',
      closesAt: 'Closes {t}',
      opensAt: 'Opens {t}',
      items: '{n} items',
      available: 'Available',
      soldOut: 'Sold out today',
      add: 'Add',
      added: 'Added to cart',
      qty: 'Qty',
      bestSeller: 'Best seller',
      isNew: 'New',
      special: "Chef's pick",
      offer: 'Offer',
      size: 'Size',
      extras: 'Extras',
      notes: 'Notes',
      notesPlaceholder: 'e.g. no chili, extra rice…',
      yourName: 'Your name',
      yourNameHint: 'What we should call you',
      yourPhone: 'Phone number',
      contactHint: 'We need your name and number so the kitchen can reach you about the order.',
      nameRequired: 'Type your name first (at least 2 letters)',
      phoneInvalid: 'That phone number looks wrong — use an Egyptian mobile like 01012345678',
      subtotal: 'Subtotal',
      delivery: 'Delivery',
      total: 'Total',
      table: 'Table',
      takeaway: 'Takeaway',
      sendOrder: 'Send order',
      sending: 'Sending…',
      orderSent: 'Your order reached the kitchen',
      orderSentBody: 'We are on it. Your order number is',
      done: 'Done',
      close: 'Close',
      off: 'Offline — saved menu',
      retry: 'Retry',
      orderFailed: "The order didn't send. Check your connection and try again.",
      closedOrder: 'We are closed right now — we take orders from {t}',
      egp: 'EGP',
      from: 'From',
      discount: '{n}% off',
      prepTime: '{n} min',
      kcal: '{n} kcal',
      langSwitch: 'ع',
      navHome: 'Home',
      navMenu: 'Menu',
      navLocation: 'Location',
      navContact: 'Contact',
      navHours: 'Hours',
      orderNow: 'Order now',
      heroT1: 'THE ART OF FIRE.',
      heroT2: 'THE TASTE OF BELAHMA.',
      heroAlt: 'أصل الطعم... من دنيا الفحم.',
      scrollDown: 'Scroll to the menu',
      openMap: 'Open the map',
      replayIntro: 'Replay the intro',
      notSet: 'Not set',
      waChat: 'WhatsApp',
      pickFirst: 'Pick something from the menu first',
      backToMenu: 'Back to menu',
      reduceMotion: 'Reduce motion'
    }
  };
  let lang = localStorage.getItem('belahma.lang') || BELAHMA.config.defaultLang;
  if (!dict[lang]) lang = 'ar';
  const subs = new Set();

  function t(key, vars) {
    let s = (dict[lang] && dict[lang][key]) || (dict.ar[key]) || key;
    if (vars) Object.keys(vars).forEach(k => { s = s.replace('{' + k + '}', vars[k]); });
    return s;
  }
  function set(next) {
    if (!dict[next]) return;
    lang = next;
    try { localStorage.setItem('belahma.lang', next); } catch (e) {}
    apply();
    subs.forEach(fn => { try { fn(lang); } catch (e) {} });
  }
  function apply() {
    const d = dict[lang];
    document.documentElement.lang = d.lang;
    document.documentElement.dir = d.dir;
  }
  function pick(obj, base) { return obj ? (obj[base + '_' + lang] || obj[base + '_ar'] || obj[base + '_en'] || '') : ''; }

  return { t, set, apply, pick, get lang() { return lang; }, get other() { return lang === 'ar' ? 'en' : 'ar'; },
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); } };
})();
