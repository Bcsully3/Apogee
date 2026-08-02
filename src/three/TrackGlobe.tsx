import { useRef, useMemo, useEffect, memo } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { CameraControls, Stars, Html } from '@react-three/drei'
import * as THREE from 'three'
import { Earth, SUN_DIRECTION } from './Earth'
import { EARTH_RADIUS, latLonToVec3 } from './sceneConfig'
import { PostFX } from './effects'
import { focusPose, MIN_ORBIT_DISTANCE, MAX_ORBIT_DISTANCE, TRACK_FOV } from './trackCamera'
import { pickSatellite } from './pickSatellite'
import { propagateGeo, GROUP_META, type TrackedSat, type GeoPosition } from '../lib/tle'

const EARTH_KM = 6371

function scenePos(lat: number, lon: number, altKm: number, target?: THREE.Vector3) {
  const r = EARTH_RADIUS * ((EARTH_KM + altKm) / EARTH_KM)
  const v = latLonToVec3(lat, lon, r)
  if (target) {
    target.copy(v)
    return target
  }
  return v
}

/** How far the pointer may travel between down and up and still count as a click. */
const DRAG_SLOP_PX = 5

function SatField({
  sats,
  selected,
  speed,
  onTelemetry,
  onSelect,
  controls,
}: {
  sats: TrackedSat[]
  selected: number | null
  speed: number
  onTelemetry: (t: { time: Date; geo: GeoPosition | null }) => void
  onSelect: (index: number) => void
  controls: React.RefObject<CameraControls | null>
}) {
  const geomRef = useRef<THREE.BufferGeometry>(null)
  const markerRef = useRef<THREE.Group>(null)
  const simTime = useRef<number>(Date.now())
  const lastReport = useRef<number>(0)
  const pendingFocus = useRef<boolean>(false)
  const tmp = useMemo(() => new THREE.Vector3(), [])
  const selPos = useMemo(() => new THREE.Vector3(), [])
  const { camera, gl, size } = useThree()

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

  // Click a dot to select it, exactly like clicking its name in the sidebar.
  // Handled on the canvas element rather than via an r3f object handler: the
  // dots are drawn at a constant screen size, which a world-space raycaster
  // threshold can't model, so picking is done in screen space instead.
  useEffect(() => {
    const el = gl.domElement
    const args = () => ({ positions, count: sats.length, camera, size })
    const local = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      return { x: e.clientX - r.left, y: e.clientY - r.top }
    }

    let downAt: { x: number; y: number } | null = null

    const onDown = (e: PointerEvent) => {
      downAt = e.button === 0 ? local(e) : null
    }

    const onUp = (e: PointerEvent) => {
      const start = downAt
      downAt = null
      if (!start) return
      const at = local(e)
      // A drag is an orbit, not a selection.
      if (Math.hypot(at.x - start.x, at.y - start.y) > DRAG_SLOP_PX) return
      const hit = pickSatellite({ ...args(), pointer: at })
      if (hit !== null) onSelect(hit)
    }

    // Hover feedback so the dots read as clickable.
    const onMove = (e: PointerEvent) => {
      if (downAt) return
      el.style.cursor = pickSatellite({ ...args(), pointer: local(e) }) !== null ? 'pointer' : ''
    }

    el.addEventListener('pointerdown', onDown)
    el.addEventListener('pointerup', onUp)
    el.addEventListener('pointermove', onMove)
    return () => {
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointerup', onUp)
      el.removeEventListener('pointermove', onMove)
      el.style.cursor = ''
    }
  }, [gl, camera, size, positions, sats.length, onSelect])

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

    // Smoothly frame the selected satellite once its position is known. The
    // look-at target stays at Earth centre so dragging always orbits the globe.
    if (pendingFocus.current && haveSelPos && controls.current) {
      const { position, target } = focusPose(selPos)
      controls.current.setLookAt(position.x, position.y, position.z, target.x, target.y, target.z, true)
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
  onSelect,
}: {
  sats: TrackedSat[]
  selected: number | null
  speed: number
  onTelemetry: (t: { time: Date; geo: GeoPosition | null }) => void
  onSelect: (index: number) => void
}) {
  const controls = useRef<CameraControls>(null)
  return (
    <Canvas
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
      camera={{ position: [0, 2.5, 8], fov: TRACK_FOV, near: 0.1, far: 200 }}
      dpr={[1, 2]}
    >
      <color attach="background" args={['#05080f']} />
      <Stars radius={120} depth={60} count={6000} factor={4} saturation={0} fade speed={0.2} />
      <directionalLight position={SUN_DIRECTION.clone().multiplyScalar(10).toArray()} intensity={2.2} />
      <ambientLight intensity={0.2} />
      <hemisphereLight color="#9fc6ff" groundColor="#0a0f1a" intensity={0.25} />
      <Earth rotate={false} />
      <SatField
        sats={sats}
        selected={selected}
        speed={speed}
        onTelemetry={onTelemetry}
        onSelect={onSelect}
        controls={controls}
      />
      <CameraControls
        ref={controls}
        makeDefault
        minDistance={MIN_ORBIT_DISTANCE}
        maxDistance={MAX_ORBIT_DISTANCE}
        smoothTime={0.6}
      />
      <PostFX intensity={0.8} threshold={0.6} />
    </Canvas>
  )
})
