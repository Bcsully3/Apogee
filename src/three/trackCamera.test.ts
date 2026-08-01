import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { EARTH_RADIUS, latLonToVec3 } from './sceneConfig'
import { focusPose, MIN_ORBIT_DISTANCE, TRACK_FOV } from './trackCamera'

const EARTH_KM = 6371
/** Scene-space radius for a satellite at the given altitude. */
const radiusFor = (altKm: number) => EARTH_RADIUS * ((EARTH_KM + altKm) / EARTH_KM)

const CASES = [
  { name: 'LEO (ISS, 420 km)', pos: latLonToVec3(28, -80, radiusFor(420)) },
  { name: 'LEO polar (800 km)', pos: latLonToVec3(89.9, 15, radiusFor(800)) },
  { name: 'MEO (GPS, 20200 km)', pos: latLonToVec3(-55, 120, radiusFor(20200)) },
  { name: 'GEO (35786 km)', pos: latLonToVec3(0, 0, radiusFor(35786)) },
]

describe('focusPose', () => {
  for (const { name, pos } of CASES) {
    describe(name, () => {
      const { position, target } = focusPose(pos)

      it('orbits about Earth centre, never the satellite', () => {
        expect(target.length()).toBe(0)
      })

      it('keeps the camera outside the Earth', () => {
        expect(position.length()).toBeGreaterThanOrEqual(MIN_ORBIT_DISTANCE)
        expect(MIN_ORBIT_DISTANCE).toBeGreaterThan(EARTH_RADIUS)
      })

      it('sits outward of the satellite so the globe stays behind it', () => {
        expect(position.length()).toBeGreaterThan(pos.length())
      })

      it('keeps the whole globe inside the vertical field of view', () => {
        const earthHalfAngle = THREE.MathUtils.radToDeg(Math.asin(EARTH_RADIUS / position.length()))
        expect(earthHalfAngle).toBeLessThan(TRACK_FOV / 2)
      })

      it('holds the satellite inside the vertical field of view', () => {
        const view = target.clone().sub(position).normalize()
        const toSat = pos.clone().sub(position)
        const offsetDeg = THREE.MathUtils.radToDeg(view.angleTo(toSat))
        expect(offsetDeg).toBeLessThan(TRACK_FOV / 2)
      })
    })
  }

  it('gives an off-axis 3/4 view rather than a head-on one', () => {
    const pos = latLonToVec3(28, -80, radiusFor(420))
    const { position } = focusPose(pos)
    const offAxisDeg = THREE.MathUtils.radToDeg(position.angleTo(pos))
    expect(offAxisDeg).toBeGreaterThan(5)
  })

  it('stays within the controls dolly range', () => {
    for (const { pos } of CASES) {
      expect(focusPose(pos).position.length()).toBeLessThanOrEqual(30)
    }
  })
})
