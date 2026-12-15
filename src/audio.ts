// 100% procedural Web Audio API soundscape for Amsterdam Gracht
// Synthesizes canal water lapping, bicycle bells, warm brass boat horn,
// Koningsdag sunlight atmosphere, and Van Gogh dreamy impressionist chords.

export class GrachtAudio {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private mediaDest: MediaStreamAudioDestinationNode | null = null
  private dayGain: GainNode | null = null
  private nightGain: GainNode | null = null
  private rainGain: GainNode | null = null
  private muted = false
  private started = false
  private nightBlend = 0
  private chordTimer = 0
  private chordStep = 0
  private lastBellTime = 0

  public start(): void {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume()
      }
      return
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return

    this.ctx = new AudioCtx()
    this.started = true

    this.master = this.ctx.createGain()
    this.master.gain.value = 0.001
    this.master.connect(this.ctx.destination)
    this.mediaDest = this.ctx.createMediaStreamDestination()
    this.master.connect(this.mediaDest)
    this.master.gain.exponentialRampToValueAtTime(0.45, this.ctx.currentTime + 1.4)

    // 1. Continuous gentle canal water lapping (filtered pink-ish noise with slow LFO)
    const bufferSize = this.ctx.sampleRate * 3
    const noiseBuf = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate)
    const data = noiseBuf.getChannelData(0)
    let b0 = 0, b1 = 0, b2 = 0
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1
      b0 = 0.99765 * b0 + white * 0.099046
      b1 = 0.96300 * b1 + white * 0.2965164
      b2 = 0.57000 * b2 + white * 1.0526913
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.06
    }

    const waterSrc = this.ctx.createBufferSource()
    waterSrc.buffer = noiseBuf
    waterSrc.loop = true

    const waterFilter = this.ctx.createBiquadFilter()
    waterFilter.type = 'bandpass'
    waterFilter.frequency.value = 340
    waterFilter.Q.value = 0.9

    const waterLfo = this.ctx.createOscillator()
    waterLfo.frequency.value = 0.22
    const lfoGain = this.ctx.createGain()
    lfoGain.gain.value = 120
    waterLfo.connect(lfoGain)
    lfoGain.connect(waterFilter.frequency)
    waterLfo.start()

    const waterGain = this.ctx.createGain()
    waterGain.gain.value = 0.28

    waterSrc.connect(waterFilter)
    waterFilter.connect(waterGain)
    waterGain.connect(this.master)
    waterSrc.start()

    // 2. Day vs Night sub-mixers
    this.dayGain = this.ctx.createGain()
    this.dayGain.gain.value = 1.0
    this.dayGain.connect(this.master)

    this.nightGain = this.ctx.createGain()
    this.nightGain.gain.value = 0.0
    this.nightGain.connect(this.master)

    // Cozy procedural rain-on-canal-water patter layer (fades in smoothly when Rain 'R' is active!)
    const rainSrc = this.ctx.createBufferSource()
    rainSrc.buffer = noiseBuf
    rainSrc.loop = true
    const rainFilter = this.ctx.createBiquadFilter()
    rainFilter.type = 'highpass'
    rainFilter.frequency.value = 1150
    const rainSoft = this.ctx.createBiquadFilter()
    rainSoft.type = 'lowpass'
    rainSoft.frequency.value = 4400
    this.rainGain = this.ctx.createGain()
    this.rainGain.gain.value = 0.0001
    rainSrc.connect(rainFilter)
    rainFilter.connect(rainSoft)
    rainSoft.connect(this.rainGain)
    this.rainGain.connect(this.master)
    rainSrc.start()

    // Subtle warm sunlit air drone for Day (Koningsdag)
    const airOsc = this.ctx.createOscillator()
    airOsc.type = 'sine'
    airOsc.frequency.value = 196.0 // G3 warm hum
    const airGain = this.ctx.createGain()
    airGain.gain.value = 0.025
    airOsc.connect(airGain)
    airGain.connect(this.dayGain)
    airOsc.start()

    // Subtle dreamy pad for Van Gogh Night
    const padNotes = [146.83, 220.0, 277.18] // D3, A3, C#4 (Dmaj7 warmth)
    for (const freq of padNotes) {
      const osc = this.ctx.createOscillator()
      osc.type = 'triangle'
      osc.frequency.value = freq
      const flt = this.ctx.createBiquadFilter()
      flt.type = 'lowpass'
      flt.frequency.value = 460
      const g = this.ctx.createGain()
      g.gain.value = 0.028
      osc.connect(flt)
      flt.connect(g)
      g.connect(this.nightGain)
      osc.start()
    }
  }

  public getAudioStream(): MediaStream | null {
    return this.mediaDest ? this.mediaDest.stream : null
  }

  public setMuted(mute: boolean): void {
    this.muted = mute
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(mute ? 0.0001 : 0.45, this.ctx.currentTime, 0.15)
    }
  }

  public isMuted(): boolean {
    return this.muted
  }

  public update(dt: number, nightProgress: number, rainLevel = 0): void {
    if (!this.ctx || !this.started || !this.dayGain || !this.nightGain) return
    this.nightBlend = nightProgress
    const now = this.ctx.currentTime
    this.dayGain.gain.setTargetAtTime(1 - nightProgress, now, 0.12)
    this.nightGain.gain.setTargetAtTime(nightProgress, now, 0.12)
    if (this.rainGain) {
      this.rainGain.gain.setTargetAtTime(rainLevel > 0.01 ? rainLevel * 0.36 : 0.0001, now, 0.25)
    }

    // Gentle impressionist piano/celesta notes in Van Gogh Night mode!
    if (nightProgress > 0.35 && !this.muted) {
      this.chordTimer -= dt
      if (this.chordTimer <= 0) {
        this.chordTimer = 1.65 + Math.random() * 1.4
        this.playImpressionistNote()
      }
    }
  }

  private playImpressionistNote(): void {
    if (!this.ctx || !this.nightGain) return
    // Dreamy D-major pentatonic / Lydian impressionist voicings
    const scale = [293.66, 329.63, 369.99, 440.0, 493.88, 554.37, 659.25, 739.99]
    const freq = scale[(this.chordStep * 3 + Math.floor(Math.random() * 2)) % scale.length]
    this.chordStep++

    const now = this.ctx.currentTime
    const osc = this.ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.value = freq

    const overtone = this.ctx.createOscillator()
    overtone.type = 'triangle'
    overtone.frequency.value = freq * 2

    const g = this.ctx.createGain()
    g.gain.setValueAtTime(0.0001, now)
    g.gain.linearRampToValueAtTime(0.055, now + 0.08)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 3.4)

    const og = this.ctx.createGain()
    og.gain.value = 0.18

    osc.connect(g)
    overtone.connect(og)
    og.connect(g)
    g.connect(this.nightGain)

    osc.start(now)
    overtone.start(now)
    osc.stop(now + 3.5)
    overtone.stop(now + 3.5)
  }

  // Cheerful Dutch bicycle bell (tring-tring!)
  public playBikeBell(): void {
    if (!this.ctx || !this.dayGain || this.muted || this.nightBlend > 0.65) return
    const now = this.ctx.currentTime
    if (now - this.lastBellTime < 4.5) return
    this.lastBellTime = now

    for (const offset of [0, 0.13]) {
      const t = now + offset
      const osc = this.ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(2640, t)
      const osc2 = this.ctx.createOscillator()
      osc2.type = 'sine'
      osc2.frequency.setValueAtTime(3960, t)

      const g = this.ctx.createGain()
      g.gain.setValueAtTime(0.0001, t)
      g.gain.linearRampToValueAtTime(0.045, t + 0.008)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35)

      osc.connect(g)
      osc2.connect(g)
      g.connect(this.dayGain)
      osc.start(t)
      osc2.start(t)
      osc.stop(t + 0.36)
      osc2.stop(t + 0.36)
    }
  }

  // Friendly classic brass boat horn (Spacebar) + optional distant boat reply & playful duck quacks!
  public playHorn(replyFromOtherBoat = true, quackDucks = true): void {
    if (!this.ctx || !this.master || this.muted) return
    const now = this.ctx.currentTime
    const freqs = [246.94, 311.13] // Warm brass major third!
    for (const f of freqs) {
      const osc = this.ctx.createOscillator()
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(f, now)
      osc.frequency.linearRampToValueAtTime(f * 0.985, now + 0.65)

      const flt = this.ctx.createBiquadFilter()
      flt.type = 'lowpass'
      flt.frequency.setValueAtTime(720, now)
      flt.frequency.exponentialRampToValueAtTime(420, now + 0.65)

      const g = this.ctx.createGain()
      g.gain.setValueAtTime(0.0001, now)
      g.gain.linearRampToValueAtTime(0.085, now + 0.05)
      g.gain.setValueAtTime(0.08, now + 0.45)
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.72)

      osc.connect(flt)
      flt.connect(g)
      g.connect(this.master)
      osc.start(now)
      osc.stop(now + 0.75)
    }

    // Playful, clearly audible Amsterdam Mallard duck quack-quack-quack response right after the horn!
    if (quackDucks) {
      for (const [delay, pitch] of [[0.52, 1.0], [0.71, 0.94], [0.89, 1.06]] as const) {
        const t = now + delay
        const qOsc = this.ctx.createOscillator()
        qOsc.type = 'sawtooth'
        qOsc.frequency.setValueAtTime(420 * pitch, t)
        qOsc.frequency.exponentialRampToValueAtTime(240 * pitch, t + 0.14)

        // Classic nasal duck formant bandpass filter sweep
        const qFlt = this.ctx.createBiquadFilter()
        qFlt.type = 'bandpass'
        qFlt.frequency.setValueAtTime(1650 * pitch, t)
        qFlt.frequency.exponentialRampToValueAtTime(980 * pitch, t + 0.14)
        qFlt.Q.value = 2.6

        const qGain = this.ctx.createGain()
        qGain.gain.setValueAtTime(0.0001, t)
        qGain.gain.linearRampToValueAtTime(0.24, t + 0.018)
        qGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.15)

        qOsc.connect(qFlt)
        qFlt.connect(qGain)
        qGain.connect(this.master)
        qOsc.start(t)
        qOsc.stop(t + 0.17)
      }
    }

    // Distant passing canal cruiser answers back with a warm baritone toot-toot!
    if (replyFromOtherBoat) {
      for (const delay of [1.18, 1.50]) {
        const t = now + delay
        for (const f of [185.0, 233.08]) {
          const rOsc = this.ctx.createOscillator()
          rOsc.type = 'sawtooth'
          rOsc.frequency.setValueAtTime(f, t)
          const rFlt = this.ctx.createBiquadFilter()
          rFlt.type = 'lowpass'
          rFlt.frequency.value = 460
          const rGain = this.ctx.createGain()
          rGain.gain.setValueAtTime(0.0001, t)
          rGain.gain.linearRampToValueAtTime(0.055, t + 0.04)
          rGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.25)
          rOsc.connect(rFlt)
          rFlt.connect(rGain)
          rGain.connect(this.master)
          rOsc.start(t)
          rOsc.stop(t + 0.27)
        }
      }
    }
  }

  // Magical harp/brush-wave shimmer when toggling Day <-> Van Gogh Night (T)
  public playWorldShift(toNight: boolean): void {
    if (!this.ctx || !this.master || this.muted) return
    const now = this.ctx.currentTime
    const notes = toNight
      ? [293.66, 369.99, 440.0, 554.37, 659.25, 880.0]
      : [880.0, 659.25, 554.37, 440.0, 369.99, 293.66]

    notes.forEach((f, idx) => {
      if (!this.ctx || !this.master) return
      const t = now + idx * 0.085
      const osc = this.ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(f, t)
      const g = this.ctx.createGain()
      g.gain.setValueAtTime(0.0001, t)
      g.gain.linearRampToValueAtTime(0.055, t + 0.04)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4)
      osc.connect(g)
      g.connect(this.master)
      osc.start(t)
      osc.stop(t + 1.45)
    })
  }
}
