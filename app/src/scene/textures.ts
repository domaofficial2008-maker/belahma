import * as THREE from 'three'

let smoke: THREE.Texture | null = null

export function smokeTexture(): THREE.Texture {
  if (smoke) return smoke
  const size = 128
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const g = c.getContext('2d')!
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  grd.addColorStop(0, 'rgba(255,255,255,0.55)')
  grd.addColorStop(0.45, 'rgba(255,255,255,0.16)')
  grd.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, size, size)
  smoke = new THREE.CanvasTexture(c)
  smoke.colorSpace = THREE.SRGBColorSpace
  return smoke
}
