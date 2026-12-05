/**
 * The floating low-poly island in WebGL (React Three Fiber). Loaded lazily by <Island>,
 * which falls back to the SVG drawing when WebGL is missing or this chunk fails.
 */
import { Float } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useReducedMotion } from 'motion/react'
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { CanvasTexture, Color, MathUtils, type Group } from 'three'
import { cn } from '../../lib/cn'
import { useTheme } from '../theme/theme'
import { buildIslandBody } from './islandGeometry'
import { REST_ROTATION, dragRotation, type IslandPlan, type Rotation, type Spot, type Tree } from './islandPlan'

const TONES = [
  'grass',
  'grass-dark',
  'soil',
  'rock',
  'rock-dark',
  'water',
  'water-dark',
  'pine',
  'pine-dark',
  'leaf',
  'trunk',
  'flower',
] as const
type Tone = (typeof TONES)[number]
type Palette = Record<Tone, Color>

/** island colours come from the design tokens, so light and dark themes stay in step */
function readPalette(): Palette {
  const css = getComputedStyle(document.documentElement)
  return Object.fromEntries(TONES.map((t) => [t, new Color(css.getPropertyValue(`--island-${t}`).trim() || '#888888')])) as Palette
}

const SURFACE = 0.04

function Mat({ color }: { color: Color }) {
  return <meshLambertMaterial color={color} flatShading />
}

function Pine({ x, z, s, p }: Spot & { p: Palette }) {
  return (
    <group position={[x, SURFACE, z]} scale={s}>
      <mesh position={[0, 0.2, 0]}>
        <cylinderGeometry args={[0.07, 0.09, 0.4, 5]} />
        <Mat color={p.trunk} />
      </mesh>
      <mesh position={[0, 0.7, 0]}>
        <coneGeometry args={[0.5, 0.8, 6]} />
        <Mat color={p.pine} />
      </mesh>
      <mesh position={[0, 1.15, 0]} rotation={[0, 0.5, 0]}>
        <coneGeometry args={[0.36, 0.7, 6]} />
        <Mat color={p['pine-dark']} />
      </mesh>
    </group>
  )
}

function RoundTree({ x, z, s, p }: Spot & { p: Palette }) {
  return (
    <group position={[x, SURFACE, z]} scale={s}>
      <mesh position={[0, 0.22, 0]}>
        <cylinderGeometry args={[0.06, 0.08, 0.44, 5]} />
        <Mat color={p.trunk} />
      </mesh>
      <mesh position={[0, 0.72, 0]} rotation={[0.3, 0.6, 0]}>
        <icosahedronGeometry args={[0.42, 0]} />
        <Mat color={p.leaf} />
      </mesh>
    </group>
  )
}

function Sprout({ x, z, p }: Spot & { p: Palette }) {
  return (
    <group position={[x, SURFACE, z]}>
      <mesh position={[-0.06, 0.12, 0]} rotation={[0, 0, 0.6]}>
        <coneGeometry args={[0.06, 0.26, 4]} />
        <Mat color={p.leaf} />
      </mesh>
      <mesh position={[0.06, 0.14, 0]} rotation={[0, 0, -0.5]}>
        <coneGeometry args={[0.06, 0.3, 4]} />
        <Mat color={p['grass-dark']} />
      </mesh>
    </group>
  )
}

function Rock({ x, z, s, p }: Spot & { p: Palette }) {
  return (
    <mesh position={[x, SURFACE + 0.08 * s, z]} scale={[0.32 * s, 0.22 * s, 0.28 * s]} rotation={[0.2, x * 2, 0.1]}>
      <dodecahedronGeometry args={[1, 0]} />
      <Mat color={p.rock} />
    </mesh>
  )
}

function Flower({ x, z, p }: Spot & { p: Palette }) {
  return (
    <mesh position={[x, SURFACE + 0.08, z]}>
      <icosahedronGeometry args={[0.09, 0]} />
      <Mat color={p.flower} />
    </mesh>
  )
}

function Patch({ x, z, r, color }: { x: number; z: number; r: number; color: Color }) {
  return (
    <mesh position={[x, SURFACE, z]} scale={[r, 1, r * 0.8]}>
      <cylinderGeometry args={[1, 1, 0.06, 7]} />
      <Mat color={color} />
    </mesh>
  )
}

/** a completed chapter: a darker meadow, two flowers and a round tree */
function ClusterMark({ x, z, p }: { x: number; z: number; p: Palette }) {
  return (
    <group>
      {/* a low mound, so each chapter reads as its own little garden */}
      <mesh position={[x, SURFACE + 0.04, z]} scale={[0.55, 1, 0.45]}>
        <cylinderGeometry args={[0.72, 1, 0.16, 7]} />
        <Mat color={p['grass-dark']} />
      </mesh>
      <group position={[0, 0.12, 0]}>
        <Flower x={x - 0.3} z={z + 0.16} s={1} p={p} />
        <Flower x={x + 0.28} z={z + 0.1} s={1} p={p} />
        <Flower x={x + 0.05} z={z + 0.28} s={1} p={p} />
        <RoundTree x={x - 0.02} z={z - 0.08} s={0.7} p={p} />
      </group>
    </group>
  )
}

function TreeMesh({ tree, p }: { tree: Tree; p: Palette }) {
  return tree.kind === 'pine' ? <Pine {...tree} p={p} /> : <RoundTree {...tree} p={p} />
}

function IslandModel({ plan, p }: { plan: IslandPlan; p: Palette }) {
  const body = useMemo(() => buildIslandBody(), [])
  useEffect(
    () => () => {
      Object.values(body).forEach((g) => g.dispose())
    },
    [body],
  )
  return (
    <group>
      <mesh geometry={body.top}>
        <Mat color={plan.ground === 'soil' ? p.soil : p.grass} />
      </mesh>
      <mesh geometry={body.side}>
        <Mat color={p.soil} />
      </mesh>
      <mesh geometry={body.rock}>
        <Mat color={p.rock} />
      </mesh>
      <mesh geometry={body.rockDark}>
        <Mat color={p['rock-dark']} />
      </mesh>

      {plan.patches.map((s) => (
        <Patch key={`p${s.x}`} x={s.x} z={s.z} r={s.r} color={p.grass} />
      ))}
      {plan.pond && (
        <group>
          <Patch x={plan.pond.x} z={plan.pond.z} r={plan.pond.r + 0.12} color={p['water-dark']} />
          <mesh position={[plan.pond.x, SURFACE + 0.02, plan.pond.z]} scale={[plan.pond.r, 1, plan.pond.r * 0.8]}>
            <cylinderGeometry args={[1, 1, 0.06, 7]} />
            <Mat color={p.water} />
          </mesh>
        </group>
      )}
      {plan.rocks.map((s) => (
        <Rock key={`r${s.x}`} {...s} p={p} />
      ))}
      {plan.sprouts.map((s) => (
        <Sprout key={`s${s.x}`} {...s} p={p} />
      ))}
      {plan.flowers.map((s) => (
        <Flower key={`f${s.x}`} {...s} p={p} />
      ))}
      {plan.clusters.map((c) => (
        <ClusterMark key={`c${c.chapter}`} x={c.x} z={c.z} p={p} />
      ))}
      {plan.trees.map((t) => (
        <TreeMesh key={`t${t.x}-${t.z}`} tree={t} p={p} />
      ))}
    </group>
  )
}

/** soft round shadow on the "ground" below the floating island */
function GroundShadow() {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 128
    const ctx = canvas.getContext('2d')
    if (ctx) {
      const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
      g.addColorStop(0, 'rgba(14,42,30,0.35)')
      g.addColorStop(1, 'rgba(14,42,30,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, 128, 128)
    }
    return new CanvasTexture(canvas)
  }, [])
  useEffect(() => () => texture.dispose(), [texture])
  return (
    <mesh position={[0, -4.3, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[5, 3.2, 1]}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} />
    </mesh>
  )
}

/** eases the island towards the dragged rotation; asks for frames only while moving */
function Rig({ target, onReady, children }: { target: React.RefObject<Rotation>; onReady: (invalidate: () => void) => void; children: React.ReactNode }) {
  const ref = useRef<Group>(null)
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => onReady(invalidate), [invalidate, onReady])
  useFrame((_, delta) => {
    const g = ref.current
    if (!g) return
    const { yaw, pitch } = target.current
    const k = 1 - Math.exp(-delta * 8)
    g.rotation.y = MathUtils.lerp(g.rotation.y, yaw, k)
    g.rotation.x = MathUtils.lerp(g.rotation.x, pitch, k)
    if (Math.abs(g.rotation.y - yaw) > 0.001 || Math.abs(g.rotation.x - pitch) > 0.001) invalidate()
  })
  return (
    <group ref={ref} rotation={[REST_ROTATION.pitch, REST_ROTATION.yaw, 0]}>
      {children}
    </group>
  )
}

/** pause rendering while the island is scrolled out of view */
function useInView(ref: React.RefObject<HTMLElement | null>): boolean {
  const [inView, setInView] = useState(true)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting))
    io.observe(el)
    return () => io.disconnect()
  }, [ref])
  return inView
}

export interface Island3DProps {
  plan: IslandPlan
  label: string
  className?: string
  onContextLost: () => void
}

export default function Island3D({ plan, label, className, onContextLost }: Island3DProps) {
  const reduced = useReducedMotion() ?? false
  const theme = useTheme()
  // re-read the token colours whenever the theme flips
  const palette = useMemo(() => {
    void theme
    return readPalette()
  }, [theme])
  const wrapRef = useRef<HTMLDivElement>(null)
  const inView = useInView(wrapRef)
  // written by pointer events, read every frame by <Rig>
  const target = useRef<Rotation>(REST_ROTATION)
  const pointer = useRef<{ id: number; x: number; y: number; from: Rotation } | null>(null)
  const invalidateRef = useRef<() => void>(() => {})
  const onReady = useMemo(() => (fn: () => void) => (invalidateRef.current = fn), [])

  const release = () => {
    pointer.current = null
    target.current = REST_ROTATION // springs back to the composed view
    invalidateRef.current()
  }
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    pointer.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from: target.current }
  }
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const start = pointer.current
    if (!start || start.id !== e.pointerId) return
    const box = e.currentTarget.getBoundingClientRect()
    target.current = dragRotation(start.from, e.clientX - start.x, e.clientY - start.y, box.width, box.height)
    invalidateRef.current()
  }

  return (
    <div
      ref={wrapRef}
      role="img"
      aria-label={label}
      className={cn('relative aspect-[400/282] cursor-grab touch-pan-y select-none active:cursor-grabbing', className)}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <Canvas
        aria-hidden="true"
        flat
        dpr={[1, 2]}
        frameloop={inView && !reduced ? 'always' : 'demand'}
        camera={{ position: [0, 4.6, 11.6], fov: 30 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
        onCreated={({ camera, gl }) => {
          camera.lookAt(0, -0.95, 0)
          gl.domElement.addEventListener('webglcontextlost', onContextLost, { once: true })
        }}
      >
        <hemisphereLight args={['#ffffff', '#cfe9d8', 1.5]} />
        <directionalLight position={[4, 8, 6]} intensity={2.1} />
        <GroundShadow />
        <Float enabled={!reduced} speed={1.4} rotationIntensity={0.12} floatIntensity={0.7} floatingRange={[-0.15, 0.15]}>
          <Rig target={target} onReady={onReady}>
            <IslandModel plan={plan} p={palette} />
          </Rig>
        </Float>
      </Canvas>
    </div>
  )
}
