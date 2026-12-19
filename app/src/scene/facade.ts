import * as THREE from 'three'

/** Warm illuminated sign for the storefront beat: gold Arabic wordmark on dark board. */
export function signTexture(): THREE.Texture {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = '#100E0C'
  g.fillRect(0, 0, c.width, c.height)
  g.strokeStyle = '#C9A227'
  g.lineWidth = 6
  g.strokeRect(14, 14, c.width - 28, c.height - 28)
  g.fillStyle = '#F0C05A'
  g.font = 'bold 150px Cairo, "Noto Naskh Arabic", serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.shadowColor = '#FF7A2F'
  g.shadowBlur = 34
  g.fillText('بلحمة', c.width / 2, c.height / 2 + 8)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}
