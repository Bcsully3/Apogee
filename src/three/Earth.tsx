import { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { EARTH_RADIUS, CLOUD_RADIUS, ATMOSPHERE_RADIUS } from './sceneConfig'

/** Direction from Earth to the Sun, in scene space (drives the day/night terminator). */
const SUN_DIRECTION = new THREE.Vector3(-3, 1.2, 4).normalize()

/**
 * Earth — day/night terminator shader blending a daylight map with a
 * city-lights night map, plus a rotating cloud shell and a fresnel atmosphere.
 */
export function Earth({ rotate = true }: { rotate?: boolean }) {
  const groupRef = useRef<THREE.Group>(null)
  const cloudRef = useRef<THREE.Mesh>(null)

  const [dayMap, nightMap, cloudMap, normalMap, specMap] = useTexture([
    '/textures/earth_atmos_2048.jpg',
    '/textures/earth_lights_2048.png',
    '/textures/earth_clouds_1024.png',
    '/textures/earth_normal_2048.jpg',
    '/textures/earth_specular_2048.jpg',
  ])

  // Improve texture sampling.
  useMemo(() => {
    ;[dayMap, nightMap, cloudMap, normalMap, specMap].forEach((t) => {
      t.anisotropy = 8
      t.colorSpace = THREE.SRGBColorSpace
    })
    normalMap.colorSpace = THREE.NoColorSpace
    specMap.colorSpace = THREE.NoColorSpace
  }, [dayMap, nightMap, cloudMap, normalMap, specMap])

  const surfaceMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        dayMap: { value: dayMap },
        nightMap: { value: nightMap },
        specMap: { value: specMap },
        sunDirection: { value: SUN_DIRECTION },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormalW;
        void main() {
          vUv = uv;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D dayMap;
        uniform sampler2D nightMap;
        uniform sampler2D specMap;
        uniform vec3 sunDirection;
        varying vec2 vUv;
        varying vec3 vNormalW;

        void main() {
          vec3 day = texture2D(dayMap, vUv).rgb;
          vec3 night = texture2D(nightMap, vUv).rgb;
          float ocean = texture2D(specMap, vUv).r;

          float sun = dot(normalize(vNormalW), normalize(sunDirection));
          // Soft, slightly widened terminator — atmospheric scattering carries
          // daylight a little past the geometric terminator.
          float dayAmount = smoothstep(-0.25, 0.15, sun);

          float lit = clamp(sun, 0.0, 1.0);
          // Keep the whole sunlit hemisphere clearly visible, brightening toward
          // the sub-solar point instead of collapsing into a small hot spot.
          vec3 dayLit = day * (0.55 + 0.75 * sqrt(lit));

          // City lights only on the dark side; warm tint.
          vec3 lights = night * 2.0 * vec3(1.0, 0.86, 0.55) * (1.0 - dayAmount);

          // Subtle specular sun-glint on oceans.
          float glint = pow(lit, 8.0) * ocean * 0.2;

          vec3 color = mix(lights, dayLit, dayAmount) + glint;
          // Defensive clamp so no out-of-range / non-finite value can reach bloom.
          gl_FragColor = vec4(clamp(color, 0.0, 4.0), 1.0);
        }
      `,
    })
  }, [dayMap, nightMap, specMap])

  const atmosphereMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.BackSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { sunDirection: { value: SUN_DIRECTION } },
      vertexShader: /* glsl */ `
        varying vec3 vNormalW;
        varying vec3 vViewDir;
        void main() {
          vNormalW = normalize(mat3(modelMatrix) * normal);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vViewDir = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 sunDirection;
        varying vec3 vNormalW;
        varying vec3 vViewDir;
        void main() {
          vec3 N = normalize(vNormalW);
          vec3 V = normalize(vViewDir);
          // clamp the base ≥ 0 — interpolation can push |dot| slightly past 1.0,
          // and pow() of a negative base is NaN (which bloom would smear frame-wide).
          float rim = clamp(1.0 - abs(dot(N, V)), 0.0, 1.0);
          float fres = pow(rim, 2.4);
          float sun = clamp(dot(N, normalize(sunDirection)) + 0.4, 0.0, 1.0);
          vec3 glow = mix(vec3(0.05, 0.25, 0.5), vec3(0.22, 0.74, 1.0), sun);
          float alpha = clamp(fres * (0.5 + 0.5 * sun), 0.0, 1.0);
          gl_FragColor = vec4(glow, alpha);
        }
      `,
    })
  }, [])

  useFrame((_, delta) => {
    if (rotate && groupRef.current) groupRef.current.rotation.y += delta * 0.025
    if (cloudRef.current) cloudRef.current.rotation.y += delta * 0.009
  })

  return (
    <group ref={groupRef}>
      {/* Surface */}
      <mesh material={surfaceMaterial}>
        <sphereGeometry args={[EARTH_RADIUS, 96, 96]} />
      </mesh>

      {/* Clouds */}
      <mesh ref={cloudRef}>
        <sphereGeometry args={[CLOUD_RADIUS, 72, 72]} />
        <meshStandardMaterial
          map={cloudMap}
          alphaMap={cloudMap}
          transparent
          opacity={0.42}
          depthWrite={false}
          blending={THREE.NormalBlending}
        />
      </mesh>

      {/* Atmosphere glow */}
      <mesh material={atmosphereMaterial} scale={ATMOSPHERE_RADIUS / EARTH_RADIUS}>
        <sphereGeometry args={[EARTH_RADIUS, 64, 64]} />
      </mesh>
    </group>
  )
}

export { SUN_DIRECTION }
