// This entire module (and Mermaid itself) is requested only near a Mermaid block.
let runtime: Promise<typeof import('mermaid')['default']>
let queue: Promise<unknown> = Promise.resolve()
let nextId = 0
const theme = () => document.documentElement.dataset.wikiTheme === 'dark' ? 'dark' : 'default'
const idle = () => new Promise<void>(resolve => {
  if ('requestIdleCallback' in window) (window as any).requestIdleCallback(() => resolve(), { timeout: 1000 })
  else setTimeout(resolve, 0)
})

const render = (source: string, palette: string, active: () => boolean) => {
  const job = queue.then(async () => {
    if (!active()) return null
    await idle()
    if (!active()) return null
    if (!runtime) runtime = import(/* webpackChunkName: "mermaid-runtime" */ 'mermaid').then(module => module.default)
      .catch(error => { runtime = undefined; throw error })
    const mermaid = await runtime
    if (!active()) return null
    mermaid.initialize({
      startOnLoad: false, securityLevel: 'strict', suppressErrorRendering: true,
      theme: palette as 'dark' | 'default', fontFamily: 'system-ui, sans-serif',
      maxTextSize: 50000, maxEdges: 500, htmlLabels: false, flowchart: { htmlLabels: false },
      secure: ['secure', 'securityLevel', 'startOnLoad', 'maxTextSize', 'maxEdges', 'suppressErrorRendering', 'htmlLabels', 'flowchart'],
    })
    const measure = document.createElement('div')
    measure.style.cssText = 'position:fixed;left:-100000px;top:0;visibility:hidden;width:1200px;pointer-events:none'
    document.body.appendChild(measure)
    let id: string
    do { id = `wiki-mermaid-${++nextId}` } while (document.getElementById(id) || document.getElementById(`d${id}`))
    try { return (await mermaid.render(id, source, measure)).svg }
    finally { measure.remove() }
  })
  // A malformed diagram must not block the next one, including theme updates.
  queue = job.then(() => {}, () => {})
  return job
}

export const enhanceMermaid = (wrapper: HTMLElement, pre: HTMLElement, code: HTMLElement) => {
  let active = true, near = typeof IntersectionObserver === 'undefined', drawing = false, palette = '', failedPalette = '', showingSource = false
  const source = code.textContent || ''
  const chinese = document.documentElement.lang.startsWith('zh')
  const diagram = document.createElement('div')
  diagram.className = 'WikiMermaid-Diagram'
  diagram.hidden = true
  diagram.setAttribute('role', 'img')
  diagram.setAttribute('aria-label', chinese ? 'Mermaid 图表' : 'Mermaid diagram')
  const toggle = document.createElement('button')
  toggle.type = 'button'
  toggle.className = 'WikiMermaid-Toggle'
  toggle.hidden = true
  const status = document.createElement('span')
  status.className = 'WikiMermaid-Status'
  status.setAttribute('role', 'status')
  wrapper.append(diagram, toggle, status)
  const syncView = () => {
    pre.hidden = !showingSource
    diagram.hidden = showingSource
    toggle.textContent = showingSource ? (chinese ? '图表' : 'Diagram') : (chinese ? '源码' : 'Source')
    toggle.setAttribute('aria-pressed', String(showingSource))
  }
  const click = () => { showingSource = !showingSource; syncView() }
  toggle.addEventListener('click', click)
  const draw = async () => {
    const wanted = theme()
    if (!active || !near || drawing || palette === wanted || failedPalette === wanted) return
    drawing = true
    code.dataset.wikiMermaid = 'pending'
    status.textContent = chinese ? '正在绘制图表…' : 'Rendering diagram…'
    try {
      const svg = await render(source, wanted, () => active && near && theme() === wanted && wrapper.isConnected)
      if (!active || !svg) return
      // Mermaid strict mode sanitizes its SVG; diagram clicks/HTML labels stay disabled.
      diagram.innerHTML = svg
      const title = diagram.querySelector('svg > title')?.textContent
      diagram.setAttribute('aria-label', title || (chinese ? 'Mermaid 图表' : 'Mermaid diagram'))
      const description = diagram.querySelector('svg > desc')?.id
      if (description) diagram.setAttribute('aria-describedby', description)
      else diagram.removeAttribute('aria-describedby')
      palette = wanted
      toggle.hidden = false
      status.textContent = ''
      code.dataset.wikiMermaid = 'true'
      syncView()
    } catch {
      if (!active) return
      failedPalette = wanted
      code.dataset.wikiMermaid = 'error'
      status.textContent = chinese ? '图表暂时无法绘制，已保留源码。' : 'Diagram unavailable; source preserved.'
      if (!palette) { pre.hidden = false; diagram.hidden = true }
    } finally {
      drawing = false
      if (active && theme() !== wanted) void draw()
    }
  }
  const viewport = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
    near = entries.some(entry => entry.isIntersecting)
    if (near) void draw()
  }, { rootMargin: '0px' })
  viewport?.observe(wrapper)
  const colors = new MutationObserver(() => { void draw() })
  colors.observe(document.documentElement, { attributes: true, attributeFilter: ['data-wiki-theme'] })
  void draw()
  return () => {
    active = false
    viewport?.disconnect()
    colors.disconnect()
    toggle.removeEventListener('click', click)
    diagram.remove(); toggle.remove(); status.remove()
    pre.hidden = false
    delete code.dataset.wikiMermaid
  }
}
