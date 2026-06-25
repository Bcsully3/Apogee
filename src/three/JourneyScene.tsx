import { useEffect, useRef } from 'react'
import { Canvas } from '@react-three/fiber'
import { CameraControls, Stars } from '@react-three/drei'
import * as THREE from 'three'
import { Earth, SUN_DIRECTION } from './Earth'
import { Satellite } from './Satellite'
import { GroundStation } from './GroundStation'
import { SignalBeam } from './SignalBeam'
import { CoverageBeam } from './CoverageBeam'
import { PostFX, StudioEnvironment } from './effects'
import { UPLINK_POS, DOWNLINK_POS, SAT_POS } from './sceneConfig'
import type { JourneyStep } from '../data/journeySteps'

function Rig({ step }: { step: JourneyStep }) {
  const controls = useRef<CameraControls>(null)

  useEffect(() => {
    const c = controls.current
    if (!c) return
    const [px, py, pz] = step.camera.pos
    const [tx, ty, tz] = step.camera.target
    c.setLookAt(px, py, pz, tx, ty, tz, true)
  }, [step])

  return (
    <CameraControls
      ref={controls}
      makeDefault
      minDistance={1.2}
      maxDistance={16}
      smoothTime={0.85}
      draggingSmoothTime={0.18}
    />
  )
}

function SceneContents({ step }: { step: JourneyStep }) {
  const phase = step.phase
  const uplinkActive = ['uplink', 'fspl', 'atmo', 'transponder'].includes(phase)
  const downlinkActive = ['downlink', 'demod'].includes(phase)

  return (
    <>
      <Rig step={step} />

      <StudioEnvironment />
      <Stars radius={120} depth={60} count={6000} factor={4} saturation={0} fade speed={0.4} />

      {/* Key light from the "sun" + soft fill so the dark side isn't fully black. */}
      <directionalLight position={SUN_DIRECTION.clone().multiplyScalar(10).toArray()} intensity={2.4} />
      <ambientLight intensity={0.18} />
      <hemisphereLight color="#9fc6ff" groundColor="#0a0f1a" intensity={0.25} />

      <Earth rotate={false} />

      <GroundStation position={UPLINK_POS} color="#38e1ff" active={['uplink', 'fspl', 'atmo'].includes(phase)} />
      <GroundStation position={DOWNLINK_POS} color="#ffb547" active={downlinkActive} />

      <Satellite position={SAT_POS} active={phase === 'transponder'} />

      {/* Uplink: ground → satellite */}
      <SignalBeam from={UPLINK_POS} to={SAT_POS} color="#38e1ff" active={uplinkActive} speed={0.35} packets={6} curve={0.35} />

      {/* Downlink: satellite → ground */}
      <SignalBeam from={SAT_POS} to={DOWNLINK_POS} color="#ffb547" active={downlinkActive} speed={0.4} packets={6} curve={-0.35} />

      {/* Spot-beam footprint */}
      <CoverageBeam from={SAT_POS} to={DOWNLINK_POS} active={downlinkActive} />

      <PostFX />
    </>
  )
}

export function JourneyScene({ step }: { step: JourneyStep }) {
  return (
    <Canvas
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
      camera={{ position: [-1.1, 1.3, 3.6], fov: 42, near: 0.1, far: 200 }}
      dpr={[1, 2]}
    >
      <color attach="background" args={['#04060d']} />
      <fog attach="fog" args={['#04060d', 18, 60]} />
      <SceneContents step={step} />
    </Canvas>
  )
}
