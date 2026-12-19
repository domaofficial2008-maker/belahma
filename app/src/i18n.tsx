import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export type Lang = 'ar' | 'en'

type Dict = Record<string, string>

const ar: Dict = {
  skipIntro: 'تخطي المقدمة',
  soundOn: 'تشغيل الصوت',
  soundOff: 'كتم الصوت',
  orderNow: 'اطلب دلوقتي',
  seeMenu: 'اكتشف المنيو',
  beat1a: 'كل حكاية ليها نار...',
  beat1b: 'وحكايتنا بتبدأ من الفحم.',
  beat2: 'من قلب الفحم...',
  beat3: 'طعم الفحم... على أصوله.',
  beat4: 'من دنيا الفحم',
  beat4b: 'FROM THE WORLD OF CHARCOAL.',
  beat5: 'أهلاً بيك في بلحمة',
  beat5b: 'الجوع ليه عنوان... وإحنا عنوانه.',
  tagline: 'من دنيا الفحم',
  heroLine: 'الطعم اللي معمول على نار أصوله.',
  notConfigured: 'غير محدد',
  langLabel: 'English',
  loading: 'بنجهّز الفحم…',
  scrollHint: 'انزل لتحت',
  contact: 'تواصل معانا',
  whatsapp: 'واتساب',
  call: 'اتصل بينا',
  address: 'العنوان',
  hours: 'المواعيد',
  noContact: 'لسه محتاجين رقم المطعم من الإدارة',
  menuLoading: 'بنجيب المنيو…',
  menuError: 'المنيو مش متاح دلوقتي',
  retry: 'جرّب تاني',
  items: 'صنف',
  from: 'من',
  notSetShort: 'غير محدد',
}

const en: Dict = {
  skipIntro: 'Skip intro',
  soundOn: 'Sound on',
  soundOff: 'Sound off',
  orderNow: 'Order now',
  seeMenu: 'See the menu',
  beat1a: 'Every story has a fire...',
  beat1b: 'Ours starts with the charcoal.',
  beat2: 'From the heart of the coals...',
  beat3: 'The taste of real charcoal.',
  tagline: 'From the World of Charcoal',
  heroLine: 'Made over a real fire, the way it should be.',
  notConfigured: 'Not configured',
  langLabel: 'العربية',
  loading: 'Lighting the coals…',
  scrollHint: 'Scroll',
  contact: 'Contact',
  whatsapp: 'WhatsApp',
  call: 'Call us',
  address: 'Address',
  hours: 'Hours',
  noContact: 'The restaurant number has not been supplied yet',
  menuLoading: 'Loading the menu…',
  menuError: 'The menu is unavailable right now',
  retry: 'Try again',
  items: 'items',
  from: 'from',
  notSetShort: 'not set',
}

const DICTS: Record<Lang, Dict> = { ar, en }
const KEY = 'belahma.lang'

type Ctx = { lang: Lang; dir: 'rtl' | 'ltr'; t: (k: string) => string; setLang: (l: Lang) => void; toggle: () => void }

const I18nCtx = createContext<Ctx | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    try {
      const saved = localStorage.getItem(KEY)
      if (saved === 'ar' || saved === 'en') return saved
    } catch { /* storage blocked */ }
    return 'ar'
  })

  const dir = lang === 'ar' ? 'rtl' : 'ltr'

  useEffect(() => {
    const html = document.documentElement
    html.lang = lang
    html.dir = dir
    try { localStorage.setItem(KEY, lang) } catch { /* ignore */ }
  }, [lang, dir])

  const value = useMemo<Ctx>(() => ({
    lang,
    dir,
    t: (k: string) => DICTS[lang][k] ?? DICTS.ar[k] ?? k,
    setLang: setLangState,
    toggle: () => setLangState(l => (l === 'ar' ? 'en' : 'ar')),
  }), [lang, dir])

  return <I18nCtx.Provider value={value}>{children}</I18nCtx.Provider>
}

export function useI18n(): Ctx {
  const ctx = useContext(I18nCtx)
  if (!ctx) throw new Error('useI18n outside provider')
  return ctx
}
