// Event-driven: no timers or animation loop while the page is idle.
export const startWikiReadingProgress = () => {
  let bar = document.getElementById('wiki-reading-progress')
  if (!bar) {
    bar = document.createElement('div')
    bar.id = 'wiki-reading-progress'
    bar.setAttribute('aria-hidden', 'true')
    document.body.appendChild(bar)
  }
  let frame = 0
  let previous = -1
  const refresh = () => {
    if (frame) return
    frame = requestAnimationFrame(() => {
      frame = 0
      const scroller = document.getElementById('root-pre') || document.scrollingElement
      if (!scroller) return
      const range = scroller.scrollHeight - scroller.clientHeight
      const progress = range > 0 ? Math.min(1, Math.max(0, scroller.scrollTop / range)) : 0
      if (progress !== previous) {
        bar.style.transform = `scaleX(${progress})`
        previous = progress
      }
    })
  }
  document.addEventListener('scroll', event => {
    if (event.target === document || event.target === document.getElementById('root-pre')) refresh()
  }, { passive: true, capture: true })
  window.addEventListener('resize', refresh, { passive: true })
  document.addEventListener('load', refresh, true)
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(refresh).observe(document.body)
  refresh()
  return refresh
}
