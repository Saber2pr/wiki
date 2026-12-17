const copyText = async (text: string) => {
  if (navigator.clipboard?.writeText) {
    try { await navigator.clipboard.writeText(text); return } catch { /* fallback below */ }
  }
  const area = document.createElement('textarea')
  area.value = text
  area.style.cssText = 'position:fixed;left:-9999px;top:0'
  document.body.appendChild(area)
  area.select()
  const copied = document.execCommand('copy')
  area.remove()
  if (!copied) throw new Error('Copy unavailable')
}

export const enhanceArticleCode = (root: HTMLElement) => {
  let active = true
  const disposers: Array<() => void> = []
  const blocks = Array.from(root.querySelectorAll<HTMLElement>('pre > code'))
  const highlight = async (code: HTMLElement) => {
    if (code.dataset.wikiHighlighted || code.dataset.wikiMermaid) return
    const language = /\blanguage-([\w+#.-]+)/i.exec(code.className)?.[1]?.toLowerCase()
    if (!language) return
    try {
      if (language === 'mermaid') {
        code.dataset.wikiMermaid = 'pending'
        const module = await import(/* webpackChunkName: "wiki-mermaid" */ './wiki-mermaid')
        if (active && code.isConnected) disposers.push(module.enhanceMermaid(code.parentElement.parentElement, code.parentElement, code))
        return
      }
      code.dataset.wikiHighlighted = 'pending'
      const module = await import('./wiki-highlight')
      if (active && code.isConnected) await module.highlight(code, language, () => active && code.isConnected)
    } catch {
      if (language === 'mermaid' && active) code.dataset.wikiMermaid = 'error'
      // Original plain code remains readable if a chunk cannot load.
    }
  }
  const observe = (rootMargin: string) => typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) {
      if (/(?:^|\s)language-mermaid(?:\s|$)/i.test(entry.target.className)) diagrams?.unobserve(entry.target)
      else observer?.unobserve(entry.target)
      void highlight(entry.target as HTMLElement)
    }
  }, { rootMargin })
  const observer = observe('200px 0px')
  // Diagram engines are substantially heavier than syntax highlighting.
  const diagrams = observe('0px')

  for (const code of blocks) {
    const pre = code.parentElement
    const wrapper = document.createElement('div')
    wrapper.className = 'MD2JSX-Code WikiCode'
    if (/(?:^|\s)language-mermaid(?:\s|$)/i.test(code.className)) wrapper.classList.add('WikiMermaid')
    pre.before(wrapper)
    wrapper.appendChild(pre)
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'WikiCode-Copy'
    const chinese = document.documentElement.lang.startsWith('zh')
    const label = chinese ? '复制' : 'Copy'
    button.textContent = label
    button.setAttribute('aria-label', chinese ? '复制代码' : 'Copy code')
    const text = code.textContent
    let timer: ReturnType<typeof setTimeout>
    const click = () => {
      void copyText(text).then(() => {
        if (!active) return
        button.textContent = chinese ? '已复制' : 'Copied'
        clearTimeout(timer)
        timer = setTimeout(() => { button.textContent = label }, 1500)
      }).catch(() => { if (active) button.textContent = chinese ? '复制失败' : 'Copy failed' })
    }
    button.addEventListener('click', click)
    wrapper.appendChild(button)
    disposers.push(() => {
      clearTimeout(timer)
      button.removeEventListener('click', click)
      button.remove()
      wrapper.before(pre)
      wrapper.remove()
    })
    const viewport = /(?:^|\s)language-mermaid(?:\s|$)/i.test(code.className) ? diagrams : observer
    if (viewport) viewport.observe(code)
    else void highlight(code)
  }
  return () => {
    active = false
    observer?.disconnect()
    diagrams?.disconnect()
    disposers.reverse().forEach(dispose => dispose())
  }
}
