import { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { Line } from '@react-three/drei'
import * as THREE from 'three'

const Y_AXIS = new THREE.Vector3(0, 1, 0)

/**
 * SignalBeam — a faint static path plus "comet" packets of energy that stream
 * from `from` to `to`. Each packet is a hot core with a tail aligned to the
 * path tangent, so with bloom enabled it reads as a glowing signal pulse.
 * The tail is derived from the curve (not motion history), so looping is seamless.
 */
export function SignalBeam({
  from,
  to,
  color = '#38e1ff',
  packets = 5,
  speed = 0.5,
  active = true,
  curve = 0,
}: {
  from: THREE.Vector3
  to: THREE.Vector3
  color?: string
  packets?: number
  speed?: number
  active?: boolean
  /** lateral bow of the path (0 = straight line) */
  curve?: number
}) {
  // Build a (possibly bowed) quadratic path.
  const { points, curveObj } = useMemo(() => {
    const mid = from.clone().lerp(to, 0.5)
    if (curve !== 0) {
      const dir = to.clone().sub(from).normalize()
      const side = new THREE.Vector3().crossVectors(dir, mid.clone().normalize()).normalize()
      mid.add(side.multiplyScalar(curve))
    }
    const c = new THREE.QuadraticBezierCurve3(from.clone(), mid, to.clone())
    return { points: c.getPoints(48), curveObj: c }
  }, [from, to, curve])

  const headColor = useMemo(() => new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.55), [color])

  const groups = useRef<THREE.Group[]>([])
  const heads = useRef<THREE.Material[]>([])
  const tails = useRef<THREE.Material[]>([])
  const quat = useMemo(() => new THREE.Quaternion(), [])
  const tan = useMemo(() => new THREE.Vector3(), [])

  useFrame((state) => {
    if (!active) return
    const t = state.clock.elapsedTime * speed
    for (let i = 0; i < packets; i++) {
      const g = groups.current[i]
      if (!g) continue
      const u = (t + i / packets) % 1
      curveObj.getPoint(u, g.position)
      curveObj.getTangent(u, tan)
      quat.setFromUnitVectors(Y_AXIS, tan)
      g.quaternion.copy(quat)
      const fade = Math.sin(u * Math.PI)
      const hm = heads.current[i]
      const tm = tails.current[i]
      if (hm) hm.opacity = fade
      if (tm) tm.opacity = fade * 0.6
    }
  })

  if (!active) return null

  return (
    <group>
      <Line points={points} color={color} lineWidth={1} transparent opacity={0.18} />
      {Array.from({ length: packets }).map((_, i) => (
        <group
          key={i}
          ref={(el) => {
            if (el) groups.current[i] = el
          }}
        >
          {/* tail (ellipsoid trailing behind the head, along −Y / path tangent) */}
          <mesh position={[0, -0.1, 0]} scale={[0.012, 0.1, 0.012]}>
            <sphereGeometry args={[1, 10, 10]} />
            <meshStandardMaterial
              ref={(m) => {
                if (m) tails.current[i] = m
              }}
              color="#000000"
              emissive={color}
              emissiveIntensity={1.8}
              transparent
              opacity={0.6}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
          {/* hot HDR head — bright enough to bloom above the threshold */}
          <mesh>
            <sphereGeometry args={[0.022, 12, 12]} />
            <meshStandardMaterial
              ref={(m) => {
                if (m) heads.current[i] = m
              }}
              color="#000000"
              emissive={headColor}
              emissiveIntensity={3.2}
              transparent
              opacity={0.95}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}
    </group>
  )
}
