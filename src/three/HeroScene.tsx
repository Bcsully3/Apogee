import { useRef, useMemo } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Stars, OrbitControls, Line } from '@react-three/drei'
import * as THREE from 'three'
import { Earth, SUN_DIRECTION } from './Earth'
import { EARTH_RADIUS } from './sceneConfig'
import { PostFX, StudioEnvironment } from './effects'

interface OrbitDef {
  radius: number
  inclination: number
  phase: number
  speed: number
  color: string
}

function OrbitRing({ radius, inclination, color }: { radius: number; inclination: number; color: string }) {
  const points = useMemo(() => {
    const pts: THREE.Vector3[] = []
    for (let i = 0; i <= 128; i++) {
      const a = (i / 128) * Math.PI * 2
      pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius))
    }
    return pts
  }, [radius])

  return (
    <group rotation={[inclination, 0, 0]}>
      <Line points={points} color={color} lineWidth={1} transparent opacity={0.18} />
    </group>
  )
}

function OrbitingSat({ def }: { def: OrbitDef }) {
  const ref = useRef<THREE.Group>(null)
  useFrame((state) => {
    if (!ref.current) return
    const a = def.phase + state.clock.elapsedTime * def.speed
    const x = Math.cos(a) * def.radius
    const z = Math.sin(a) * def.radius
    ref.current.position.set(x, 0, z)
  })
  return (
    <group rotation={[def.inclination, 0, 0]}>
      <group ref={ref}>
        <mesh>
          <boxGeometry args={[0.08, 0.08, 0.1]} />
          <meshStandardMaterial color="#d6e2f0" metalness={0.8} roughness={0.3} emissive={def.color} emissiveIntensity={0.4} />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.03, 8, 8]} />
          <meshBasicMaterial color={def.color} toneMapped={false} />
        </mesh>
        {[-1, 1].map((d) => (
          <mesh key={d} position={[d * 0.13, 0, 0]}>
            <boxGeometry args={[0.16, 0.07, 0.01]} />
            <meshStandardMaterial color="#1b3a6b" metalness={0.5} roughness={0.3} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

function HeroContents() {
  const orbits = useMemo<OrbitDef[]>(
    () => [
      { radius: EARTH_RADIUS + 0.7, inclination: 0.5, phase: 0, speed: 0.45, color: '#38e1ff' },
      { radius: EARTH_RADIUS + 1.1, inclination: -0.9, phase: 2, speed: 0.32, color: '#ffb547' },
      { radius: EARTH_RADIUS + 1.5, inclination: 1.2, phase: 4, speed: 0.26, color: '#4ade80' },
      { radius: EARTH_RADIUS + 0.95, inclination: 1.9, phase: 1, speed: 0.38, color: '#38e1ff' },
      { radius: EARTH_RADIUS + 1.8, inclination: 0.2, phase: 3.5, speed: 0.2, color: '#a78bfa' },
    ],
    [],
  )

  return (
    <>
      <StudioEnvironment />
      <Stars radius={120} depth={60} count={7000} factor={4} saturation={0} fade speed={0.3} />
      <directionalLight position={SUN_DIRECTION.clone().multiplyScalar(10).toArray()} intensity={2.3} />
      <ambientLight intensity={0.2} />
      <hemisphereLight color="#9fc6ff" groundColor="#0a0f1a" intensity={0.25} />

      <Earth rotate />

      {orbits.map((o, i) => (
        <group key={i}>
          <OrbitRing radius={o.radius} inclination={o.inclination} color={o.color} />
          <OrbitingSat def={o} />
        </group>
      ))}

      <OrbitControls
        enablePan={false}
        enableZoom={false}
        autoRotate
        autoRotateSpeed={0.35}
        minPolarAngle={Math.PI / 3}
        maxPolarAngle={(2 * Math.PI) / 3}
      />

      <PostFX intensity={0.6} threshold={0.85} />
    </>
  )
}

export function HeroScene() {
  return (
    <Canvas
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
      camera={{ position: [0, 1.5, 7], fov: 40, near: 0.1, far: 200 }}
      dpr={[1, 2]}
    >
      <color attach="background" args={['#05080f']} />
      <HeroContents />
    </Canvas>
  )
}
