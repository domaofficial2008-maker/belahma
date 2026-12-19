import { useI18n } from '../i18n'
import { BRAND } from '../config'

export function Header() {
  const { t, lang, toggle } = useI18n()
  return (
    <header className="site-header">
      <a className="brand-mark" href="#top">
        <span className="brand-name">{lang === 'ar' ? BRAND.ar : BRAND.en}</span>
        <span className="brand-tag">{lang === 'ar' ? BRAND.taglineAr : BRAND.taglineEn}</span>
      </a>
      <nav className="site-nav" aria-label="sections">
        <a href="#menu">{lang === 'ar' ? 'المنيو' : 'Menu'}</a>
        <a href="#contact">{t('contact')}</a>
      </nav>
      <div className="header-actions">
        <button type="button" className="lang-btn" onClick={toggle} aria-label={t('langLabel')}>
          {t('langLabel')}
        </button>
      </div>
    </header>
  )
}
