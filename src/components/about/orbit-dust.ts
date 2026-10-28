import { ORBIT_HEIGHT as HEIGHT, orbitPoint as point, ORBIT_WIDTH as WIDTH } from './orbit-geometry'

/** A projected particle orbit, split behind/in front of the independent SVG subject. */
export function initOrbitDust(scene: HTMLElement) {
  const back = scene.querySelector<HTMLCanvasElement>('.orbit-back')
  const front = scene.querySelector<HTMLCanvasElement>('.orbit-front')
  const behind = back?.getContext('2d')
  const ahead = front?.getContext('2d')
  if (!back || !front || !behind || !ahead) return
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const events = new AbortController()
  const random = (seed: number) => {
    const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453
    return value - Math.floor(value)
  }
  const particles = Array.from(
    { length: matchMedia('(max-width:639px)').matches ? 4200 : 10500 },
    (_, i) => ({
      phase: random(i + 1) * Math.PI * 2,
      spread: (random(i + 10001) + random(i + 20001) + random(i + 30001) - 1.5) * 42,
      radius: 0.35 + random(i + 40001) ** 3 * 1.9,
      alpha: 0.2 + random(i + 50001) * 0.65,
      speed: 0.055 + random(i + 60001) * 0.016,
      twinkle: random(i + 70001) * Math.PI * 2
    })
  )
  const field = Array.from({ length: 240 }, (_, i) => ({
    x: random(i + 80001) * WIDTH,
    y: random(i + 90001) * HEIGHT,
    radius: 0.4 + random(i + 100001) ** 3 * 1.4,
    alpha: 0.16 + random(i + 110001) * 0.5,
    phase: random(i + 120001) * Math.PI * 2
  }))
  // Foreground dust may cross the lower body, but stays clear of the head and cat.
  const clearHead = new Path2D()
  clearHead.moveTo(605, 270)
  clearHead.bezierCurveTo(660, 35, 1150, 20, 1240, 270)
  clearHead.bezierCurveTo(1310, 370, 1320, 530, 1280, 620)
  clearHead.bezierCurveTo(1100, 650, 1050, 635, 1000, 640)
  clearHead.bezierCurveTo(860, 730, 655, 720, 610, 620)
  clearHead.bezierCurveTo(510, 640, 490, 570, 540, 460)
  clearHead.closePath()
  // The face is transparent artwork; erase particles on both canvases here,
  // rather than putting a differently coloured backing behind the portrait.
  const clearFace = new Path2D(
    'M735 244C790 200 938 215 1002 282C1020 336 1008 425 950 488C902 548 838 555 776 527C711 505 683 443 690 374C696 320 710 271 735 244Z'
  )
  let width = 0,
    height = 0,
    frame = 0,
    last = 0,
    elapsed = 0
  let visible = true,
    disposed = false
  const dot = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, alpha: number) => {
    ctx.globalAlpha = alpha
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  const stop = () => {
    cancelAnimationFrame(frame)
    frame = 0
    last = 0
  }
  const draw = (now: number) => {
    frame = 0
    if (disposed || document.hidden || !visible) return
    if (last && !motion.matches) elapsed += Math.min((now - last) / 1000, 0.06)
    last = now
    const dpr = Math.min(devicePixelRatio || 1, 2)
    for (const ctx of [behind, ahead]) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, width, height)
      ctx.save()
      ctx.scale(width / WIDTH, height / HEIGHT)
      ctx.fillStyle = '#fff8ef'
    }
    for (const star of field)
      dot(
        behind,
        star.x,
        star.y,
        star.radius,
        star.alpha * (0.8 + 0.2 * Math.sin(elapsed * 0.6 + star.phase))
      )
    for (const particle of particles) {
      const angle = particle.phase + elapsed * particle.speed
      const p = point(angle, particle.spread)
      const ctx = Math.sin(angle) > 0 ? ahead : behind
      const alpha = particle.alpha * (0.65 + 0.35 * Math.sin(elapsed * 0.8 + particle.twinkle))
      dot(ctx, p.x, p.y, particle.radius, alpha)
      if (particle.radius > 1.85) {
        dot(ctx, p.x, p.y, particle.radius * 3, alpha * 0.07)
        ctx.globalAlpha = alpha * 0.5
        ctx.fillRect(p.x - 4, p.y - 0.3, 8, 0.6)
        ctx.fillRect(p.x - 0.3, p.y - 4, 0.6, 8)
      }
    }
    // Feather the foreground occlusion instead of cutting dust along a hard curve.
    ahead.globalAlpha = 1
    ahead.globalCompositeOperation = 'destination-out'
    ahead.filter = `blur(${Math.max(1, (width / WIDTH) * 18 * dpr)}px)`
    ahead.fill(clearHead)
    for (const ctx of [behind, ahead]) {
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'destination-out'
      ctx.filter = `blur(${Math.max(1, (width / WIDTH) * 12 * dpr)}px)`
      ctx.fill(clearFace)
    }
    behind.restore()
    ahead.restore()
    if (!motion.matches) frame = requestAnimationFrame(draw)
  }
  const resume = () => {
    stop()
    if (!disposed && visible && !document.hidden) draw(performance.now())
  }
  const resize = new ResizeObserver(([entry]) => {
    width = entry.contentRect.width
    height = entry.contentRect.height
    const dpr = Math.min(devicePixelRatio || 1, 2)
    for (const c of [back, front]) {
      c.width = Math.round(width * dpr)
      c.height = Math.round(height * dpr)
    }
    resume()
  })
  resize.observe(scene)
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    resume()
  })
  intersection.observe(scene)
  motion.addEventListener('change', resume, { signal: events.signal })
  document.addEventListener('visibilitychange', resume, { signal: events.signal })
  window.addEventListener('pagehide', stop, { signal: events.signal })
  window.addEventListener('pageshow', resume, { signal: events.signal })
  return () => {
    disposed = true
    stop()
    events.abort()
    resize.disconnect()
    intersection.disconnect()
  }
}
