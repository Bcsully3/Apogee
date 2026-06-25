import { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

/**
 * CoverageBeam — a translucent spot-beam cone from the satellite down to a
 * footprint patch on the surface, with a pulsing coverage ring.
 */
export function CoverageBeam({
  from,
  to,
  color = '#ffb547',
  active = true,
}: {
  from: THREE.Vector3
  to: THREE.Vector3
  color?: string
  active?: boolean
}) {
  const ringRef = useRef<THREE.Mesh>(null)
  const ringMat = useRef<THREE.MeshBasicMaterial>(null)

  const { position, quaternion, height, radius } = useMemo(() => {
    const dir = to.clone().sub(from)
    const h = dir.length()
    const mid = from.clone().add(dir.clone().multiplyScalar(0.5))
    // ConeGeometry apex is at +Y, base at −Y. Point the apex toward the
    // satellite (from) so the beam fans out wide at the ground (to).
    const q = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      from.clone().sub(to).normalize(),
    )
    return { position: mid, quaternion: q, height: h, radius: h * 0.12 }
  }, [from, to])

  // Surface ring orientation (flat against the globe at `to`).
  const ringQuat = useMemo(() => {
    const up = to.clone().normalize()
    return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), up)
  }, [to])

  useFrame((state) => {
    if (!active || !ringRef.current || !ringMat.current) return
    const pulse = 0.85 + 0.15 * Math.sin(state.clock.elapsedTime * 2)
    ringRef.current.scale.setScalar(pulse)
    ringMat.current.opacity = 0.4 + 0.2 * Math.sin(state.clock.elapsedTime * 2)
  })

  if (!active) return null

  return (
    <group>
      {/* cone: apex at satellite, base at footprint */}
      <mesh position={position} quaternion={quaternion}>
        <coneGeometry args={[radius, height, 40, 1, true]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.08}
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      {/* footprint ring on the surface */}
      <group position={to.clone().multiplyScalar(1.002)} quaternion={ringQuat}>
        <mesh ref={ringRef}>
          <ringGeometry args={[radius * 0.78, radius * 0.92, 48]} />
          <meshBasicMaterial
            ref={ringMat}
            color={color}
            transparent
            opacity={0.5}
            side={THREE.DoubleSide}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      </group>
    </group>
  )
}
