import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useI18n } from '../i18n'
import { detectQuality } from '../lib/quality'
import { SceneBoundary } from './SceneBoundary'
import * as sound from '../lib/sound'

const Scene = lazy(() => import('../scene/Scene'))

export function Hero() {
  const { t, lang } = useI18n()
  const [progress, setProgress] = useState(0)
  const [mount3d, setMount3d] = useState(false)
  const [soundOn, setSoundOn] = useState(false)
  const section = useRef<HTMLElement>(null)
  const quality = useMemo(() => detectQuality(), [])
  const three = quality.tier !== 'off'
  // ?p=0.42 freezes the sequence at a point, for screenshots only
  const forced = useMemo(() => {
    const v = new URLSearchParams(location.search).get('p')
    return v === null ? null : Math.min(1, Math.max(0, Number(v) || 0))
  }, [])

  useEffect(() => {
    if (!three) return
    const idle = (window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 400))) as (cb: () => void) => number
    idle(() => setMount3d(true))
  }, [three])

  useEffect(() => {
    let raf = 0
    const read = () => {
      raf = 0
      const el = section.current
      if (!el) return
      const vh = window.innerHeight
      const start = el.offsetTop
      const span = Math.max(1, el.offsetHeight - vh)
      setProgress(forced !== null ? forced : Math.min(1, Math.max(0, (window.scrollY - start) / span)))
    }
    const onScroll = () => { if (!raf) raf = window.requestAnimationFrame(read) }
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    read()
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [forced])

  const toggleSound = useCallback(() => {
    if (sound.isPlaying()) { sound.stop(); setSoundOn(false) }
    else { sound.start(); setSoundOn(true) }
  }, [])

  useEffect(() => () => sound.stop(), [])

  const beat = progress < 0.22 ? 1 : progress < 0.45 ? 2 : progress < 0.7 ? 3 : 4
  const lineA = beat === 1 ? t('beat1a') : beat === 2 ? t('beat2') : t('beat3')
  const lineB = beat === 1 ? t('beat1b') : ''

  return (
    <section ref={section} className="hero" aria-label={t('tagline')}>
      <div className="hero-sticky">
        <img
          className="hero-photo"
          src={import.meta.env.BASE_URL + 'hero/hero-skewers.jpg'}
          alt=""
          aria-hidden="true"
          style={{ opacity: Math.max(0, 1 - progress / 0.16) }}
          decoding="async"
        />
        <div className="hero-photo-scrim" aria-hidden="true" style={{ opacity: Math.max(0, 1 - progress / 0.16) }} />

        <div className="hero-canvas" aria-hidden="true">
          {three && mount3d ? (
            <SceneBoundary fallback={<div className="poster" />}>
              <Suspense fallback={null}>
                <Scene progress={progress} embers={quality.embers} dpr={quality.dpr} />
              </Suspense>
            </SceneBoundary>
          ) : (
            <div className="poster" />
          )}
        </div>

        <div className="hero-brand">
          <img src={import.meta.env.BASE_URL + 'brand/emblem.svg'} alt="" width={62} height={62} />
          <span className="hero-word">{lang === 'ar' ? 'بلحمة' : 'BELAHMA'}</span>
        </div>

        <div className="hero-copy">
          <p className="hero-eyebrow">{t('tagline')}</p>
          <h1 className="hero-line">{lineA}</h1>
          {lineB ? <p className="hero-sub">{lineB}</p> : null}
        </div>

        <div className="hero-actions">
          <a className="btn btn-primary" href="#menu">{t('orderNow')}</a>
          <a className="btn btn-ghost" href="#menu">{t('seeMenu')}</a>
        </div>

        <div className="scroll-hint" aria-hidden="true">
          <span>{t('scrollHint')}</span>
          <i />
        </div>
      </div>
    </section>
  )
}
