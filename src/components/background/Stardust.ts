/** Shared ambient stars with local cursor-driven currents. */
export function startStardust(canvas: HTMLCanvasElement, monochrome = false, density = 1) {
  const context = canvas.getContext('2d')
  if (!context) return () => {}
  const events = new AbortController()
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  let width = 0
  let height = 0
  let frame = 0
  let animation = 0
  let previousTime = performance.now()
  const pointer = { x: 0, y: 0, vx: 0, vy: 0, active: false }
  const palette = [
    '236, 239, 245',
    '110, 216, 242',
    '130, 160, 245',
    '255, 186, 116',
    '232, 150, 202'
  ]
  const sprites = palette.map((color) => {
    const image = document.createElement('canvas')
    image.width = image.height = 48
    const ink = image.getContext('2d')!
    const glow = ink.createRadialGradient(24, 24, 0, 24, 24, 24)
    glow.addColorStop(0, `rgba(${color}, 0.85)`)
    glow.addColorStop(0.18, `rgba(${color}, 0.5)`)
    glow.addColorStop(0.5, `rgba(${color}, 0.14)`)
    glow.addColorStop(1, `rgba(${color}, 0)`)
    ink.fillStyle = glow
    ink.fillRect(0, 0, 48, 48)
    return image
  })
  let stars: {
    x: number
    y: number
    radius: number
    alpha: number
    phase: number
    depth: number
    dx: number
    dy: number
    vx: number
    vy: number
    image: HTMLCanvasElement
  }[] = []

  const resize = () => {
    width = window.innerWidth
    height = window.innerHeight
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.floor(width * dpr)
    canvas.height = Math.floor(height * dpr)
    context.setTransform(dpr, 0, 0, dpr, 0, 0)
    const baseline = Math.min(Math.max(Math.round((width * height) / 5200), 65), 320)
    stars = Array.from({ length: Math.round((baseline * 2 * density) / 3) }, () => {
      const depth = 0.3 + Math.random() * 0.7
      const angle = Math.random() * Math.PI * 2
      const speed = (0.06 + Math.random() * 0.22) * depth
      const tint = Math.random()
      const color = tint < 0.35 ? 0 : tint < 0.58 ? 1 : tint < 0.75 ? 2 : tint < 0.92 ? 3 : 4
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        radius:
          (Math.random() < 0.6 ? 3 + Math.random() * 3 : 7 + Math.random() * 5) *
          (width < 640 ? 0.85 : 1),
        alpha: 0.3 + Math.random() * 0.5,
        phase: Math.random() * Math.PI * 2,
        depth,
        dx: Math.cos(angle) * speed,
        dy: Math.sin(angle) * speed,
        vx: 0,
        vy: 0,
        image: sprites[monochrome ? 0 : color]
      }
    })
  }

  const resetPointer = () => {
    pointer.active = false
    pointer.vx = pointer.vy = 0
  }
  const updatePointer = (event: PointerEvent) => {
    if (motion.matches || event.pointerType === 'touch') return
    pointer.vx = pointer.active ? Math.max(-40, Math.min(40, event.clientX - pointer.x)) : 0
    pointer.vy = pointer.active ? Math.max(-40, Math.min(40, event.clientY - pointer.y)) : 0
    pointer.x = event.clientX
    pointer.y = event.clientY
    pointer.active = true
  }

  const draw = (now = performance.now()) => {
    const step = Math.min(Math.max((now - previousTime) / (1000 / 60), 0.1), 2)
    previousTime = now
    context.clearRect(0, 0, width, height)
    const moving = !motion.matches
    context.globalCompositeOperation = 'lighter'
    for (const star of stars) {
      const x = star.x
      const y = star.y
      context.globalAlpha = moving
        ? star.alpha * (0.82 + Math.sin(frame * 0.009 + star.phase) * 0.18)
        : star.alpha
      context.drawImage(
        star.image,
        x - star.radius,
        y - star.radius,
        star.radius * 2,
        star.radius * 2
      )
      if (!moving) continue
      if (pointer.active) {
        const dx = pointer.x - x
        const dy = pointer.y - y
        const distance = Math.hypot(dx, dy)
        if (distance > 0 && distance < 240) {
          const force = (1 - distance / 240) ** 2 * star.depth * step
          star.vx +=
            ((dx / distance) * 0.035 - (dy / distance) * 0.055 + pointer.vx * 0.028) * force
          star.vy +=
            ((dy / distance) * 0.035 + (dx / distance) * 0.055 + pointer.vy * 0.028) * force
        }
      }
      star.vx = Math.max(-2.8, Math.min(2.8, star.vx * 0.95 ** step))
      star.vy = Math.max(-2.8, Math.min(2.8, star.vy * 0.95 ** step))
      star.x += (star.dx + star.vx + Math.sin(frame * 0.005 + star.phase) * 0.035) * step
      star.y += (star.dy + star.vy + Math.cos(frame * 0.004 + star.phase) * 0.035) * step
      const edge = 48
      if (star.y > height + edge) star.y = -edge
      if (star.y < -edge) star.y = height + edge
      if (star.x < -edge) star.x = width + edge
      if (star.x > width + edge) star.x = -edge
    }
    context.globalAlpha = 1
    context.globalCompositeOperation = 'source-over'
    pointer.vx *= 0.85 ** step
    pointer.vy *= 0.85 ** step
    frame += step
    if (moving && !document.hidden) animation = requestAnimationFrame(draw)
  }
  const restart = () => {
    cancelAnimationFrame(animation)
    previousTime = performance.now()
    draw()
  }
  const stop = () => {
    cancelAnimationFrame(animation)
    events.abort()
  }
  resize()
  draw()
  window.addEventListener(
    'resize',
    () => {
      resize()
      restart()
    },
    { passive: true, signal: events.signal }
  )
  window.addEventListener('pointermove', updatePointer, { passive: true, signal: events.signal })
  document.addEventListener('pointerleave', resetPointer, { passive: true, signal: events.signal })
  window.addEventListener('blur', resetPointer, { signal: events.signal })
  document.addEventListener('visibilitychange', restart, { signal: events.signal })
  motion.addEventListener('change', restart, { signal: events.signal })
  window.addEventListener('pagehide', () => cancelAnimationFrame(animation), {
    signal: events.signal
  })
  window.addEventListener('pageshow', restart, { signal: events.signal })
  return stop
}
