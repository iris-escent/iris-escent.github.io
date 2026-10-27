import { margin, size, viewSize } from './puzzle'
import { initPuzzleMotion } from './puzzle-motion'

export function initPortrait() {
  const canvas = document.querySelector<HTMLCanvasElement>('.edge-dust')
  const stage = document.querySelector<HTMLElement>('.portrait-stage')
  const context = canvas?.getContext('2d')
  if (!canvas || !stage || !context) return
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let frame = 0,
    previous = performance.now()
  let portraitContains = (_x: number, _y: number) => false
  initPuzzleMotion(stage, (x, y) => portraitContains(x, y))
  let dust: {
    x: number
    y: number
    dx: number
    dy: number
    age: number
    radius: number
    speed: number
  }[] = []
  // Sample the actual portrait alpha: motes originate at its silhouette, not a box.
  const portrait = new Image()
  portrait.src = '/images/about/portrait-stardust.webp'
  portrait.onload = () => {
    const sample = document.createElement('canvas')
    sample.width = sample.height = 160
    const ink = sample.getContext('2d', { willReadFrequently: true })!
    ink.drawImage(portrait, 0, 0, 160, 160)
    const fittedHeight = (size * portrait.naturalHeight) / portrait.naturalWidth
    const rgba = ink.getImageData(0, 0, 160, 160).data
    const alpha = (x: number, y: number) =>
      x < 0 || y < 0 || x >= 160 || y >= 160 ? 0 : rgba[(y * 160 + x) * 4 + 3]
    portraitContains = (x, y) =>
      alpha(
        Math.floor(x * 160),
        Math.floor(((y * size - (size - fittedHeight) / 2) / fittedHeight) * 160)
      ) > 45
    const edge: { x: number; y: number }[] = []
    for (let y = 28; y < 157; y++) {
      let left = -1,
        right = -1
      for (let x = 3; x < 157; x++)
        if (alpha(x, y) > 90) {
          if (left < 0) left = x
          right = x
        }
      if (left >= 0) edge.push({ x: left / 160, y: y / 160 }, { x: right / 160, y: y / 160 })
    }
    for (let x = 3; x < 157; x++) {
      for (let y = 157; y > 50; y--)
        if (alpha(x, y) > 90) {
          edge.push({ x: x / 160, y: y / 160 })
          break
        }
    }
    dust = Array.from({ length: 180 }, () => {
      const p = edge[Math.floor(Math.random() * edge.length)] ?? { x: 0.5, y: 0.85 }
      const outward = p.x < 0.45 ? -1 : p.x > 0.6 ? 1 : Math.random() - 0.5
      return {
        x: (p.x * size + margin) / viewSize,
        y: (p.y * fittedHeight + (size - fittedHeight) / 2 + margin) / viewSize,
        dx: outward * (0.035 + Math.random() * 0.055),
        dy: p.y > 0.7 ? 0.04 + Math.random() * 0.04 : (Math.random() - 0.55) * 0.07,
        age: Math.random(),
        radius: 0.35 + Math.random() * 1.05,
        speed: 0.08 + Math.random() * 0.07
      }
    })
    restart()
  }
  const resize = () => {
    const rect = canvas.getBoundingClientRect(),
      dpr = Math.min(devicePixelRatio, 2)
    canvas.width = rect.width * dpr
    canvas.height = rect.height * dpr
    context.setTransform(dpr, 0, 0, dpr, 0, 0)
  }
  const draw = (now: number) => {
    const dt = Math.min((now - previous) / 1000, 0.05)
    previous = now
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    context.clearRect(0, 0, w, h)
    for (const p of dust) {
      if (!motion.matches) p.age = (p.age + dt * p.speed) % 1
      context.globalAlpha = Math.sin(p.age * Math.PI) * 0.55
      context.fillStyle = '#fff'
      context.beginPath()
      context.arc((p.x + p.dx * p.age) * w, (p.y + p.dy * p.age) * h, p.radius, 0, Math.PI * 2)
      context.fill()
    }
    if (!motion.matches && !document.hidden) frame = requestAnimationFrame(draw)
  }
  const restart = () => {
    cancelAnimationFrame(frame)
    previous = performance.now()
    draw(previous)
  }
  const observer = new ResizeObserver(() => {
    resize()
    restart()
  })
  observer.observe(stage)
  document.addEventListener('visibilitychange', restart)
  motion.addEventListener('change', restart)
  window.addEventListener(
    'pagehide',
    () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    },
    { once: true }
  )
  window.addEventListener('pageshow', () => {
    observer.observe(stage)
    restart()
  })
  if (import.meta.env.DEV && new URLSearchParams(location.search).has('edit')) {
    import('./puzzle-editor').then(({ initEditor }) => initEditor())
  }
}
