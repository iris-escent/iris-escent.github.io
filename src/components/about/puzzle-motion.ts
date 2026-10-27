import { pieces, size } from './puzzle'

/** Local spring motion. Faraway pieces stay still; hovering raises one piece. */
export function initPuzzleMotion(stage: HTMLElement, contains: (x: number, y: number) => boolean) {
  const svg = stage.querySelector<SVGSVGElement>('.portrait')!
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const events = new AbortController()
  const states = pieces.map((piece) => {
    const element = svg.querySelector<SVGGElement>(`[data-piece="${piece.id}"]`)!
    const anchor = document.createComment(piece.id)
    element.before(anchor)
    return {
      element,
      anchor,
      cx: piece.x + piece.width / 2,
      cy: piece.y + piece.height / 2,
      x: 0,
      y: 0,
      angle: 0,
      scale: 1,
      vx: 0,
      vy: 0,
      va: 0,
      vs: 0
    }
  })
  const pointer = { x: 0, y: 0, vx: 0, vy: 0, active: false }
  let hovered: SVGGElement | undefined
  let frame = 0,
    previous = performance.now()
  const editing = () =>
    document.body.hasAttribute('data-editing') ||
    (import.meta.env.DEV && new URLSearchParams(location.search).has('edit'))
  const setHovered = (element?: SVGGElement) => {
    if (hovered === element) return
    if (hovered) {
      hovered.classList.remove('is-hovered')
      const original = states.find((s) => s.element === hovered)
      original?.anchor.after(hovered)
    }
    hovered = element
    if (hovered) {
      hovered.classList.add('is-hovered')
      // SVG paints in DOM order: raise only the hovered piece above its neighbours.
      svg.append(hovered)
    }
  }
  const draw = (now: number) => {
    frame = 0
    const dt = Math.min(Math.max((now - previous) / 16.667, 0.25), 2)
    previous = now
    let unsettled = false
    for (const s of states) {
      const dx = pointer.x - s.cx,
        dy = pointer.y - s.cy
      const weight = pointer.active ? Math.max(0, 1 - Math.hypot(dx, dy) / 190) ** 2 : 0
      const hot = hovered === s.element
      if (
        !weight &&
        !hot &&
        Math.abs(s.x) +
          Math.abs(s.y) +
          Math.abs(s.angle) +
          Math.abs(s.scale - 1) +
          Math.abs(s.vx) +
          Math.abs(s.vy) +
          Math.abs(s.va) +
          Math.abs(s.vs) <
          0.001
      ) {
        s.x = s.y = s.angle = s.vx = s.vy = s.va = s.vs = 0
        s.scale = 1
        if (s.element.style.transform) s.element.style.transform = ''
        continue
      }
      const tx = Math.max(-5, Math.min(5, (dx * 0.08 + pointer.vx * 0.45) * weight))
      const ty = Math.max(-5, Math.min(5, (dy * 0.08 + pointer.vy * 0.45) * weight))
      const ta = Math.max(-1.6, Math.min(1.6, (dx * 0.014 + pointer.vx * 0.12) * weight))
      const ts = hot ? 1.105 : 1
      const spring = (position: number, velocity: number, target: number) => {
        const v = (velocity + (target - position) * 0.11 * dt) * 0.76 ** dt
        return [position + v * dt, v]
      }
      ;[s.x, s.vx] = spring(s.x, s.vx, tx)
      ;[s.y, s.vy] = spring(s.y, s.vy, ty)
      ;[s.angle, s.va] = spring(s.angle, s.va, ta)
      ;[s.scale, s.vs] = spring(s.scale, s.vs, ts)
      if (
        Math.abs(s.x - tx) +
          Math.abs(s.y - ty) +
          Math.abs(s.angle - ta) +
          Math.abs(s.scale - ts) +
          Math.abs(s.vx) +
          Math.abs(s.vy) +
          Math.abs(s.vs) >
        0.002
      )
        unsettled = true
      const reset =
        !pointer.active &&
        !unsettled &&
        Math.abs(s.x) + Math.abs(s.y) + Math.abs(s.angle) + Math.abs(s.scale - 1) < 0.003
      s.element.style.transform = reset
        ? ''
        : `translate(${s.x.toFixed(3)}px,${s.y.toFixed(3)}px) rotate(${s.angle.toFixed(3)}deg) scale(${s.scale.toFixed(4)})`
    }
    pointer.vx *= 0.75 ** dt
    pointer.vy *= 0.75 ** dt
    if ((unsettled || Math.abs(pointer.vx) + Math.abs(pointer.vy) > 0.02) && !document.hidden)
      frame = requestAnimationFrame(draw)
  }
  const wake = () => {
    if (motion.matches || editing() || frame) return
    previous = performance.now()
    frame = requestAnimationFrame(draw)
  }
  const leave = () => {
    pointer.active = false
    pointer.vx = pointer.vy = 0
    setHovered()
    wake()
  }
  stage.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType === 'touch' || motion.matches || editing()) return
      const matrix = svg.getScreenCTM()
      if (!matrix) return
      const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
      // Ignore the empty transparent corners of the silhouette.
      if (
        point.x < 0 ||
        point.x > size ||
        point.y < 0 ||
        point.y > size ||
        !contains(point.x / size, point.y / size)
      ) {
        leave()
        return
      }
      pointer.vx = pointer.active ? Math.max(-35, Math.min(35, point.x - pointer.x)) : 0
      pointer.vy = pointer.active ? Math.max(-35, Math.min(35, point.y - pointer.y)) : 0
      pointer.x = point.x
      pointer.y = point.y
      pointer.active = true
      const target =
        event.target instanceof Element ? event.target.closest<SVGGElement>('[data-piece]') : null
      setHovered(target ?? undefined)
      wake()
    },
    { passive: true, signal: events.signal }
  )
  stage.addEventListener('pointerleave', leave, { signal: events.signal })
  window.addEventListener('blur', leave, { signal: events.signal })
  const reset = () => {
    cancelAnimationFrame(frame)
    frame = 0
    pointer.active = false
    setHovered()
    for (const s of states) {
      s.x = s.y = s.angle = s.vx = s.vy = s.va = s.vs = 0
      s.scale = 1
      s.element.style.transform = ''
    }
  }
  motion.addEventListener('change', reset, { signal: events.signal })
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) reset()
    },
    { signal: events.signal }
  )
  window.addEventListener('pagehide', reset, { signal: events.signal })
  return () => {
    reset()
    events.abort()
  }
}
