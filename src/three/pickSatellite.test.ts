import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { EARTH_RADIUS } from './sceneConfig'
import { pickSatellite } from './pickSatellite'
import { TRACK_FOV } from './trackCamera'

const SIZE = { width: 1000, height: 800 }

function makeCamera(pos = new THREE.Vector3(0, 0, 10)) {
  const cam = new THREE.PerspectiveCamera(TRACK_FOV, SIZE.width / SIZE.height, 0.1, 200)
  cam.position.copy(pos)
  cam.lookAt(0, 0, 0)
  cam.updateMatrixWorld(true)
  return cam
}

/** Screen-space pixel coordinates of a world point, matching the picker's projection. */
function screenOf(p: THREE.Vector3, camera: THREE.Camera) {
  const ndc = p.clone().project(camera)
  return { x: (ndc.x * 0.5 + 0.5) * SIZE.width, y: (-ndc.y * 0.5 + 0.5) * SIZE.height }
}

function buffer(points: THREE.Vector3[]) {
  const a = new Float32Array(points.length * 3)
  points.forEach((p, i) => {
    a[i * 3] = p.x
    a[i * 3 + 1] = p.y
    a[i * 3 + 2] = p.z
  })
  return a
}

const NEAR_SIDE = new THREE.Vector3(0, 0, EARTH_RADIUS + 1) // between camera and Earth
const FAR_SIDE = new THREE.Vector3(0, 0, -(EARTH_RADIUS + 1)) // hidden behind Earth
const LIMB = new THREE.Vector3(EARTH_RADIUS + 2, 0, 0) // off to the side, unobstructed

describe('pickSatellite', () => {
  const camera = makeCamera()

  it('returns the satellite under the pointer', () => {
    const positions = buffer([LIMB, NEAR_SIDE])
    const hit = pickSatellite({ positions, count: 2, camera, pointer: screenOf(NEAR_SIDE, camera), size: SIZE })
    expect(hit).toBe(1)
  })

  it('returns null when the pointer is over empty sky', () => {
    const positions = buffer([NEAR_SIDE])
    const hit = pickSatellite({ positions, count: 1, camera, pointer: { x: 20, y: 20 }, size: SIZE })
    expect(hit).toBeNull()
  })

  it('tolerates a near miss but not a far one', () => {
    const positions = buffer([LIMB])
    const at = screenOf(LIMB, camera)
    const near = pickSatellite({
      positions, count: 1, camera, size: SIZE, pointer: { x: at.x + 8, y: at.y - 6 },
    })
    const far = pickSatellite({
      positions, count: 1, camera, size: SIZE, pointer: { x: at.x + 60, y: at.y },
    })
    expect(near).toBe(0)
    expect(far).toBeNull()
  })

  it('ignores satellites hidden behind the Earth', () => {
    const positions = buffer([FAR_SIDE])
    // The far-side object projects to the same pixel as the near-side one.
    const hit = pickSatellite({ positions, count: 1, camera, pointer: screenOf(NEAR_SIDE, camera), size: SIZE })
    expect(hit).toBeNull()
  })

  it('prefers the visible object when a hidden one shares the pixel', () => {
    const positions = buffer([FAR_SIDE, NEAR_SIDE])
    const hit = pickSatellite({ positions, count: 2, camera, pointer: screenOf(NEAR_SIDE, camera), size: SIZE })
    expect(hit).toBe(1)
  })

  it('picks the nearer object when two visible ones overlap', () => {
    const nearer = new THREE.Vector3(0, 0, EARTH_RADIUS + 4)
    const positions = buffer([NEAR_SIDE, nearer])
    const hit = pickSatellite({ positions, count: 2, camera, pointer: screenOf(nearer, camera), size: SIZE })
    expect(hit).toBe(1)
  })

  it('ignores un-propagated satellites parked at the origin', () => {
    const positions = buffer([new THREE.Vector3(0, 0, 0)])
    const hit = pickSatellite({ positions, count: 1, camera, pointer: screenOf(NEAR_SIDE, camera), size: SIZE })
    expect(hit).toBeNull()
  })

  it('ignores objects behind the camera', () => {
    const behind = new THREE.Vector3(0, 0, 40)
    const positions = buffer([behind])
    // Project while it's in view, then turn the camera away from it.
    const at = screenOf(behind, camera)
    const flipped = makeCamera(new THREE.Vector3(0, 0, 10))
    flipped.lookAt(0, 0, -40)
    flipped.updateMatrixWorld(true)
    const hit = pickSatellite({ positions, count: 1, camera: flipped, pointer: at, size: SIZE })
    expect(hit).toBeNull()
  })

  it('reads only the first `count` entries of an over-allocated buffer', () => {
    const positions = buffer([LIMB, NEAR_SIDE])
    const hit = pickSatellite({ positions, count: 1, camera, pointer: screenOf(NEAR_SIDE, camera), size: SIZE })
    expect(hit).toBeNull()
  })
})
