/**
 * sceneConfig.ts — shared geometry for the Signal's Journey scene.
 * Units are scene-units (Earth radius = 2). Real values are surfaced as telemetry.
 */
import * as THREE from 'three'

export const EARTH_RADIUS = 2
export const ATMOSPHERE_RADIUS = EARTH_RADIUS * 1.045
export const CLOUD_RADIUS = EARTH_RADIUS * 1.012

/** Convert latitude/longitude (deg) to a point on a sphere of given radius. */
export function latLonToVec3(latDeg: number, lonDeg: number, radius: number): THREE.Vector3 {
  const phi = (90 - latDeg) * (Math.PI / 180)
  const theta = (lonDeg + 180) * (Math.PI / 180)
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta),
  )
}

// Two ground stations on the near hemisphere, framed for the camera.
export const UPLINK_LATLON = { lat: 34, lon: -50 } // transmit (e.g. mid-Atlantic teleport)
export const DOWNLINK_LATLON = { lat: 8, lon: -20 } // receive

export const UPLINK_POS = latLonToVec3(UPLINK_LATLON.lat, UPLINK_LATLON.lon, EARTH_RADIUS)
export const DOWNLINK_POS = latLonToVec3(DOWNLINK_LATLON.lat, DOWNLINK_LATLON.lon, EARTH_RADIUS)

// Geostationary relay — sits out along +Z, slightly above the equatorial plane for framing.
export const SAT_POS = new THREE.Vector3(0.4, 1.4, 6.4)

export type Phase = 'uplink' | 'fspl' | 'atmo' | 'transponder' | 'downlink' | 'demod'
