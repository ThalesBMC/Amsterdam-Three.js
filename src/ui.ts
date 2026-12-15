export interface UIHandlers {
  onBoard: () => void
  onToggleWorld: () => void
  onToggleRain: () => void
  onToggleTour: () => void
  onToggleCamera: () => void
  onSetReflection: (planar: boolean) => void
  onToggleAudio: () => void
  onHorn: () => void
  onPostcard: () => void
}

export class GrachtUI {
  private loaderBar = document.getElementById('loader-bar')!
  private statusEl = document.getElementById('status')!
  private boardBtn = document.getElementById('board-btn')!
  private clockEl = document.getElementById('clock')!
  private eraEl = document.getElementById('era')!
  private worldToggleLabel = document.getElementById('world-toggle-label')!
  private rainBtn = document.getElementById('btn-rain')!
  private tourBtn = document.getElementById('btn-tour')!
  private tourLabel = document.getElementById('tour-label')!
  private camLabel = document.getElementById('cam-label')!
  private audioLabel = document.getElementById('audio-label')!
  private planarBtn = document.getElementById('btn-planar')!
  private fastBtn = document.getElementById('btn-fast')!
  private perfEl = document.getElementById('perf-hud')!

  private dateTimer: number | null = null

  constructor(handlers: UIHandlers, showPerf: boolean) {
    this.boardBtn.addEventListener('click', () => {
      document.body.classList.add('boarded')
      handlers.onBoard()
    })

    document.getElementById('btn-world')!.addEventListener('click', handlers.onToggleWorld)
    this.rainBtn.addEventListener('click', handlers.onToggleRain)
    this.tourBtn.addEventListener('click', handlers.onToggleTour)
    document.getElementById('btn-camera')!.addEventListener('click', handlers.onToggleCamera)
    document.getElementById('btn-audio')!.addEventListener('click', handlers.onToggleAudio)
    document.getElementById('btn-horn')!.addEventListener('click', handlers.onHorn)
    document.getElementById('btn-postcard')!.addEventListener('click', handlers.onPostcard)
    this.planarBtn.addEventListener('click', () => handlers.onSetReflection(true))
    this.fastBtn.addEventListener('click', () => handlers.onSetReflection(false))

    if (showPerf) {
      this.perfEl.classList.remove('hidden')
    }
  }

  public setProgress(pct: number, label: string): void {
    this.loaderBar.style.width = `${Math.min(100, Math.max(0, pct))}%`
    this.statusEl.textContent = label.toUpperCase()
  }

  public setReady(): void {
    this.statusEl.textContent = 'AMSTERDAM · READY'
    this.boardBtn.classList.remove('hidden')
  }

  public dismissVeilImmediately(): void {
    document.body.classList.add('boarded')
  }

  public toggleHelp(): void {
    document.body.classList.toggle('help')
  }

  public syncWorld(isNight: boolean): void {
    this.clockEl.textContent = isNight ? '23:30' : '18:45'
    this.eraEl.textContent = isNight ? 'DE STERRENNACHT' : 'KONINGSDAG'
    this.worldToggleLabel.textContent = isNight ? 'Koningsdag' : 'Van Gogh Night'

    document.body.classList.add('show-date')
    if (this.dateTimer !== null) window.clearTimeout(this.dateTimer)
    this.dateTimer = window.setTimeout(() => {
      document.body.classList.remove('show-date')
    }, 3200)
  }

  public syncRain(raining: boolean): void {
    this.rainBtn.classList.toggle('active', raining)
  }

  public syncTour(tourActive: boolean): void {
    this.tourBtn.classList.toggle('active', tourActive)
    this.tourLabel.textContent = tourActive ? 'Tour On' : 'Auto-Tour'
  }

  public syncCamera(label: string): void {
    this.camLabel.textContent = label
  }

  public syncReflection(planar: boolean): void {
    this.planarBtn.setAttribute('aria-pressed', String(planar))
    this.fastBtn.setAttribute('aria-pressed', String(!planar))
  }

  public syncAudio(muted: boolean): void {
    this.audioLabel.textContent = muted ? 'Muted' : 'Sound'
  }

  public updatePerf(fps: number, calls: number, triangles: number): void {
    if (this.perfEl.classList.contains('hidden')) return
    this.perfEl.innerHTML = `${fps.toFixed(0)} FPS<br/>${calls} draws · ${(triangles / 1000).toFixed(1)}k tris`
  }
}
