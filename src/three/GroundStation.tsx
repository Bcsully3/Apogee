import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

/**
 * GroundStation — a surface marker with a small dish and an expanding
 * "transmitting" pulse ring. Oriented so its up-axis points away from Earth center.
 */
export function GroundStation({
  position,
  color = '#38e1ff',
  active = false,
}: {
  position: THREE.Vector3
  color?: string
  active?: boolean
}) {
  const ring = useRef<THREE.Mesh>(null)
  const ringMat = useRef<THREE.MeshBasicMaterial>(null)

  // Quaternion that points local +Y to the surface normal (outward).
  const up = position.clone().normalize()
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up)

  useFrame((state) => {
    if (!active || !ring.current || !ringMat.current) return
    const t = (state.clock.elapsedTime % 1.6) / 1.6
    const s = 0.04 + t * 0.22
    ring.current.scale.set(s, s, s)
    ringMat.current.opacity = (1 - t) * 0.8
  })

  return (
    <group position={position} quaternion={quat}>
      {/* base pad */}
      <mesh position={[0, 0.01, 0]}>
        <cylinderGeometry args={[0.05, 0.06, 0.02, 16]} />
        <meshStandardMaterial color="#1a263f" metalness={0.6} roughness={0.5} />
      </mesh>
      {/* dish */}
      <group position={[0, 0.06, 0]} rotation={[Math.PI / 4, 0, 0]}>
        <mesh>
          <sphereGeometry args={[0.05, 16, 16, 0, Math.PI * 2, 0, Math.PI / 2.5]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={active ? 0.6 : 0.15} side={THREE.DoubleSide} metalness={0.4} roughness={0.4} />
        </mesh>
      </group>
      {/* glow node */}
      <mesh position={[0, 0.04, 0]}>
        <sphereGeometry args={[0.022, 12, 12]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      {/* transmit pulse ring laid flat on the surface */}
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
        <ringGeometry args={[0.7, 1, 32]} />
        <meshBasicMaterial ref={ringMat} color={color} transparent opacity={0} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
    </group>
  )
}
