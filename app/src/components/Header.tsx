import { useEffect, useState } from 'react'
import { useI18n } from '../i18n'
import { BRAND } from '../config'
import * as sound from '../lib/sound'

export function Header() {
  const { t, lang, toggle } = useI18n()
  const [soundOn, setSoundOn] = useState(false)
  const toggleSound = () => {
    if (sound.isPlaying()) { sound.stop(); setSoundOn(false) }
    else { sound.start(); setSoundOn(true) }
  }
  useEffect(() => () => sound.stop(), [])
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
        <button
          type="button"
          className="icon-btn"
          aria-pressed={soundOn}
          aria-label={soundOn ? t('soundOff') : t('soundOn')}
          title={soundOn ? t('soundOff') : t('soundOn')}
          onClick={toggleSound}
        >
          <span aria-hidden="true">{soundOn ? '◉' : '◌'}</span>
        </button>
        <button type="button" className="lang-btn" onClick={toggle} aria-label={t('langLabel')}>
          {t('langLabel')}
        </button>
      </div>
    </header>
  )
}
