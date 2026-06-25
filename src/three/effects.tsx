import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import { EffectComposer, Bloom } from '@react-three/postprocessing'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

/**
 * PostFX — selective bloom so emissive elements (signal pulses, beacons, city
 * lights, accents) glow. Tuned to leave the rest of the scene untouched.
 */
export function PostFX({
  intensity = 0.7,
  threshold = 0.88,
}: {
  intensity?: number
  threshold?: number
}) {
  return (
    <EffectComposer multisampling={0}>
      <Bloom
        mipmapBlur
        intensity={intensity}
        luminanceThreshold={threshold}
        luminanceSmoothing={0.25}
        radius={0.75}
      />
    </EffectComposer>
  )
}

/**
 * StudioEnvironment — gives PBR materials (the spacecraft's metal & gold foil)
 * something to reflect, so they read as metallic rather than flat.
 *
 * It bakes a neutral studio environment (three's built-in RoomEnvironment) into
 * scene.environment exactly ONCE via PMREM. This intentionally avoids drei's
 * <Environment>, whose per-frame cubemap render conflicts with the bloom
 * EffectComposer's render targets and causes strobing. No texture download.
 */
export function StudioEnvironment({ intensity = 0.6 }: { intensity?: number }) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl)
    const envScene = new RoomEnvironment()
    const envMap = pmrem.fromScene(envScene, 0.04).texture

    const prevEnv = scene.environment
    const prevIntensity = scene.environmentIntensity
    scene.environment = envMap
    // three r163+ exposes scene.environmentIntensity; guard for safety.
    if ('environmentIntensity' in scene) scene.environmentIntensity = intensity

    return () => {
      scene.environment = prevEnv
      if ('environmentIntensity' in scene) scene.environmentIntensity = prevIntensity
      envMap.dispose()
      pmrem.dispose()
    }
  }, [gl, scene, intensity])

  return null
}
