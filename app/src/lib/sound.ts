/* Charcoal crackle, generated with WebAudio so nothing is downloaded.
   Off by default; the browser only starts it after a user gesture. */

type Nodes = { ctx: AudioContext; gain: GainNode; timer: number; stop: () => void }

let current: Nodes | null = null

function noiseBuffer(ctx: AudioContext): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * 1.2)
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
  return buf
}

export function isPlaying(): boolean { return current !== null }

export function start(): void {
  if (current) return
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  if (!Ctx) return
  const ctx = new Ctx()
  const master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)

  const bed = ctx.createBufferSource()
  bed.buffer = noiseBuffer(ctx)
  bed.loop = true
  const bedFilter = ctx.createBiquadFilter()
  bedFilter.type = 'lowpass'
  bedFilter.frequency.value = 420
  const bedGain = ctx.createGain()
  bedGain.gain.value = 0.05
  bed.connect(bedFilter).connect(bedGain).connect(master)
  bed.start()

  const pop = () => {
    if (!current) return
    const now = ctx.currentTime
    const src = ctx.createBufferSource()
    src.buffer = noiseBuffer(ctx)
    src.playbackRate.value = 0.8 + Math.random() * 1.6
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 900 + Math.random() * 2600
    bp.Q.value = 1.2
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, now)
    g.gain.exponentialRampToValueAtTime(0.1 + Math.random() * 0.14, now + 0.006)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09 + Math.random() * 0.12)
    src.connect(bp).connect(g).connect(master)
    src.start(now)
    src.stop(now + 0.35)
    current!.timer = window.setTimeout(pop, 90 + Math.random() * 420)
  }

  current = {
    ctx,
    gain: master,
    timer: window.setTimeout(pop, 160),
    stop: () => { try { bed.stop() } catch { /* already stopped */ } },
  }

  master.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 1.2)
  pop()
}

export function stop(): void {
  if (!current) return
  const { ctx, gain, timer, stop: stopNodes } = current
  current = null
  window.clearTimeout(timer)
  try {
    gain.gain.cancelScheduledValues(ctx.currentTime)
    gain.gain.setValueAtTime(gain.gain.value, ctx.currentTime)
    gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.35)
  } catch { /* ignore */ }
  window.setTimeout(() => { stopNodes(); void ctx.close() }, 420)
}
