import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useI18n } from '../i18n'
import * as sound from '../lib/sound'


export function Hero() {
  const { t, lang } = useI18n()
  const [progress, setProgress] = useState(0)
  const [videosReady, setVideosReady] = useState(false)
  const embersRef = useRef<HTMLVideoElement>(null)
  const grillRef = useRef<HTMLVideoElement>(null)
  const [soundOn, setSoundOn] = useState(false)
  const section = useRef<HTMLElement>(null)
  // ?p=0.42 freezes the sequence at a point, for screenshots only
  const forced = useMemo(() => {
    const v = new URLSearchParams(location.search).get('p')
    return v === null ? null : Math.min(1, Math.max(0, Number(v) || 0))
  }, [])

  // real footage loads only after the first paint, so the poster is never blocked
  useEffect(() => {
    const idle = (window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 900))) as (cb: () => void) => number
    idle(() => setVideosReady(true))
  }, [])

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

  const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
  const embersOpacity = clamp01(Math.min((progress - 0.1) / 0.08, (0.56 - progress) / 0.08))
  const grillOpacity = clamp01(Math.min((progress - 0.5) / 0.08, (0.96 - progress) / 0.08))

  useEffect(() => {
    const v = embersRef.current
    if (!v) return
    if (embersOpacity > 0.01) void v.play().catch(() => {})
    else v.pause()
  }, [embersOpacity, videosReady])

  useEffect(() => {
    const v = grillRef.current
    if (!v) return
    if (grillOpacity > 0.01) void v.play().catch(() => {})
    else v.pause()
  }, [grillOpacity, videosReady])

  const beat = progress < 0.22 ? 1 : progress < 0.45 ? 2 : progress < 0.7 ? 3 : progress < 0.88 ? 4 : 5
  const lineA =
    beat === 1 ? t('beat1a') : beat === 2 ? t('beat2') : beat === 3 ? t('beat3') : beat === 4 ? t('beat4') : t('beat5')
  const lineB = beat === 1 ? t('beat1b') : beat === 4 ? t('beat4b') : beat === 5 ? t('beat5b') : ''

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
          {videosReady ? (
            <>
              <video
                ref={embersRef}
                className="hero-video"
                src={import.meta.env.BASE_URL + 'video/embers.mp4'}
                poster={import.meta.env.BASE_URL + 'video/embers.jpg'}
                muted
                loop
                playsInline
                disableRemotePlayback
                preload="auto"
                style={{ opacity: embersOpacity }}
              />
              <video
                ref={grillRef}
                className="hero-video"
                src={import.meta.env.BASE_URL + 'video/grill.mp4'}
                poster={import.meta.env.BASE_URL + 'video/grill.jpg'}
                muted
                loop
                playsInline
                disableRemotePlayback
                preload="auto"
                style={{ opacity: grillOpacity }}
              />
            </>
          ) : null}
        </div>

        <div className="hero-brand" style={{ transform: `scale(${beat >= 4 ? 1.08 : 1})` }}>
          <img
            src={import.meta.env.BASE_URL + 'brand/emblem.svg'}
            alt=""
            width={62}
            height={62}
            style={{ filter: beat >= 4 ? 'drop-shadow(0 0 26px rgba(232,166,60,.55))' : undefined }}
          />
          <span className="hero-word">{lang === 'ar' ? 'بلحمة' : 'BELAHMA'}</span>
        </div>

        <div className="hero-copy">
          {beat < 4 ? <p className="hero-eyebrow">{t('tagline')}</p> : null}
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
