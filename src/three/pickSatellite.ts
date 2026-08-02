/**
 * pickSatellite.ts — screen-space hit testing for the tracker's point cloud.
 *
 * The dots are drawn with `sizeAttenuation={false}`, so they occupy the same
 * few pixels whether they're a 400 km LEO object or a 36,000 km GEO one. A
 * world-space raycaster threshold can't express that — it would make distant
 * objects unclickable and nearby ones grabby. So we project each object to the
 * screen and pick by pixel distance, which is exactly what the eye is doing.
 */
import * as THREE from 'three'
import { EARTH_RADIUS } from './sceneConfig'

/** Click slop in CSS pixels — generous enough for touch, tight enough to stay unambiguous. */
export const PICK_RADIUS_PX = 14

// Objects sit above the surface, so shrink the occluder a hair to keep a
// low-flying satellite on the limb from occluding itself.
const OCCLUDER_RADIUS = EARTH_RADIUS * 0.999

const _p = new THREE.Vector3()
const _view = new THREE.Vector3()
const _seg = new THREE.Vector3()
const _closest = new THREE.Vector3()

/** True when the Earth sits between the camera and `point`. */
function hiddenByEarth(camera: THREE.Camera, point: THREE.Vector3): boolean {
  const eye = camera.position
  _seg.subVectors(point, eye)
  const lenSq = _seg.lengthSq()
  if (lenSq < 1e-12) return false
  // Parameter of the closest approach to the origin along the eye->point segment.
  const t = THREE.MathUtils.clamp(-eye.dot(_seg) / lenSq, 0, 1)
  _closest.copy(eye).addScaledVector(_seg, t)
  return _closest.lengthSq() < OCCLUDER_RADIUS * OCCLUDER_RADIUS
}

export interface PickArgs {
  /** Flat xyz triples, as uploaded to the point cloud. */
  positions: Float32Array
  /** Number of live entries in `positions` (the buffer may be larger). */
  count: number
  camera: THREE.Camera
  /** Pointer position in CSS pixels, relative to the canvas. */
  pointer: { x: number; y: number }
  /** Canvas size in CSS pixels. */
  size: { width: number; height: number }
  radiusPx?: number
}

/**
 * Index of the satellite under the pointer, or null. Objects behind the camera,
 * behind the Earth, or parked at the origin (failed propagation) are skipped.
 * Ties within the slop radius go to the object closest to the pointer, then to
 * the one nearest the camera.
 */
export function pickSatellite({
  positions,
  count,
  camera,
  pointer,
  size,
  radiusPx = PICK_RADIUS_PX,
}: PickArgs): number | null {
  const maxDistSq = radiusPx * radiusPx
  let best: number | null = null
  let bestDistSq = Infinity
  let bestDepth = Infinity

  for (let i = 0; i < count; i++) {
    _p.set(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2])
    if (_p.lengthSq() < 1e-12) continue // never propagated

    // Camera-space z is negative in front of the lens.
    _view.copy(_p).applyMatrix4(camera.matrixWorldInverse)
    if (_view.z >= 0) continue

    const depth = -_view.z
    _p.project(camera)
    const sx = (_p.x * 0.5 + 0.5) * size.width
    const sy = (-_p.y * 0.5 + 0.5) * size.height
    const dx = sx - pointer.x
    const dy = sy - pointer.y
    const distSq = dx * dx + dy * dy
    if (distSq > maxDistSq) continue
    if (distSq > bestDistSq || (distSq === bestDistSq && depth >= bestDepth)) continue

    _p.set(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2])
    if (hiddenByEarth(camera, _p)) continue

    best = i
    bestDistSq = distSq
    bestDepth = depth
  }

  return best
}
