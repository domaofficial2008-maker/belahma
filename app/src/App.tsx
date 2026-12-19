import { useI18n } from './i18n'
import { Header } from './components/Header'
import { Hero } from './components/Hero'
import { MenuList } from './components/MenuList'
import { OWNER, isConfigured, telLink, waLink } from './config'

export default function App() {
  const { t, lang } = useI18n()
  const wa = waLink(lang === 'ar' ? 'أهلاً بلحمة، عايز أطلب' : 'Hello Belahma, I would like to order')
  const tel = telLink()

  return (
    <div id="top">
      <a className="skip-link" href="#menu">{lang === 'ar' ? 'روح للمنيو' : 'Skip to the menu'}</a>
      <Header />
      <main>
        <Hero />
        <section id="menu" className="section" aria-labelledby="menu-title">
          <div className="section-head">
            <h2 id="menu-title">{lang === 'ar' ? 'اختار اللي نفسك فيه' : 'Pick what you fancy'}</h2>
          </div>
          <MenuList />
        </section>
        <section id="contact" className="section" aria-labelledby="contact-title">
          <div className="section-head">
            <h2 id="contact-title">{t('contact')}</h2>
          </div>
          <ul className="contact-list">
            <li>
              <span>{t('whatsapp')}</span>
              {wa ? <a href={wa} target="_blank" rel="noopener">{t('whatsapp')}</a> : <em>{t('notConfigured')}</em>}
            </li>
            <li>
              <span>{t('call')}</span>
              {tel ? <a href={tel} dir="ltr">{OWNER.phone}</a> : <em>{t('notConfigured')}</em>}
            </li>
            <li>
              <span>{t('address')}</span>
              {isConfigured(OWNER.addressAr) ? <b>{lang === 'ar' ? OWNER.addressAr : OWNER.addressEn}</b> : <em>{t('notConfigured')}</em>}
            </li>
            <li>
              <span>{t('hours')}</span>
              {isConfigured(OWNER.hoursAr) ? <b>{OWNER.hoursAr}</b> : <em>{t('notConfigured')}</em>}
            </li>
          </ul>
          <p className="foot-note">{t('noContact')}</p>
        </section>
      </main>
    </div>
  )
}
