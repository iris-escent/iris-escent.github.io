import { ORBIT_HEIGHT, ORBIT_WIDTH, orbitPoint } from './orbit-geometry'

/** Content stars share the existing orbit; interaction pauses their motion. */
export function initOrbitContent(root: HTMLElement) {
  const scene = root.closest<HTMLElement>('.orbit-scene')
  const trigger = root.querySelector<HTMLButtonElement>('[data-friends-trigger]')
  const layer = root.querySelector<HTMLElement>('[data-friends-layer]')
  const closeButton = root.querySelector<HTMLButtonElement>('[data-friends-close]')
  if (!scene || !trigger || !layer || !closeButton || root.dataset.initialized) return
  root.dataset.initialized = 'true'
  let open = false
  let ignoreFocus = false
  let hideTimer: ReturnType<typeof setTimeout> | undefined
  let enterFrame = 0
  let orbitFrame = 0
  let previous = 0
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const markers = Array.from(root.querySelectorAll<HTMLElement>('[data-orbit-angle]')).map(
    (element) => ({
      element,
      angle: Number(element.dataset.orbitAngle),
      labelWidth: element.querySelector<HTMLElement>('.star-label')?.offsetWidth ?? 90,
      hovered: false,
      focused: false
    })
  )
  let sceneLeft = 0,
    sceneWidth = 1
  const place = (marker: (typeof markers)[number]) => {
    const p = orbitPoint(marker.angle)
    marker.element.style.setProperty(
      '--left',
      String((p.x / ORBIT_WIDTH) * 100) + '%'
    )
    marker.element.style.setProperty('--top', String((p.y / ORBIT_HEIGHT) * 100) + '%')
    const left = (p.x / ORBIT_WIDTH) * 100
    const room = innerWidth - 12 - (sceneLeft + (sceneWidth * left) / 100 + 14)
    marker.element.style.setProperty('--label-shift', Math.min(0, room - marker.labelWidth) + 'px')
  }
  const syncBounds = () => {
    const rect = scene.getBoundingClientRect()
    sceneLeft = rect.left
    sceneWidth = rect.width
    // Keep the visible galaxy proportional to the artwork, with a readable mobile minimum.
    scene.style.setProperty('--star-size', Math.max(40, Math.min(108, rect.width * 0.08)) + 'px')
    markers.forEach(place)
  }
  const stopOrbit = () => {
    cancelAnimationFrame(orbitFrame)
    orbitFrame = 0
    previous = 0
  }
  const animateOrbit = (now: number) => {
    orbitFrame = 0
    if (document.hidden || reducedMotion.matches) return
    const dt = previous ? Math.min((now - previous) / 1000, 0.05) : 0
    previous = now
    for (const marker of markers) {
      if (!open && !marker.hovered && !marker.focused) marker.angle += dt * 0.035
      place(marker)
    }
    orbitFrame = requestAnimationFrame(animateOrbit)
  }
  const resumeOrbit = () => {
    stopOrbit()
    if (!document.hidden && !reducedMotion.matches) orbitFrame = requestAnimationFrame(animateOrbit)
  }
  for (const marker of markers) {
    marker.element.addEventListener('pointerenter', () => {
      marker.hovered = true
    })
    marker.element.addEventListener('pointerleave', () => {
      marker.hovered = false
    })
    marker.element.addEventListener('focus', () => {
      marker.focused = marker.element.matches(':focus-visible')
    })
    marker.element.addEventListener('blur', () => {
      marker.focused = false
    })
  }
  new ResizeObserver(syncBounds).observe(scene)
  window.addEventListener('resize', syncBounds, { passive: true })
  document.addEventListener('visibilitychange', resumeOrbit)
  reducedMotion.addEventListener('change', resumeOrbit)
  window.addEventListener('pageshow', resumeOrbit)
  syncBounds()
  resumeOrbit()

  const show = () => {
    clearTimeout(hideTimer)
    if (open) return
    const keyboardOpened = trigger.matches(':focus-visible')
    open = true
    layer.hidden = false
    closeButton.hidden = false
    trigger.setAttribute('aria-expanded', 'true')
    cancelAnimationFrame(enterFrame)
    // Establish the transparent start frame before opening, avoiding an initial flash.
    layer.getBoundingClientRect()
    enterFrame = requestAnimationFrame(() => {
      if (!open) return
      scene.setAttribute('data-friends-open', '')
      if (keyboardOpened) closeButton.focus({ preventScroll: true })
    })
  }
  const hide = (restoreFocus = false) => {
    clearTimeout(hideTimer)
    cancelAnimationFrame(enterFrame)
    open = false
    closeButton.hidden = true
    scene.removeAttribute('data-friends-open')
    trigger.setAttribute('aria-expanded', 'false')
    hideTimer = setTimeout(() => {
      if (!open) layer.hidden = true
    }, 460)
    if (restoreFocus) {
      ignoreFocus = true
      trigger.focus({ preventScroll: true })
      ignoreFocus = false
    }
  }
  trigger.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'touch') show()
  })
  trigger.addEventListener('focus', () => {
    if (!ignoreFocus) show()
  })
  // Entry stars hide on opening and therefore emit pointerleave/focusout themselves.
  // Close only through an explicit action, not those layout-induced events.
  trigger.addEventListener('click', show)
  closeButton.addEventListener('click', () => hide(true))
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && open) {
      event.preventDefault()
      hide(true)
    }
  })
  document.addEventListener('pointerdown', (event) => {
    if (!open || !(event.target instanceof Node)) return
    if (
      !layer.contains(event.target) &&
      !trigger.contains(event.target) &&
      !closeButton.contains(event.target)
    )
      hide()
  })
  window.addEventListener('pagehide', () => {
    hide()
    stopOrbit()
  })
}
