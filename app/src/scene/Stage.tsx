import { useMemo, useRef } from 'react'
import { useFrame, useThree, useLoader } from '@react-three/fiber'
import * as THREE from 'three'
import { smokeTexture } from './textures'
import { coalEmissive } from './coalTex'
import { signTexture } from './facade'

const BASE = import.meta.env.BASE_URL
const tex = (f: string) => BASE + 'tex/' + f

type Props = { progress: number; embers: number }

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export function Stage({ progress, embers }: Props) {
  const { camera } = useThree()
  const bed = useRef<THREE.Group>(null)
  const grate = useRef<THREE.Group>(null)
  const meat = useRef<THREE.Group>(null)
  const facade = useRef<THREE.Group>(null)
  const emberPoints = useRef<THREE.Points>(null)
  const glow = useRef<THREE.PointLight>(null)

  const [steelC, steelR, meatC, meatR, crustC, crustN, coalC, brickC, brickN, woodC] = useLoader(THREE.TextureLoader, [
    tex('steel_color.jpg'), tex('steel_rough.jpg'),
    tex('meat_seared_color.jpg'), tex('meat_seared_rough.jpg'),
    tex('meat_crust_color.jpg'), tex('meat_crust_normal.jpg'),
    tex('coal_color.jpg'),
    tex('brick_color.jpg'), tex('brick_normal.jpg'), tex('wood_color.jpg'),
  ])

  useMemo(() => {
    for (const t of [steelC, steelR, meatC, meatR, crustC, crustN, coalC, brickC, brickN, woodC]) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping
      t.anisotropy = 4
    }
    steelC.colorSpace = THREE.SRGBColorSpace
    meatC.colorSpace = THREE.SRGBColorSpace
    crustC.colorSpace = THREE.SRGBColorSpace
    brickC.colorSpace = THREE.SRGBColorSpace
    woodC.colorSpace = THREE.SRGBColorSpace
    brickC.repeat.set(3, 2)
    brickN.repeat.set(3, 2)
    woodC.repeat.set(2, 2)
    coalC.colorSpace = THREE.SRGBColorSpace
  }, [steelC, steelR, meatC, meatR, crustC, crustN, coalC, brickC, brickN, woodC])

  const chunks = useMemo(() => {
    const out: { p: [number, number, number]; s: number; r: number }[] = []
    for (let i = 0; i < 54; i++) {
      const a = Math.random() * Math.PI * 2
      const r = Math.random() * 1.15
      out.push({
        p: [Math.cos(a) * r, 0.52 + Math.random() * 0.08, Math.sin(a) * r * 0.7],
        s: 0.09 + Math.random() * 0.11,
        r: Math.random() * Math.PI,
      })
    }
    return out
  }, [])

  const sparks = useMemo(() => {
    const count = Math.max(embers, 1)
    const pos = new Float32Array(count * 3)
    const sd = new Float32Array(count * 2)
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2
      const r = Math.random() * 1.4
      pos[i * 3] = Math.cos(a) * r
      pos[i * 3 + 1] = 0.5 + Math.random() * 2
      pos[i * 3 + 2] = Math.sin(a) * r * 0.8
      sd[i * 2] = 0.3 + Math.random() * 0.8
      sd[i * 2 + 1] = Math.random() * 6.28
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    return { g, sd }
  }, [embers])

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime
    const p = progress
    const b2 = smooth(0.25, 0.55, p)
    const b3 = smooth(0.55, 0.8, p)
    const b4 = smooth(0.62, 0.84, p)
    const b5 = smooth(0.82, 0.98, p)

    // aspect fit: a phone is narrow, so hold the whole grill in frame
    const aspect = state.size.width / Math.max(1, state.size.height)
    const fit = aspect < 0.85 ? 1 + (0.85 - aspect) * 1.6 : aspect > 1.4 ? 0.82 : 1

    // composed hero shot at p=0, then a slow push and orbit
    const baseX = 0.95, baseY = 2.35, baseZ = 3.6
    const x = (baseX - b2 * 0.55 - b3 * 0.95) * 1
    const y = baseY - b2 * 0.25 - b3 * 0.3 + b4 * 0.1 + b5 * 0.55
    const z = (baseZ - b2 * 0.9 - b3 * 0.5 + b4 * 0.9 + b5 * 0.6) * fit
    const k = Math.min(1, dt * 2.2)
    camera.position.x += (x - camera.position.x) * k
    camera.position.y += (y - camera.position.y) * k
    camera.position.z += (z - camera.position.z) * k
    camera.lookAt(0, 0.72 - b2 * 0.04 + b4 * 1.15 + b5 * 1.35, 0)
    camera.rotation.z = b3 * 0.04

    if (bed.current) bed.current.visible = true
    if (grate.current) grate.current.visible = true
    if (meat.current) {
      meat.current.visible = true
      meat.current.position.y = 0.82
      meat.current.scale.setScalar(1)
    }
    if (glow.current) glow.current.intensity = 3.2 + Math.sin(t * 3.1) * 0.35

    if (facade.current) {
      const on = b5 > 0.02
      facade.current.visible = on
      if (on) {
        facade.current.traverse((o) => {
          const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined
          if (m && 'opacity' in m) { m.transparent = true; m.opacity = b5 }
        })
      }
    }
    if (emberPoints.current) {
      const attr = emberPoints.current.geometry.getAttribute('position') as THREE.BufferAttribute
      const arr = attr.array as Float32Array
      for (let i = 0; i < arr.length / 3; i++) {
        arr[i * 3 + 1] += dt * sparks.sd[i * 2] * 0.5
        arr[i * 3] += Math.sin(t * sparks.sd[i * 2] + sparks.sd[i * 2 + 1]) * dt * 0.05
        if (arr[i * 3 + 1] > 3) arr[i * 3 + 1] = 0.5
      }
      attr.needsUpdate = true
    }
  })

  return (
    <group>
      <color attach="background" args={['#0B0A09']} />
      <fog attach="fog" args={['#0B0A09', 5, 16]} />
      <ambientLight intensity={0.2} />
      <pointLight ref={glow} position={[0, 0.7, 0]} color="#FF6A1E" distance={9} decay={2} />
      <pointLight position={[0.2, 2.4, 1.6]} color="#FFD9A8" intensity={14} distance={7} decay={2} />
      <directionalLight position={[-1.8, 3.2, 3.4]} color="#FFE3BE" intensity={1.9} />
      <pointLight position={[-0.4, 1.1, 1.5]} color="#FF8A3C" intensity={3.4} distance={4.5} decay={2} />
      <spotLight
        position={[0.6, 3.4, 2.2]}
        angle={0.7}
        penumbra={0.8}
        intensity={18}
        color="#FFF0DC"
        distance={12}
        decay={2}
      />

      <group ref={bed}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.5, 0]}>
          <planeGeometry args={[3.2, 2.2]} />
          <meshStandardMaterial
            color="#0E0C0A"
            emissive="#FF6A1E"
            emissiveMap={coalEmissive()}
            emissiveIntensity={1.4}
            roughness={0.95}
          />
        </mesh>
        {chunks.map((c, i) => (
          <mesh key={i} position={c.p} scale={c.s} rotation={[c.r, c.r * 2, 0]}>
            <dodecahedronGeometry args={[1, 0]} />
            <meshStandardMaterial map={coalC} color="#211C17" roughness={0.95} metalness={0} flatShading />
          </mesh>
        ))}
      </group>

      <group ref={grate}>
        {Array.from({ length: 9 }).map((_, i) => (
          <mesh key={i} position={[0, 0.72, -0.72 + i * 0.18]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.028, 0.028, 2.9, 12]} />
            <meshStandardMaterial map={steelC} roughnessMap={steelR} color="#9C948A" metalness={0.85} roughness={0.42} />
          </mesh>
        ))}
        {[-1.42, 1.42].map((x, i) => (
          <mesh key={'r' + i} position={[x, 0.72, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.05, 0.05, 1.9, 12]} />
            <meshStandardMaterial map={steelC} roughnessMap={steelR} color="#8A8279" metalness={0.85} roughness={0.45} />
          </mesh>
        ))}
      </group>

      <group ref={meat} position={[0, 0.78, 0]}>
        {/* seared patty, left */}
        <mesh position={[-0.66, 0.07, 0.02]} scale={[1, 1, 0.94]} rotation={[0, 0.4, 0]}>
          <cylinderGeometry args={[0.32, 0.33, 0.13, 22]} />
          <meshStandardMaterial map={meatC} roughnessMap={meatR} color="#96643F" roughness={0.62} metalness={0.02} />
        </mesh>
        <mesh position={[-0.66, 0.14, 0.02]} scale={[0.99, 1, 0.93]} rotation={[0, 0.4, 0]}>
          <cylinderGeometry args={[0.31, 0.31, 0.015, 22]} />
          <meshStandardMaterial map={crustC} normalMap={crustN} color="#7A4223" roughness={0.74} metalness={0.03} />
        </mesh>

        {/* kofta fingers on skewers, middle */}
        {[-0.08, 0.11, 0.3].map((x, i) => (
          <group key={'ko' + i}>
            <mesh position={[x, 0.085, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.78]}>
              <capsuleGeometry args={[0.058, 0.6, 6, 14]} />
              <meshStandardMaterial map={crustC} normalMap={crustN} color="#8E5A34" roughness={0.66} metalness={0.03} />
            </mesh>
            <mesh position={[x, 0.085, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.008, 0.008, 0.95, 6]} />
              <meshStandardMaterial color="#B9B2A6" metalness={0.9} roughness={0.35} />
            </mesh>
          </group>
        ))}

        {/* kebab cubes on a skewer, right */}
        {[0, 1, 2, 3].map(i => (
          <mesh key={'k' + i} position={[0.66, 0.09, -0.26 + i * 0.175]} rotation={[0, 0.3, 0]}>
            <boxGeometry args={[0.165, 0.155, 0.16]} />
            <meshStandardMaterial map={crustC} normalMap={crustN} color="#7A4529" roughness={0.6} metalness={0.03} />
          </mesh>
        ))}
        <mesh position={[0.66, 0.09, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.008, 0.008, 1.1, 6]} />
          <meshStandardMaterial color="#B9B2A6" metalness={0.9} roughness={0.35} />
        </mesh>
      </group>

      <group ref={facade} position={[0, 0, -2.4]} visible={false}>
        <mesh position={[0, 2.2, 0]}>
          <planeGeometry args={[11, 6.4]} />
          <meshStandardMaterial map={brickC} normalMap={brickN} color="#4A423A" roughness={0.94} metalness={0.02} transparent />
        </mesh>
        <mesh position={[0, 0.2, 0.02]}>
          <planeGeometry args={[11, 1.2]} />
          <meshStandardMaterial map={woodC} color="#2A211B" roughness={0.9} transparent />
        </mesh>
        {/* doorway with warm light inside */}
        <mesh position={[0, 1.4, 0.03]}>
          <planeGeometry args={[2.0, 2.6]} />
          <meshBasicMaterial color="#FF7A2F" transparent opacity={0.5} />
        </mesh>
        <mesh position={[0, 1.4, 0.04]}>
          <planeGeometry args={[1.78, 2.4]} />
          <meshBasicMaterial color="#FFB066" transparent opacity={0.35} />
        </mesh>
        <pointLight position={[0, 1.5, 0.9]} color="#FF8A3C" intensity={12} distance={7} decay={2} />
        {/* door jambs and lintel */}
        {[[-1.12, 1.4, 0.12, 2.9], [1.12, 1.4, 0.12, 2.9]].map((d, i) => (
          <mesh key={'j' + i} position={[d[0], d[1], 0.06]}>
            <boxGeometry args={[d[2], d[3], 0.12]} />
            <meshStandardMaterial map={woodC} color="#241B15" roughness={0.85} transparent />
          </mesh>
        ))}
        <mesh position={[0, 2.86, 0.06]}>
          <boxGeometry args={[2.36, 0.16, 0.14]} />
          <meshStandardMaterial map={woodC} color="#241B15" roughness={0.85} transparent />
        </mesh>
        {/* dark edges so the wall reads as night */}
        {[[-4.4, 2.2, 2.2, 6.4], [4.4, 2.2, 2.2, 6.4]].map((d, i) => (
          <mesh key={'v' + i} position={[d[0], d[1], 0.07]}>
            <planeGeometry args={[d[2], d[3]]} />
            <meshBasicMaterial color="#0B0A09" transparent opacity={0.5} />
          </mesh>
        ))}
        <mesh position={[0, 5.1, 0.07]}>
          <planeGeometry args={[11, 2.4]} />
          <meshBasicMaterial color="#0B0A09" transparent opacity={0.6} />
        </mesh>
        {/* illuminated sign */}
        <mesh position={[0, 3.35, 0.05]}>
          <planeGeometry args={[2.5, 0.62]} />
          <meshBasicMaterial map={signTexture()} transparent opacity={0.95} />
        </mesh>
        <spotLight position={[0, 4.2, 2.4]} angle={1.0} penumbra={0.9} intensity={9} color="#FFC98A" distance={11} />
      </group>

      <mesh position={[0, 1.85, 0.25]}>
        <planeGeometry args={[3.4, 2.4]} />
        <meshBasicMaterial map={smokeTexture()} color="#B57A4A" transparent opacity={0.17} depthWrite={false} />
      </mesh>
      <mesh position={[0.3, 2.55, -0.2]}>
        <planeGeometry args={[4, 2.8]} />
        <meshBasicMaterial map={smokeTexture()} color="#8A6A50" transparent opacity={0.12} depthWrite={false} />
      </mesh>

      <points ref={emberPoints} geometry={sparks.g}>
        <pointsMaterial
          size={0.04}
          map={smokeTexture()}
          color="#FFB069"
          transparent
          opacity={0.85}
          sizeAttenuation
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  )
}
