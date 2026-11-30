/**
 * Chiptune sound engine built on the Web Audio API — every sound is synthesised,
 * so there are no audio files to load or license.
 *
 * - SFX: select, correct, wrong, navigation, finish fanfares, timer ticks.
 * - Music: an original, looping lo-fi chiptune (4-bar progression) driven by a
 *   look-ahead scheduler.
 *
 * Browsers only allow audio after a user gesture, so the AudioContext is created
 * lazily from the first sound/toggle triggered by a click or key press.
 */
import { useSyncExternalStore } from 'react'

export interface SoundSettings {
  sfx: boolean
  music: boolean
}

const KEY = 'hcm202:sound'
const DEFAULTS: SoundSettings = { sfx: true, music: false }

function loadSettings(): SoundSettings {
  try {
    const raw = window.localStorage.getItem(KEY)
    return raw ? { ...DEFAULTS, ...(JSON.parse(raw) as Partial<SoundSettings>) } : DEFAULTS
  } catch {
    return DEFAULTS
  }
}

let settings: SoundSettings = loadSettings()
const listeners = new Set<() => void>()

function setSettings(next: SoundSettings): void {
  settings = next
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // settings still apply for this visit
  }
  listeners.forEach((fn) => fn())
}

export function useSoundSettings(): SoundSettings {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    () => settings,
    () => DEFAULTS,
  )
}

/* ───────────────────────── audio graph ───────────────────────── */

interface Graph {
  ctx: AudioContext
  sfxBus: GainNode
  musicBus: GainNode
}

let graph: Graph | null = null

function getGraph(): Graph | null {
  if (graph) {
    if (graph.ctx.state === 'suspended') void graph.ctx.resume()
    return graph
  }
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  try {
    const ctx = new Ctor()
    const master = ctx.createGain()
    master.gain.value = 0.9
    master.connect(ctx.destination)

    const sfxBus = ctx.createGain()
    sfxBus.gain.value = 0.55
    sfxBus.connect(master)

    // warm, slightly muffled "lo-fi" music bus
    const lowpass = ctx.createBiquadFilter()
    lowpass.type = 'lowpass'
    lowpass.frequency.value = 2400
    lowpass.Q.value = 0.4
    lowpass.connect(master)
    const musicBus = ctx.createGain()
    musicBus.gain.value = 0
    musicBus.connect(lowpass)

    graph = { ctx, sfxBus, musicBus }
    return graph
  } catch (error) {
    console.warn('[sound] Web Audio unavailable', error)
    return null
  }
}

const midi = (n: number): number => 440 * 2 ** ((n - 69) / 12)

interface ToneOptions {
  freq: number
  at?: number
  dur: number
  type?: OscillatorType
  vol?: number
  slideTo?: number
  attack?: number
  bus?: 'sfx' | 'music'
}

function tone(g: Graph, { freq, at = 0, dur, type = 'square', vol = 0.2, slideTo, attack = 0.004, bus = 'sfx' }: ToneOptions): void {
  const t0 = g.ctx.currentTime + at
  const osc = g.ctx.createOscillator()
  const env = g.ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t0)
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur)
  env.gain.setValueAtTime(0.0001, t0)
  env.gain.exponentialRampToValueAtTime(vol, t0 + attack)
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  osc.connect(env)
  env.connect(bus === 'sfx' ? g.sfxBus : g.musicBus)
  osc.start(t0)
  osc.stop(t0 + dur + 0.02)
}

let noiseBuffer: AudioBuffer | null = null

function noise(g: Graph, at: number, dur: number, vol: number, highpass: number, bus: 'sfx' | 'music' = 'music'): void {
  if (!noiseBuffer) {
    noiseBuffer = g.ctx.createBuffer(1, g.ctx.sampleRate * 0.5, g.ctx.sampleRate)
    const data = noiseBuffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  const t0 = g.ctx.currentTime + at
  const src = g.ctx.createBufferSource()
  src.buffer = noiseBuffer
  const filter = g.ctx.createBiquadFilter()
  filter.type = 'highpass'
  filter.frequency.value = highpass
  const env = g.ctx.createGain()
  env.gain.setValueAtTime(vol, t0)
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  src.connect(filter)
  filter.connect(env)
  env.connect(bus === 'sfx' ? g.sfxBus : g.musicBus)
  src.start(t0)
  src.stop(t0 + dur + 0.02)
}

/* ───────────────────────── sound effects ───────────────────────── */

export type Sfx =
  | 'click'
  | 'select'
  | 'deselect'
  | 'correct'
  | 'wrong'
  | 'nav'
  | 'open'
  | 'tick'
  | 'warning'
  | 'finish-great'
  | 'finish-ok'
  | 'finish-bad'

const SFX: Record<Sfx, (g: Graph) => void> = {
  click: (g) => tone(g, { freq: 1320, dur: 0.03, vol: 0.05 }),
  select: (g) => tone(g, { freq: 880, dur: 0.06, vol: 0.12, slideTo: 990 }),
  deselect: (g) => tone(g, { freq: 660, dur: 0.06, vol: 0.1, slideTo: 560 }),
  nav: (g) => tone(g, { freq: 520, dur: 0.05, type: 'triangle', vol: 0.18, slideTo: 640 }),
  open: (g) => tone(g, { freq: 420, dur: 0.1, type: 'triangle', vol: 0.2, slideTo: 840 }),
  correct: (g) => {
    ;[72, 76, 79, 84].forEach((n, i) => tone(g, { freq: midi(n), at: i * 0.07, dur: 0.14, vol: 0.14 }))
    tone(g, { freq: midi(96), at: 0.3, dur: 0.25, type: 'triangle', vol: 0.12 })
  },
  wrong: (g) => {
    tone(g, { freq: midi(63), dur: 0.14, vol: 0.14, type: 'square' })
    tone(g, { freq: midi(58), at: 0.16, dur: 0.38, vol: 0.14, type: 'square', slideTo: midi(52) })
  },
  tick: (g) => tone(g, { freq: 1500, dur: 0.035, vol: 0.08 }),
  warning: (g) => {
    tone(g, { freq: midi(81), dur: 0.12, vol: 0.12 })
    tone(g, { freq: midi(81), at: 0.18, dur: 0.12, vol: 0.12 })
  },
  'finish-great': (g) => {
    ;[67, 72, 76, 79].forEach((n, i) => tone(g, { freq: midi(n), at: i * 0.11, dur: 0.16, vol: 0.14 }))
    tone(g, { freq: midi(84), at: 0.46, dur: 0.7, vol: 0.14 })
    tone(g, { freq: midi(76), at: 0.46, dur: 0.7, type: 'triangle', vol: 0.16 })
    tone(g, { freq: midi(60), at: 0.46, dur: 0.7, type: 'triangle', vol: 0.18 })
  },
  'finish-ok': (g) => {
    ;[72, 76, 79].forEach((n, i) => tone(g, { freq: midi(n), at: i * 0.1, dur: 0.16, vol: 0.13 }))
    tone(g, { freq: midi(84), at: 0.32, dur: 0.4, type: 'triangle', vol: 0.14 })
  },
  'finish-bad': (g) => {
    ;[67, 66, 65].forEach((n, i) => tone(g, { freq: midi(n), at: i * 0.22, dur: 0.2, vol: 0.12 }))
    tone(g, { freq: midi(64), at: 0.66, dur: 0.8, vol: 0.12, slideTo: midi(62) })
  },
}

export function playSfx(name: Sfx): void {
  if (!settings.sfx) return
  const g = getGraph()
  if (g) SFX[name](g)
}

/* ───────────────────────── background music ───────────────────────── */

const BPM = 78
const STEP = 60 / BPM / 2 // eighth notes
const STEPS_PER_BAR = 8

// Fmaj7 → Em7 → Dm7 → Cmaj7, the classic lo-fi descent
const CHORDS: number[][] = [
  [53, 57, 60, 64],
  [52, 55, 59, 62],
  [50, 53, 57, 60],
  [48, 52, 55, 59],
]

// original 4-bar melody, one entry per eighth note (null = rest)
const MELODY: (number | null)[] = [
  69, null, 72, null, 76, null, 74, 72,
  71, null, 67, null, null, null, 69, 71,
  69, null, 65, null, 69, null, 72, 74,
  76, null, 74, null, 72, null, null, null,
]

let musicTimer: number | null = null
let nextStepTime = 0
let step = 0

function scheduleStep(g: Graph, stepIndex: number, when: number): void {
  const at = Math.max(0, when - g.ctx.currentTime)
  const bar = Math.floor(stepIndex / STEPS_PER_BAR) % CHORDS.length
  const inBar = stepIndex % STEPS_PER_BAR
  const chord = CHORDS[bar]

  if (inBar === 0) {
    // soft pad holding the chord for the whole bar
    chord.forEach((n) => tone(g, { freq: midi(n + 12), at, dur: STEP * 8, type: 'triangle', vol: 0.035, attack: 0.25, bus: 'music' }))
  }
  if (inBar === 0 || inBar === 4) {
    tone(g, { freq: midi(chord[0] - 12), at, dur: STEP * 3, type: 'triangle', vol: 0.22, bus: 'music' })
    // lo-fi kick
    tone(g, { freq: 120, at, dur: 0.18, type: 'sine', vol: 0.32, slideTo: 45, bus: 'music' })
  }
  if (inBar === 6) tone(g, { freq: midi(chord[2] - 12), at, dur: STEP * 1.5, type: 'triangle', vol: 0.16, bus: 'music' })
  if (inBar === 2 || inBar === 6) noise(g, at, 0.12, 0.05, 1800) // snare-ish brush
  if (inBar % 2 === 1) noise(g, at, 0.04, 0.025, 7000) // off-beat hat

  // gentle arpeggio of chord tones
  const arp = chord[[0, 2, 1, 3, 2, 1, 3, 2][inBar]] + 12
  tone(g, { freq: midi(arp), at, dur: STEP * 0.9, type: 'square', vol: 0.018, bus: 'music' })

  const note = MELODY[stepIndex % MELODY.length]
  if (note !== null) tone(g, { freq: midi(note), at, dur: STEP * 1.6, type: 'square', vol: 0.045, attack: 0.01, bus: 'music' })
}

function startMusic(): void {
  const g = getGraph()
  if (!g || musicTimer !== null) return
  g.musicBus.gain.cancelScheduledValues(g.ctx.currentTime)
  g.musicBus.gain.setValueAtTime(g.musicBus.gain.value, g.ctx.currentTime)
  g.musicBus.gain.linearRampToValueAtTime(0.7, g.ctx.currentTime + 1.2)
  nextStepTime = g.ctx.currentTime + 0.08
  step = 0
  musicTimer = window.setInterval(() => {
    // schedule everything due in the next 150 ms; timers jitter, audio clock does not
    while (nextStepTime < g.ctx.currentTime + 0.15) {
      scheduleStep(g, step, nextStepTime)
      const swing = step % 2 === 0 ? 1.08 : 0.92
      nextStepTime += STEP * swing
      step = (step + 1) % (STEPS_PER_BAR * CHORDS.length)
    }
  }, 25)
}

function stopMusic(): void {
  if (musicTimer !== null) {
    window.clearInterval(musicTimer)
    musicTimer = null
  }
  if (graph) {
    const { ctx, musicBus } = graph
    musicBus.gain.cancelScheduledValues(ctx.currentTime)
    musicBus.gain.setValueAtTime(musicBus.gain.value, ctx.currentTime)
    musicBus.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.4)
  }
}

export function toggleSfx(): void {
  const next = { ...settings, sfx: !settings.sfx }
  setSettings(next)
  if (next.sfx) playSfx('select')
}

export function toggleMusic(): void {
  const next = { ...settings, music: !settings.music }
  setSettings(next)
  if (next.music) startMusic()
  else stopMusic()
}

/**
 * Music that was left on in a previous visit can only resume after the
 * browser sees a user gesture, so wait for the first one.
 */
export function initSound(): () => void {
  const onGesture = () => {
    if (settings.music) startMusic()
    window.removeEventListener('pointerdown', onGesture)
    window.removeEventListener('keydown', onGesture)
  }
  window.addEventListener('pointerdown', onGesture)
  window.addEventListener('keydown', onGesture)

  // subtle click for every pixel button / card link
  const onClick = (e: PointerEvent) => {
    const el = (e.target as HTMLElement | null)?.closest<HTMLElement>('.btn, .card--hover, .nav a, .navgrid button, .seg button')
    if (el && !(el as HTMLButtonElement).disabled && !el.dataset.silent) playSfx('click')
  }
  window.addEventListener('pointerdown', onClick)
  return () => {
    window.removeEventListener('pointerdown', onGesture)
    window.removeEventListener('keydown', onGesture)
    window.removeEventListener('pointerdown', onClick)
  }
}
