import { useRef, useMemo, useEffect, memo } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { CameraControls, Stars, Html } from '@react-three/drei'
import * as THREE from 'three'
import { Earth, SUN_DIRECTION } from './Earth'
import { EARTH_RADIUS, latLonToVec3 } from './sceneConfig'
import { PostFX } from './effects'
import { propagateGeo, GROUP_META, type TrackedSat, type GeoPosition } from '../lib/tle'

const EARTH_KM = 6371
const WORLD_UP = new THREE.Vector3(0, 1, 0)

function scenePos(lat: number, lon: number, altKm: number, target?: THREE.Vector3) {
  const r = EARTH_RADIUS * ((EARTH_KM + altKm) / EARTH_KM)
  const v = latLonToVec3(lat, lon, r)
  if (target) {
    target.copy(v)
    return target
  }
  return v
}

function SatField({
  sats,
  selected,
  speed,
  onTelemetry,
  controls,
}: {
  sats: TrackedSat[]
  selected: number | null
  speed: number
  onTelemetry: (t: { time: Date; geo: GeoPosition | null }) => void
  controls: React.RefObject<CameraControls | null>
}) {
  const geomRef = useRef<THREE.BufferGeometry>(null)
  const markerRef = useRef<THREE.Group>(null)
  const simTime = useRef<number>(Date.now())
  const lastReport = useRef<number>(0)
  const pendingFocus = useRef<boolean>(false)
  const tmp = useMemo(() => new THREE.Vector3(), [])
  const selPos = useMemo(() => new THREE.Vector3(), [])

  const { positions, colors } = useMemo(() => {
    return {
      positions: new Float32Array(sats.length * 3),
      colors: new Float32Array(sats.length * 3),
    }
  }, [sats.length])

  // Static colors by group.
  useEffect(() => {
    const c = new THREE.Color()
    sats.forEach((s, i) => {
      c.set(GROUP_META[s.group].color)
      colors[i * 3] = c.r
      colors[i * 3 + 1] = c.g
      colors[i * 3 + 2] = c.b
    })
    if (geomRef.current) geomRef.current.attributes.color.needsUpdate = true
  }, [sats, colors])

  // When the selection changes, request a camera fly-to on the next frame
  // (so we use the satellite's freshly-propagated position).
  useEffect(() => {
    if (selected !== null) pendingFocus.current = true
  }, [selected])

  useFrame((_, delta) => {
    simTime.current += delta * 1000 * speed
    const date = new Date(simTime.current)

    let selGeo: GeoPosition | null = null
    let haveSelPos = false
    for (let i = 0; i < sats.length; i++) {
      const geo = propagateGeo(sats[i].satrec, date)
      if (!geo) {
        // park invalid sats at origin (hidden inside Earth)
        positions[i * 3] = 0
        positions[i * 3 + 1] = 0
        positions[i * 3 + 2] = 0
        continue
      }
      scenePos(geo.latDeg, geo.lonDeg, geo.altKm, tmp)
      positions[i * 3] = tmp.x
      positions[i * 3 + 1] = tmp.y
      positions[i * 3 + 2] = tmp.z
      if (i === selected) {
        selGeo = geo
        selPos.copy(tmp)
        haveSelPos = true
        if (markerRef.current) markerRef.current.position.copy(tmp)
      }
    }
    if (geomRef.current) geomRef.current.attributes.position.needsUpdate = true

    // Smoothly frame the selected satellite once its position is known.
    if (pendingFocus.current && haveSelPos && controls.current) {
      const r = selPos.length()
      const n = selPos.clone().normalize()
      let tangent = new THREE.Vector3().crossVectors(n, WORLD_UP)
      if (tangent.lengthSq() < 1e-4) tangent.set(1, 0, 0)
      tangent.normalize()
      // Sit outward from the satellite looking back toward Earth, so the globe
      // stays in the background for context (even for distant GEO objects).
      // A small tangential/vertical offset gives a 3/4 view rather than head-on.
      const dist = THREE.MathUtils.clamp(r * 0.32, 2.2, 5.5)
      const cam = selPos
        .clone()
        .add(n.clone().multiplyScalar(dist * 0.95))
        .add(tangent.multiplyScalar(dist * 0.35))
        .add(WORLD_UP.clone().multiplyScalar(dist * 0.25))
      controls.current.setLookAt(cam.x, cam.y, cam.z, selPos.x, selPos.y, selPos.z, true)
      pendingFocus.current = false
    }

    // Report telemetry ~4x/sec.
    if (simTime.current - lastReport.current > 250) {
      lastReport.current = simTime.current
      onTelemetry({ time: date, geo: selGeo })
    }
  })

  const selName = selected !== null ? sats[selected]?.name : undefined
  const selColor = selected !== null && sats[selected] ? GROUP_META[sats[selected].group].color : '#38e1ff'

  return (
    <>
      <points>
        <bufferGeometry ref={geomRef}>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
          <bufferAttribute attach="attributes-color" args={[colors, 3]} />
        </bufferGeometry>
        {/* Constant screen-size dots so distant GEO objects stay visible. */}
        <pointsMaterial size={5} vertexColors sizeAttenuation={false} transparent opacity={0.95} toneMapped={false} />
      </points>

      {selName && (
        <group ref={markerRef}>
          {/* Constant-size HUD marker: a reticle on the object + its name. */}
          <Html center zIndexRange={[60, 0]} className="pointer-events-none select-none">
            <div className="flex -translate-y-px items-center gap-2">
              <span className="relative flex h-4 w-4 items-center justify-center">
                <span
                  className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60"
                  style={{ backgroundColor: selColor }}
                />
                <span
                  className="relative inline-flex h-2.5 w-2.5 rounded-full ring-2 ring-space-900"
                  style={{ backgroundColor: selColor }}
                />
              </span>
              <span
                className="whitespace-nowrap rounded border bg-space-900/90 px-2 py-0.5 font-mono text-[11px] font-medium shadow-lg"
                style={{ color: selColor, borderColor: selColor + '80' }}
              >
                {selName}
              </span>
            </div>
          </Html>
        </group>
      )}
    </>
  )
}

export const TrackGlobe = memo(function TrackGlobe({
  sats,
  selected,
  speed,
  onTelemetry,
}: {
  sats: TrackedSat[]
  selected: number | null
  speed: number
  onTelemetry: (t: { time: Date; geo: GeoPosition | null }) => void
}) {
  const controls = useRef<CameraControls>(null)
  return (
    <Canvas
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
      camera={{ position: [0, 2.5, 8], fov: 40, near: 0.1, far: 200 }}
      dpr={[1, 2]}
    >
      <color attach="background" args={['#05080f']} />
      <Stars radius={120} depth={60} count={6000} factor={4} saturation={0} fade speed={0.2} />
      <directionalLight position={SUN_DIRECTION.clone().multiplyScalar(10).toArray()} intensity={2.2} />
      <ambientLight intensity={0.2} />
      <hemisphereLight color="#9fc6ff" groundColor="#0a0f1a" intensity={0.25} />
      <Earth rotate={false} />
      <SatField sats={sats} selected={selected} speed={speed} onTelemetry={onTelemetry} controls={controls} />
      <CameraControls ref={controls} makeDefault minDistance={1.5} maxDistance={30} smoothTime={0.6} />
      <PostFX intensity={0.8} threshold={0.6} />
    </Canvas>
  )
})
