/**
 * The island on the home and result pages. Shows the 3D scene when the browser has
 * WebGL, and the flat SVG drawing while that chunk loads, when WebGL is missing, or
 * if the scene crashes or loses its GPU context.
 */
import * as m from 'motion/react-m'
import { Component, Suspense, lazy, useEffect, useMemo, useState, type ReactNode } from 'react'
import { onIdle } from '../../lib/idle'
import type { IslandLevel } from '../progress/mastery'
import { IslandStill } from './IslandStill'
import { describeIsland, islandPlan } from './islandPlan'

const Island3D = lazy(() => import('./Island3D'))

let webglCache: boolean | null = null
function hasWebGL(): boolean {
  if (webglCache !== null) return webglCache
  try {
    // jsdom and very old browsers have no WebGL at all; skip the canvas probe there
    if (typeof window === 'undefined' || typeof window.WebGLRenderingContext === 'undefined') return (webglCache = false)
    const canvas = document.createElement('canvas')
    webglCache = Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'))
  } catch {
    webglCache = false
  }
  return webglCache
}

class SceneBoundary extends Component<{ fallback: ReactNode; onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: unknown) {
    console.warn('[island] 3D scene failed, showing the flat island', error)
    this.props.onError()
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

interface IslandProps {
  level: IslandLevel
  levelName: string
  /** chapter ids whose score reached the completion mark */
  clusters: readonly number[]
  className?: string
}

export function Island({ level, levelName, clusters, className }: IslandProps) {
  const [broken, setBroken] = useState(false)
  // fetch the 3D chunk (three.js) only after first paint, so it never competes with the
  // fonts and app code on a slow connection; the flat island shows until then
  const [want3d, setWant3d] = useState(false)
  useEffect(() => onIdle(() => setWant3d(true), 1500), [])
  const plan = useMemo(() => islandPlan(level, clusters), [level, clusters])
  const label = describeIsland(plan, levelName)

  const still = (
    <m.div animate={{ y: [0, -10, 0] }} transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }} className={className}>
      <IslandStill level={level} clusters={clusters} label={label} className="h-auto w-full" />
    </m.div>
  )
  if (broken || !want3d || !hasWebGL()) return still

  return (
    <SceneBoundary fallback={still} onError={() => setBroken(true)}>
      <Suspense fallback={still}>
        <Island3D plan={plan} label={label} className={className} onContextLost={() => setBroken(true)} />
      </Suspense>
    </SceneBoundary>
  )
}
