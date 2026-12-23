// Event-driven only: no idle animation, observers, canvas or scroll handlers.
let current: any
export const revealTheme = (update: () => void, point: { x: number; y: number }) => {
  const doc = document as any
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  if (!doc.startViewTransition || reduced.matches) {
    current?.skipTransition()
    update()
    return
  }
  if (current) { current.skipTransition(); update(); return }
  const root = document.documentElement
  const radius = Math.hypot(Math.max(point.x, innerWidth - point.x), Math.max(point.y, innerHeight - point.y))
  let updated = false
  const apply = () => { if (!updated) { updated = true; update() } }
  root.classList.add('wiki-theme-reveal')
  try {
    const transition = doc.startViewTransition(apply)
    current = transition
    const skip = () => { if (reduced.matches) transition.skipTransition() }
    reduced.addEventListener('change', skip)
    transition.ready.then(() => {
      root.animate({ clipPath: [`circle(0px at ${point.x}px ${point.y}px)`, `circle(${radius}px at ${point.x}px ${point.y}px)`] },
        { duration: 580, easing: 'cubic-bezier(.22,.65,.25,1)', pseudoElement: '::view-transition-new(root)' } as any)
    }).catch(() => {})
    transition.finished.catch(() => {}).finally(() => {
      reduced.removeEventListener('change', skip)
      if (current === transition) { current = undefined; root.classList.remove('wiki-theme-reveal') }
    })
  } catch { root.classList.remove('wiki-theme-reveal'); apply() }
}
