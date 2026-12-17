'use client'

/**
 * Sons da interface, sintetizados na hora com Web Audio (nenhum arquivo de áudio).
 * Curtos e baixos de propósito: confirmam um gesto, não chamam atenção.
 * Ligados por padrão; a pessoa desliga em Perfil → Preferências. A escolha fica
 * neste navegador (`clarifi-sounds`).
 */

export type UiSound =
  | 'tick' // clique leve: alternar, escolher opção
  | 'pick' // pegar um bloco para arrastar
  | 'drop' // soltar o bloco
  | 'pop' // bloco vai para a bandeja
  | 'unpop' // bloco volta da bandeja
  | 'whoosh' // senha fraca arremessada
  | 'thud' // ponto da senha batendo no chão
  | 'error' // tentativa recusada
  | 'success' // conta criada / entrou
  | 'theme' // troca de tema

const STORAGE_KEY = 'clarifi-sounds'
const listeners = new Set<() => void>()

export function soundsEnabled(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return localStorage.getItem(STORAGE_KEY) !== 'off'
  } catch {
    return true
  }
}

export function setSoundsEnabled(on: boolean) {
  try {
    localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off')
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l())
  if (on) playSound('tick')
}

export function subscribeSounds(listener: () => void) {
  listeners.add(listener)
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) listener()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

let ctx: AudioContext | null = null
let master: GainNode | null = null

function audio(): { ctx: AudioContext; out: GainNode } | null {
  if (typeof window === 'undefined') return null
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  if (!ctx) {
    ctx = new Ctor()
    master = ctx.createGain()
    master.gain.value = 0.55
    master.connect(ctx.destination)
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return { ctx, out: master! }
}

function tone(
  a: { ctx: AudioContext; out: GainNode },
  opts: { type?: OscillatorType; from: number; to?: number; at?: number; dur: number; gain: number },
) {
  const { ctx: c, out } = a
  const t0 = c.currentTime + (opts.at ?? 0)
  const osc = c.createOscillator()
  const g = c.createGain()
  osc.type = opts.type ?? 'sine'
  osc.frequency.setValueAtTime(opts.from, t0)
  if (opts.to) osc.frequency.exponentialRampToValueAtTime(opts.to, t0 + opts.dur)
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.exponentialRampToValueAtTime(opts.gain, t0 + 0.006)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur)
  osc.connect(g).connect(out)
  osc.start(t0)
  osc.stop(t0 + opts.dur + 0.02)
}

function noise(
  a: { ctx: AudioContext; out: GainNode },
  opts: { dur: number; gain: number; from: number; to: number; q?: number; at?: number },
) {
  const { ctx: c, out } = a
  const t0 = c.currentTime + (opts.at ?? 0)
  const len = Math.ceil(c.sampleRate * opts.dur)
  const buf = c.createBuffer(1, len, c.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
  const src = c.createBufferSource()
  src.buffer = buf
  const bp = c.createBiquadFilter()
  bp.type = 'bandpass'
  bp.Q.value = opts.q ?? 1.2
  bp.frequency.setValueAtTime(opts.from, t0)
  bp.frequency.exponentialRampToValueAtTime(opts.to, t0 + opts.dur)
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.exponentialRampToValueAtTime(opts.gain, t0 + opts.dur * 0.3)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur)
  src.connect(bp).connect(g).connect(out)
  src.start(t0)
  src.stop(t0 + opts.dur + 0.02)
}

let lastPlayed = 0

export function playSound(name: UiSound) {
  if (!soundsEnabled() || (typeof document !== 'undefined' && document.hidden)) return
  // Evita metralhadora de sons em gestos repetidos (ex.: vários pontos batendo).
  const now = performance.now()
  if (name !== 'thud' && now - lastPlayed < 25) return
  lastPlayed = now
  const a = audio()
  if (!a) return
  switch (name) {
    case 'tick':
      tone(a, { type: 'sine', from: 1850, to: 1500, dur: 0.035, gain: 0.08 })
      break
    case 'pick':
      tone(a, { type: 'triangle', from: 520, to: 700, dur: 0.07, gain: 0.1 })
      break
    case 'drop':
      tone(a, { type: 'triangle', from: 640, to: 420, dur: 0.08, gain: 0.11 })
      tone(a, { type: 'sine', from: 1600, dur: 0.03, gain: 0.04, at: 0.015 })
      break
    case 'pop':
      tone(a, { type: 'sine', from: 760, to: 320, dur: 0.11, gain: 0.12 })
      break
    case 'unpop':
      tone(a, { type: 'sine', from: 360, to: 820, dur: 0.11, gain: 0.12 })
      break
    case 'whoosh':
      noise(a, { dur: 0.42, gain: 0.22, from: 380, to: 3200, q: 0.9 })
      tone(a, { type: 'sine', from: 220, to: 90, dur: 0.18, gain: 0.08 })
      break
    case 'thud':
      tone(a, { type: 'sine', from: 180 + Math.random() * 80, to: 70, dur: 0.09, gain: 0.07 })
      break
    case 'error':
      tone(a, { type: 'triangle', from: 300, to: 220, dur: 0.12, gain: 0.1 })
      tone(a, { type: 'triangle', from: 240, to: 170, dur: 0.14, gain: 0.1, at: 0.1 })
      break
    case 'success':
      tone(a, { type: 'sine', from: 660, dur: 0.16, gain: 0.1 })
      tone(a, { type: 'sine', from: 990, dur: 0.26, gain: 0.1, at: 0.11 })
      tone(a, { type: 'sine', from: 1320, dur: 0.3, gain: 0.04, at: 0.11 })
      break
    case 'theme':
      noise(a, { dur: 0.6, gain: 0.09, from: 260, to: 1800, q: 0.7 })
      break
  }
}
