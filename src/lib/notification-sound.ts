export type AvailabilitySound = 'chime' | 'bell' | 'alert'

type Tone = {
  frequency: number
  start: number
  duration: number
  type: OscillatorType
}

const soundPatterns: Record<AvailabilitySound, Tone[]> = {
  chime: [
    { frequency: 659, start: 0, duration: 0.42, type: 'sine' },
    { frequency: 784, start: 0.14, duration: 0.42, type: 'sine' },
    { frequency: 988, start: 0.28, duration: 0.55, type: 'sine' },
  ],
  bell: [
    { frequency: 880, start: 0, duration: 0.68, type: 'triangle' },
    { frequency: 1320, start: 0, duration: 0.58, type: 'sine' },
    { frequency: 1760, start: 0.04, duration: 0.48, type: 'sine' },
  ],
  alert: [
    { frequency: 880, start: 0, duration: 0.18, type: 'triangle' },
    { frequency: 880, start: 0.25, duration: 0.18, type: 'triangle' },
    { frequency: 1174, start: 0.5, duration: 0.32, type: 'triangle' },
  ],
}

let audioContext: AudioContext | null = null

export async function playAvailabilitySound(sound: AvailabilitySound, volume: number) {
  if (typeof window.AudioContext !== 'function') {
    throw new Error('Ce navigateur ne prend pas en charge la lecture audio.')
  }

  if (!audioContext || audioContext.state === 'closed') {
    audioContext = new window.AudioContext()
  }

  if (audioContext.state === 'suspended') {
    await audioContext.resume()
  }
  if (audioContext.state !== 'running') {
    throw new Error('L’audio est bloqué par le navigateur.')
  }

  const context = audioContext
  const startTime = context.currentTime
  const masterGain = context.createGain()
  masterGain.gain.setValueAtTime(Math.max(0, Math.min(volume, 100)) / 100 * 0.45, startTime)
  masterGain.connect(context.destination)

  for (const tone of soundPatterns[sound]) {
    const oscillator = context.createOscillator()
    const envelope = context.createGain()
    const toneStart = startTime + tone.start
    const toneEnd = toneStart + tone.duration

    oscillator.type = tone.type
    oscillator.frequency.setValueAtTime(tone.frequency, toneStart)
    envelope.gain.setValueAtTime(0, toneStart)
    envelope.gain.linearRampToValueAtTime(0.7, toneStart + 0.02)
    envelope.gain.exponentialRampToValueAtTime(0.001, toneEnd)
    oscillator.connect(envelope)
    envelope.connect(masterGain)
    oscillator.start(toneStart)
    oscillator.stop(toneEnd)
  }
}
