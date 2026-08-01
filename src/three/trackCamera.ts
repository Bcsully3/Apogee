/**
 * trackCamera.ts — camera framing for the live tracker globe.
 *
 * The orbit pivot is always Earth centre: dragging spins the globe, never the
 * selected spacecraft. Selecting a satellite only moves the camera, so a
 * subsequent drag can't swing the eye through the planet.
 */
import * as THREE from 'three'
import { EARTH_RADIUS } from './sceneConfig'

const WORLD_UP = new THREE.Vector3(0, 1, 0)

/** Vertical FOV (deg) of the tracker canvas — framing is checked against it. */
export const TRACK_FOV = 40

/** Closest the camera may dolly in; clears the Earth and its atmosphere shell. */
export const MIN_ORBIT_DISTANCE = EARTH_RADIUS * 1.3

/** Furthest the camera may dolly out. */
export const MAX_ORBIT_DISTANCE = 30

/** The orbit pivot — Earth centre, always. */
export const ORBIT_TARGET = new THREE.Vector3(0, 0, 0)

// Where the satellite should land on screen: 10° off the view axis, tilted up
// and to one side, so the framing reads as a 3/4 view instead of head-on while
// staying comfortably inside the half-FOV.
const SCREEN_OFFSET = THREE.MathUtils.degToRad(10)
const TILT_ROLL = Math.atan2(10, 16)

/**
 * Camera pose that frames `satPos` with the globe behind it.
 * Returns the eye position and the look-at target (Earth centre).
 */
export function focusPose(satPos: THREE.Vector3): { position: THREE.Vector3; target: THREE.Vector3 } {
  const r = satPos.length()
  const n = r > 1e-6 ? satPos.clone().divideScalar(r) : new THREE.Vector3(0, 0, 1)

  // Orthonormal basis around the satellite's radial direction. Over the poles
  // the world-up cross product degenerates, so fall back to a fixed tangent.
  let tangent = new THREE.Vector3().crossVectors(n, WORLD_UP)
  if (tangent.lengthSq() < 1e-6) tangent.set(1, 0, 0)
  tangent.normalize()
  const bitangent = new THREE.Vector3().crossVectors(tangent, n).normalize()

  // Stand off outward of the satellite: far enough that the globe fills a
  // useful part of the frame for LEO, far enough to clear the object for GEO.
  // The 6.5 floor keeps the whole globe inside a 40° vertical FOV for LEO
  // objects, which sit barely above the surface.
  const dist = THREE.MathUtils.clamp(r * 1.8, 6.5, MAX_ORBIT_DISTANCE - 1)

  // Tilt the eye off the satellite's radial axis by just enough that the object
  // lands SCREEN_OFFSET away from screen centre. Solving the camera–Earth–
  // satellite triangle keeps that offset constant across LEO through GEO,
  // where a fixed tilt would push distant objects out of frame.
  const sinSum = THREE.MathUtils.clamp((dist / Math.max(r, 1e-6)) * Math.sin(SCREEN_OFFSET), -1, 1)
  const tilt = Math.max(Math.asin(sinSum) - SCREEN_OFFSET, 0)

  const axis = tangent.multiplyScalar(Math.cos(TILT_ROLL)).addScaledVector(bitangent, Math.sin(TILT_ROLL))
  const dir = n.multiplyScalar(Math.cos(tilt)).addScaledVector(axis, Math.sin(tilt)).normalize()

  return { position: dir.multiplyScalar(dist), target: ORBIT_TARGET.clone() }
}
