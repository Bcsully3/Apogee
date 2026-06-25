import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

/**
 * Satellite — a detailed stylized GEO comms bird built from primitives:
 * a multi-layer bus with MLI foil and greebles, articulated solar wings,
 * a fed parabolic dish, a secondary horn, thrusters, a radiator, and a beacon.
 * Relies on a scene environment map (see StudioEnvironment) for metallic reflections.
 */
export function Satellite({
  position,
  active = false,
}: {
  position: THREE.Vector3
  active?: boolean
}) {
  const group = useRef<THREE.Group>(null)
  const beacon = useRef<THREE.MeshStandardMaterial>(null)

  useFrame((state) => {
    if (group.current) {
      group.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.2) * 0.15
      group.current.rotation.z = Math.cos(state.clock.elapsedTime * 0.15) * 0.06
    }
    if (beacon.current) {
      beacon.current.emissiveIntensity = 1.5 + Math.sin(state.clock.elapsedTime * 6) * 1.5
    }
  })

  return (
    <group position={position} scale={active ? 0.34 : 0.3}>
      <group ref={group}>
        {/* ---- Bus ---- */}
        <mesh castShadow>
          <boxGeometry args={[0.5, 0.56, 0.5]} />
          <meshStandardMaterial color="#cfd9e8" metalness={0.92} roughness={0.26} envMapIntensity={1.1} />
        </mesh>
        {/* gold MLI foil wrap */}
        <mesh>
          <boxGeometry args={[0.53, 0.3, 0.53]} />
          <meshStandardMaterial color="#d8ad55" metalness={1} roughness={0.2} envMapIntensity={1.35} />
        </mesh>
        {/* darker greeble panels on the faces */}
        {[
          [0, 0.18, 0.251, 0, 0, 0],
          [0, -0.18, 0.251, 0, 0, 0],
          [0.251, 0.1, 0, 0, Math.PI / 2, 0],
          [-0.251, -0.1, 0, 0, Math.PI / 2, 0],
        ].map((p, i) => (
          <mesh key={i} position={[p[0], p[1], p[2]]} rotation={[p[3], p[4], p[5]]}>
            <boxGeometry args={[0.26, 0.12, 0.006]} />
            <meshStandardMaterial color="#33425c" metalness={0.6} roughness={0.5} envMapIntensity={0.8} />
          </mesh>
        ))}
        {/* cyan status strip (blooms) */}
        <mesh position={[0, 0.26, 0.252]}>
          <boxGeometry args={[0.34, 0.02, 0.01]} />
          <meshBasicMaterial color="#38e1ff" toneMapped={false} />
        </mesh>

        {/* ---- Solar wings ---- */}
        {[-1, 1].map((dir) => (
          <group key={dir}>
            {/* boom */}
            <mesh position={[dir * 0.5, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.028, 0.028, 0.5, 10]} />
              <meshStandardMaterial color="#9aa7ba" metalness={0.85} roughness={0.35} envMapIntensity={1} />
            </mesh>
            {/* two-segment wing */}
            {[0.95, 2.05].map((off, j) => (
              <group key={j} position={[dir * off, 0, 0]}>
                <mesh>
                  <boxGeometry args={[1.0, 0.66, 0.022]} />
                  <meshStandardMaterial
                    color="#16335f"
                    metalness={0.45}
                    roughness={0.32}
                    envMapIntensity={0.7}
                    emissive="#0c1f44"
                    emissiveIntensity={0.45}
                  />
                </mesh>
                {/* cell grid */}
                <mesh position={[0, 0, 0.013]}>
                  <boxGeometry args={[1.0, 0.66, 0.001]} />
                  <meshStandardMaterial color="#2f5aa0" wireframe transparent opacity={0.35} />
                </mesh>
                {/* bright reflective frame */}
                <mesh position={[0, 0, 0.012]}>
                  <boxGeometry args={[1.02, 0.68, 0.004]} />
                  <meshStandardMaterial color="#aebfd6" metalness={0.9} roughness={0.25} envMapIntensity={1.1} wireframe />
                </mesh>
              </group>
            ))}
          </group>
        ))}

        {/* ---- Earth-facing communications dish (−Z) ---- */}
        <group position={[0, -0.05, -0.42]} rotation={[Math.PI / 2.1, 0, 0]}>
          <mesh>
            <sphereGeometry args={[0.3, 28, 28, 0, Math.PI * 2, 0, Math.PI / 2.4]} />
            <meshStandardMaterial color="#eef3fa" metalness={0.55} roughness={0.22} envMapIntensity={1.1} side={THREE.DoubleSide} />
          </mesh>
          {/* feed tripod */}
          {[0, 1, 2].map((k) => {
            const a = (k / 3) * Math.PI * 2
            return (
              <mesh key={k} position={[Math.cos(a) * 0.12, 0.16, Math.sin(a) * 0.12]} rotation={[0, 0, 0]}>
                <cylinderGeometry args={[0.006, 0.006, 0.34, 6]} />
                <meshStandardMaterial color="#b8c4d6" metalness={0.8} roughness={0.3} envMapIntensity={1} />
              </mesh>
            )
          })}
          {/* feed horn at focus */}
          <mesh position={[0, 0.32, 0]}>
            <coneGeometry args={[0.05, 0.1, 12]} />
            <meshStandardMaterial color="#d8ad55" metalness={1} roughness={0.25} envMapIntensity={1.3} />
          </mesh>
        </group>

        {/* ---- Secondary high-gain horn (top) ---- */}
        <group position={[0.12, 0.34, 0.08]} rotation={[-0.4, 0, 0]}>
          <mesh>
            <cylinderGeometry args={[0.02, 0.055, 0.16, 12]} />
            <meshStandardMaterial color="#c9d4e2" metalness={0.9} roughness={0.28} envMapIntensity={1.1} />
          </mesh>
        </group>

        {/* ---- Radiator panel (side) ---- */}
        <mesh position={[0, 0, 0.3]} rotation={[0, 0, 0]}>
          <boxGeometry args={[0.42, 0.46, 0.012]} />
          <meshStandardMaterial color="#e8edf4" metalness={0.3} roughness={0.6} envMapIntensity={0.6} />
        </mesh>

        {/* ---- Thrusters (back) ---- */}
        {[-0.12, 0.12].map((x) => (
          <mesh key={x} position={[x, -0.3, 0.12]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.04, 0.1, 12, 1, true]} />
            <meshStandardMaterial color="#7a8699" metalness={0.85} roughness={0.4} envMapIntensity={0.9} side={THREE.DoubleSide} />
          </mesh>
        ))}

        {/* ---- Beacon ---- */}
        <mesh position={[0, 0.34, 0]}>
          <sphereGeometry args={[0.045, 12, 12]} />
          <meshStandardMaterial
            ref={beacon}
            color="#ff5c5c"
            emissive="#ff3b3b"
            emissiveIntensity={2}
            toneMapped={false}
          />
        </mesh>
      </group>
    </group>
  )
}
