import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { smokeTexture } from './textures'
import { coalEmissive } from './coalTex'

type Props = { progress: number; embers: number }

/* BEAT 01 - darkness, one coal, sparks. progress 0..1 within the beat. */
export function Beat01({ progress, embers }: Props) {
  const coal = useRef<THREE.Mesh>(null)
  const light = useRef<THREE.PointLight>(null)
  const points = useRef<THREE.Points>(null)
  const smokeA = useRef<THREE.Mesh>(null)
  const smokeB = useRef<THREE.Mesh>(null)
  const { camera } = useThree()

  const heat = 0.15 + progress * 0.85

  const { geometry, seeds } = useMemo(() => {
    const count = Math.max(embers, 1)
    const pos = new Float32Array(count * 3)
    const sd = new Float32Array(count * 2)
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2
      const r = 0.12 + Math.random() * 1.5
      pos[i * 3] = Math.cos(a) * r
      pos[i * 3 + 1] = -0.4 + Math.random() * 2.4
      pos[i * 3 + 2] = Math.sin(a) * r
      sd[i * 2] = 0.25 + Math.random() * 0.9
      sd[i * 2 + 1] = Math.random() * Math.PI * 2
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    return { geometry: g, seeds: sd }
  }, [embers])

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime
    if (coal.current) {
      const m = coal.current.material as THREE.MeshStandardMaterial
      m.emissiveIntensity = 0.35 + heat * (1.5 + Math.sin(t * 2.1) * 0.22)
    }
    if (light.current) light.current.intensity = 1.2 + heat * 5.5 + Math.sin(t * 3.3) * 0.35

    const z = 9 - progress * 2.6
    camera.position.z += (z - camera.position.z) * Math.min(1, dt * 2.4)
    camera.position.y += (2.2 - camera.position.y) * Math.min(1, dt * 2.4)
    camera.lookAt(0, 1.1, 0)

    if (points.current) {
      const attr = points.current.geometry.getAttribute('position') as THREE.BufferAttribute
      const arr = attr.array as Float32Array
      for (let i = 0; i < arr.length / 3; i++) {
        const speed = seeds[i * 2]
        arr[i * 3 + 1] += dt * speed * 0.55
        arr[i * 3] += Math.sin(t * speed + seeds[i * 2 + 1]) * dt * 0.06
        if (arr[i * 3 + 1] > 2.6) arr[i * 3 + 1] = -0.5
      }
      attr.needsUpdate = true
    }

    const rise = (t * 0.06) % 1
    if (smokeA.current) {
      smokeA.current.position.y = 1.2 + rise * 2.4
      ;(smokeA.current.material as THREE.MeshBasicMaterial).opacity = 0.12 * (1 - rise)
    }
    if (smokeB.current) {
      const rise2 = (rise + 0.5) % 1
      smokeB.current.position.y = 1.2 + rise2 * 2.4
      ;(smokeB.current.material as THREE.MeshBasicMaterial).opacity = 0.1 * (1 - rise2)
    }
  })

  return (
    <group>
      <color attach="background" args={['#0B0A09']} />
      <fog attach="fog" args={['#0B0A09', 6, 18]} />
      <ambientLight intensity={0.06} />
      <pointLight ref={light} position={[0, 1.05, 0.4]} color="#FF6A1E" distance={12} decay={2} />
      <mesh ref={coal} position={[0, 0.9, 0]} scale={0.26}>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial
          color="#141110"
          emissive="#FF6A1E"
          emissiveMap={coalEmissive()}
          emissiveIntensity={0.25}
          roughness={0.9}
          metalness={0}
          flatShading
        />
      </mesh>
      <points ref={points} geometry={geometry}>
        <pointsMaterial
          size={0.045}
          map={smokeTexture()}
          color="#FFB069"
          transparent
          opacity={0.85}
          sizeAttenuation
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
      <mesh ref={smokeA} position={[0, 1.4, -0.2]}>
        <planeGeometry args={[4.2, 4.2]} />
        <meshBasicMaterial map={smokeTexture()} transparent opacity={0.1} depthWrite={false} color="#A69B8C" />
      </mesh>
      <mesh ref={smokeB} position={[0.4, 2.2, -0.6]}>
        <planeGeometry args={[5, 5]} />
        <meshBasicMaterial map={smokeTexture()} transparent opacity={0.08} depthWrite={false} color="#A69B8C" />
      </mesh>
    </group>
  )
}
