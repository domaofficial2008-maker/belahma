export type Tier = 'high' | 'medium' | 'low' | 'off'

export type Quality = {
  tier: Tier
  dpr: [number, number]
  embers: number
  reducedMotion: boolean
  saveData: boolean
}

function webglOK(): boolean {
  try {
    const c = document.createElement('canvas')
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')))
  } catch { return false }
}

export function detectQuality(): Quality {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
  const saveData = !!conn?.saveData
  const slow = !!conn?.effectiveType && /(^|-)2g$/.test(conn.effectiveType)
  const cores = navigator.hardwareConcurrency || 4
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory || 4
  const narrow = window.innerWidth < 430

  if (!webglOK() || reducedMotion || saveData || slow) {
    return { tier: 'off', dpr: [1, 1], embers: 0, reducedMotion, saveData }
  }
  if (cores <= 4 || mem <= 3 || narrow) {
    return { tier: 'medium', dpr: [1, 1.5], embers: 60, reducedMotion, saveData }
  }
  return { tier: 'high', dpr: [1, 2], embers: 140, reducedMotion, saveData }
}
