/**
 * Chiptune sound effects synthesised with the Web Audio API (no audio files):
 * a "correct" / "wrong" jingle when an answer is graded, and a fanfare when a
 * set (chapter, exam, mock…) is finished.
 *
 * Browsers only allow audio after a user gesture; every sound here is triggered
 * by a click or key press, so the AudioContext is created lazily on first use.
 */
import { useSyncExternalStore } from 'react'

const KEY = 'hcm202:sound'

function loadEnabled(): boolean {
  try {
    const raw = window.localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as { sfx?: boolean }).sfx !== false : true
  } catch {
    return true
  }
}

let enabled = loadEnabled()
const listeners = new Set<() => void>()

export function useSoundEnabled(): boolean {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    () => enabled,
    () => true,
  )
}

export function toggleSound(): void {
  enabled = !enabled
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ sfx: enabled }))
  } catch {
    // still applies for this visit
  }
  listeners.forEach((fn) => fn())
  if (enabled) playSfx('correct')
}

let ctx: AudioContext | null = null
let bus: GainNode | null = null

function audio(): { ctx: AudioContext; bus: GainNode } | null {
  if (ctx && bus) {
    if (ctx.state === 'suspended') void ctx.resume()
    return { ctx, bus }
  }
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  try {
    ctx = new Ctor()
    bus = ctx.createGain()
    bus.gain.value = 0.5
    bus.connect(ctx.destination)
    return { ctx, bus }
  } catch (error) {
    console.warn('[sound] Web Audio unavailable', error)
    return null
  }
}

const midi = (n: number): number => 440 * 2 ** ((n - 69) / 12)

interface Note {
  n: number
  at: number
  dur: number
  type?: OscillatorType
  vol?: number
  slideTo?: number
}

function play(notes: Note[]): void {
  const a = audio()
  if (!a) return
  const now = a.ctx.currentTime
  for (const { n, at, dur, type = 'square', vol = 0.14, slideTo } of notes) {
    const t0 = now + at
    const osc = a.ctx.createOscillator()
    const env = a.ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(midi(n), t0)
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(midi(slideTo), t0 + dur)
    env.gain.setValueAtTime(0.0001, t0)
    env.gain.exponentialRampToValueAtTime(vol, t0 + 0.005)
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
    osc.connect(env)
    env.connect(a.bus)
    osc.start(t0)
    osc.stop(t0 + dur + 0.02)
  }
}

export type Sfx = 'correct' | 'wrong' | 'finish-great' | 'finish-ok' | 'finish-bad'

const SOUNDS: Record<Sfx, Note[]> = {
  // quick rising arpeggio + sparkle
  correct: [
    ...[72, 76, 79, 84].map((n, i) => ({ n, at: i * 0.07, dur: 0.14 })),
    { n: 96, at: 0.3, dur: 0.25, type: 'triangle' as const, vol: 0.12 },
  ],
  // two falling "bwong"s
  wrong: [
    { n: 63, at: 0, dur: 0.14 },
    { n: 58, at: 0.16, dur: 0.38, slideTo: 52 },
  ],
  'finish-great': [
    ...[67, 72, 76, 79].map((n, i) => ({ n, at: i * 0.11, dur: 0.16 })),
    { n: 84, at: 0.46, dur: 0.7 },
    { n: 76, at: 0.46, dur: 0.7, type: 'triangle' as const, vol: 0.16 },
    { n: 60, at: 0.46, dur: 0.7, type: 'triangle' as const, vol: 0.18 },
  ],
  'finish-ok': [
    ...[72, 76, 79].map((n, i) => ({ n, at: i * 0.1, dur: 0.16, vol: 0.13 })),
    { n: 84, at: 0.32, dur: 0.4, type: 'triangle' as const },
  ],
  'finish-bad': [
    ...[67, 66, 65].map((n, i) => ({ n, at: i * 0.22, dur: 0.2, vol: 0.12 })),
    { n: 64, at: 0.66, dur: 0.8, vol: 0.12, slideTo: 62 },
  ],
}

export function playSfx(name: Sfx): void {
  if (enabled) play(SOUNDS[name])
}
