import { useEffect, useState } from 'react'
import { cachedMenu, fetchMenu, price, type Menu } from '../data/menu'
import { useI18n } from '../i18n'

export function MenuList() {
  const { t, lang } = useI18n()
  const [menu, setMenu] = useState<Menu | null>(() => cachedMenu())
  const [error, setError] = useState(false)
  const [loading, setLoading] = useState(!menu)

  const load = () => {
    setLoading(true)
    setError(false)
    fetchMenu()
      .then(m => { setMenu(m); setLoading(false) })
      .catch(() => { setError(true); setLoading(false) })
  }

  useEffect(() => { if (!menu) load() }, [])

  if (loading && !menu) return <p className="menu-note">{t('menuLoading')}</p>
  if (error && !menu) return (
    <div className="menu-note">
      <p>{t('menuError')}</p>
      <button type="button" className="btn btn-ghost" onClick={load}>{t('retry')}</button>
    </div>
  )
  if (!menu) return null

  return (
    <div className="menu-wrap">
      {menu.categories.map(cat => {
        const items = menu.items.filter(i => i.cat === cat.id)
        if (!items.length) return null
        return (
          <section key={cat.id} className="menu-cat" aria-labelledby={'c-' + cat.id}>
            <h3 id={'c-' + cat.id} className="menu-cat-title">
              <span aria-hidden="true">{cat.emoji}</span>
              {lang === 'ar' ? cat.name_ar : cat.name_en}
              <em>{items.length}</em>
            </h3>
            <ul className="menu-items">
              {items.map(it => (
                <li key={it.id} className={it.available ? 'menu-item' : 'menu-item is-off'}>
                  <div className="mi-main">
                    <span className="mi-name">{lang === 'ar' ? it.name_ar : it.name_en}</span>
                    {lang === 'ar' && it.desc_ar ? <span className="mi-desc">{it.desc_ar}</span> : null}
                  </div>
                  <span className="mi-price">{price(it.price, lang)}</span>
                  {!it.available ? <span className="mi-off">{lang === 'ar' ? 'خلص' : 'sold out'}</span> : null}
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
