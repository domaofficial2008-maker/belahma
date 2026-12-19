import { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import { Stage } from './Stage'

type Props = { progress: number; embers: number; dpr: [number, number] }

export default function Scene({ progress, embers, dpr }: Props) {
  return (
    <Canvas
      dpr={dpr}
      gl={{ antialias: true, powerPreference: 'high-performance', alpha: false }}
      camera={{ position: [0, 2.2, 9], fov: 42, near: 0.1, far: 60 }}
      frameloop="always"
    >
      <Suspense fallback={null}>
        <Stage progress={progress} embers={embers} />
      </Suspense>
    </Canvas>
  )
}
