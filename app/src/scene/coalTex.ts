import * as THREE from 'three'

let tex: THREE.Texture | null = null

/* Emissive map for a coal: mostly cold, heat only in the seams. */
export function coalEmissive(): THREE.Texture {
  if (tex) return tex
  const w = 256
  const c = document.createElement('canvas')
  c.width = w
  c.height = w
  const g = c.getContext('2d')!
  g.fillStyle = '#000'
  g.fillRect(0, 0, w, w)
  for (let i = 0; i < 46; i++) {
    const x = Math.random() * w
    const y = Math.random() * w
    const len = 12 + Math.random() * 46
    const a = Math.random() * Math.PI
    const grd = g.createLinearGradient(x, y, x + Math.cos(a) * len, y + Math.sin(a) * len)
    grd.addColorStop(0, 'rgba(255,150,60,0)')
    grd.addColorStop(0.5, 'rgba(255,170,80,0.95)')
    grd.addColorStop(1, 'rgba(255,90,30,0)')
    g.strokeStyle = grd
    g.lineWidth = 1 + Math.random() * 2.4
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len)
    g.stroke()
  }
  for (let i = 0; i < 6; i++) {
    const x = Math.random() * w
    const y = Math.random() * w
    const r = 8 + Math.random() * 22
    const rg = g.createRadialGradient(x, y, 0, x, y, r)
    rg.addColorStop(0, 'rgba(255,190,110,0.9)')
    rg.addColorStop(1, 'rgba(255,90,30,0)')
    g.fillStyle = rg
    g.beginPath()
    g.arc(x, y, r, 0, Math.PI * 2)
    g.fill()
  }
  tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}
