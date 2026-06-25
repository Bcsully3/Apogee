import { describe, it, expect } from 'vitest'
import { latLonToVec3, EARTH_RADIUS } from './sceneConfig'

describe('latLonToVec3 — lat/lon → point on a sphere', () => {
  it('always lands exactly on the sphere of the given radius', () => {
    for (const [lat, lon] of [[0, 0], [45, -120], [-33.9, 151.2], [78.2, 15.4]]) {
      expect(latLonToVec3(lat, lon, EARTH_RADIUS).length()).toBeCloseTo(EARTH_RADIUS, 6)
    }
  })
  it('maps the north pole to +Y and the south pole to −Y', () => {
    const n = latLonToVec3(90, 0, EARTH_RADIUS)
    const s = latLonToVec3(-90, 0, EARTH_RADIUS)
    expect(n.y).toBeCloseTo(EARTH_RADIUS, 6)
    expect(s.y).toBeCloseTo(-EARTH_RADIUS, 6)
    expect(Math.hypot(n.x, n.z)).toBeCloseTo(0, 6)
  })
  it('places the equator on the y = 0 plane', () => {
    for (const lon of [-180, -90, 0, 90, 180]) {
      expect(latLonToVec3(0, lon, EARTH_RADIUS).y).toBeCloseTo(0, 6)
    }
  })
  it('scales linearly with radius', () => {
    const a = latLonToVec3(30, 40, 1)
    const b = latLonToVec3(30, 40, 3)
    expect(b.x).toBeCloseTo(a.x * 3, 6)
    expect(b.y).toBeCloseTo(a.y * 3, 6)
    expect(b.z).toBeCloseTo(a.z * 3, 6)
  })
})
