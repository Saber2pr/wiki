import nProgress from 'nprogress'
import { readWikiMenu } from './wikiMenuData'
import { scrollWikiFragment } from '../hooks/useWikiFragment'

const pageFields = ['__nav', '__is404', '__isArticle', '__publishedTime', '__modifiedTime',
  '__title', '__headingIds', '__blog', '__updateTime', '__expandDirs'] as const
const headSelector = 'title,meta[name="description"],meta[name="keywords"],meta[name="robots"],meta[property^="article:"],meta[property^="og:"],meta[name^="twitter:"],link[rel="canonical"],script[type="application/ld+json"]'
type Point = { x: number; y: number }
type Page = { doc: Document; content: HTMLElement; values: Record<string, unknown> }

// Only JSON literals from the versioned builder bootstrap are read. No fetched
// script (including integrations or Markdown scripts) is ever evaluated.
export const readWikiPage = (html: string, identity: string): Page => {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  if (doc.querySelector('meta[name="wiki-navigation"]')?.getAttribute('content') !== identity || doc.querySelector('base')) {
    throw Error('Incompatible wiki shell')
  }
  const script = doc.querySelector('#wiki-page-bootstrap')?.textContent || ''
  const values: Record<string, unknown> = Object.create(null)
  for (const field of pageFields) {
    const literal = script.match(new RegExp('^\\s*window\\.' + field + ' = (.+)$', 'm'))?.[1]
    if (literal === undefined) throw Error('Missing wiki page data')
    values[field] = JSON.parse(literal)
  }
  const content = doc.querySelector<HTMLElement>('#root-pre .ssr-content-main')
  if (!content || !doc.title || typeof values.__blog !== 'string' || typeof values.__title !== 'string'
    || typeof values.__nav !== 'string' || typeof values.__is404 !== 'boolean' || typeof values.__isArticle !== 'boolean'
    || !Array.isArray(values.__headingIds) || !Array.isArray(values.__expandDirs)
    || ['__publishedTime', '__modifiedTime', '__updateTime'].some(field => typeof values[field] !== 'string')) throw Error('Invalid wiki page data')
  // Script-dependent custom articles retain their full document lifecycle.
  if (content.querySelector('script') || Array.from(content.querySelectorAll('*')).some(node =>
    Array.from(node.attributes).some(attr => /^on/i.test(attr.name)))) throw Error('Scripted wiki article')
  if (window.__wikiIndexUri) {
    const tree = readWikiMenu(doc, window.__wikiHome)
    if (!tree) throw Error('Missing native wiki menu')
    values.__wikiTree = tree
  }
  const encoding = script.match(/^\s*window\.__blogEncoding = (.+)$/m)?.[1]
  values.__blogEncoding = encoding ? JSON.parse(encoding) : 'uri'
  if (values.__blogEncoding !== 'text' && values.__blogEncoding !== 'uri') throw Error('Invalid content encoding')
  if (values.__blogEncoding !== 'text') decodeURIComponent(values.__blog)
  return { doc, content, values }
}

const storageKey = 'wiki-navigation-positions'
const storedPositions = (): Array<Point & { href: string; key: string; at?: number }> => {
  try {
    const value = JSON.parse(sessionStorage.getItem(storageKey) || '[]')
    return Array.isArray(value) ? value.filter(point => point && typeof point.key === 'string'
      && typeof point.href === 'string' && Number.isFinite(point.x) && Number.isFinite(point.y)).slice(-100) : []
  } catch { return [] }
}
const localPoint = (url: URL, positions: Map<string, Point>): Point | undefined => {
  const saved = history.state?.wikiNavigation
  if (saved?.href !== url.href || typeof saved.key !== 'string' || !Number.isFinite(saved.x) || !Number.isFinite(saved.y)) return
  const memory = positions.get(saved.key)
  if (memory) return memory
  const stored = storedPositions().find(point => point.key === saved.key && point.href === saved.href)
  return stored && (stored.at || 0) > (saved.at || 0) ? stored : { x: saved.x, y: saved.y }
}

export const startWikiNavigation = (render: (done: () => void) => void) => {
  const identity = document.querySelector('meta[name="wiki-navigation"]')?.getAttribute('content')
  if (!identity?.startsWith('1:') || document.querySelector('base')) return () => {}
  const base = (window.__basename || '').replace(/\/$/, '')
  const positions = new Map<string, Point>()
  const entry = (url: URL) => ({ href: url.href, key: Math.random().toString(36).slice(2), x: 0, y: 0 })
  const cache = new Map<string, { html: string; expires: number }>()
  const oldRestoration = history.scrollRestoration
  let committed = location.href
  let serial = 0
  let controller: AbortController | undefined
  let saving = true
  let scrollFrame = 0
  let stopPosition = () => {}
  history.scrollRestoration = 'manual'

  const save = (persist = false) => {
    if (!saving || location.href !== committed) return
    const saved = history.state?.wikiNavigation
    const state = saved?.href === location.href && saved.key ? saved : entry(new URL(location.href))
    const point = { ...state, x: scrollX, y: scrollY, at: Date.now() }
    positions.set(state.key, point)
    if (persist) {
      // Browsers may snapshot history.state before pagehide during reload.
      // One bounded, tab-local record avoids writing storage on every scroll.
      try {
        const stored = storedPositions().filter(item => item.key !== point.key)
        sessionStorage.setItem(storageKey, JSON.stringify([...stored, point].slice(-100)))
      } catch { /* Storage restrictions must not prevent navigation. */ }
    }
    history.replaceState({ ...history.state, wikiNavigation: point }, '', location.href)
  }
  const initialPoint = localPoint(new URL(location.href), positions)
  if (initialPoint) positions.set(history.state.wikiNavigation.key, initialPoint)
  else save()
  const scroll = () => {
    if (scrollFrame) return
    const href = location.href
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = 0
      const state = history.state?.wikiNavigation
      if (saving && href === committed && href === location.href && state?.href === href) {
        positions.set(state.key, { x: scrollX, y: scrollY })
      }
    })
  }
  const position = (url: URL, point?: Point) => {
    stopPosition()
    let frame = 0
    const restore = () => {
      if (point) window.scrollTo(point.x, point.y)
      else if (url.hash) scrollWikiFragment(document.getElementById('root'), url.hash)
      else window.scrollTo(0, 0)
    }
    // Formula rendering and image loading can change the document height. Stop
    // restoring as soon as the user starts reading or after a bounded interval.
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(restore) }
    const observer = new MutationObserver(schedule)
    const root = document.querySelector('.Blog-Main')
    if (root && (point || url.hash)) observer.observe(root, { childList: true, subtree: true })
    const end = () => {
      clearTimeout(timer); cancelAnimationFrame(frame); observer.disconnect()
      document.removeEventListener('load', schedule, true)
      for (const event of ['wheel', 'touchstart', 'pointerdown', 'keydown']) window.removeEventListener(event, end)
    }
    const timer = window.setTimeout(end, 5000)
    if (point || url.hash) document.addEventListener('load', schedule, true)
    for (const event of ['wheel', 'touchstart', 'pointerdown', 'keydown']) window.addEventListener(event, end, { once: true })
    stopPosition = end
    restore(); schedule()
  }
  const inside = (url: URL) => url.origin === location.origin && !url.username && !url.password
    && (!base || url.pathname === base || url.pathname.startsWith(base + '/'))
  const navigate = async (url: URL, mode: 'push' | 'pop' | 'replace' = 'push') => {
    const id = ++serial
    controller?.abort()
    stopPosition()
    nProgress.start()
    const point = mode === 'pop' ? localPoint(url, positions) : undefined
    if (mode === 'pop') saving = false
    const old = new URL(committed)
    const sameDocument = url.pathname === old.pathname && url.search === old.search
    let timeout: number
    try {
      let page: Page | undefined
      if (!sameDocument) {
        const pending = new AbortController()
        controller = pending
        timeout = window.setTimeout(() => pending.abort(), 12000)
        const key = url.origin + url.pathname + url.search
        const cached = cache.get(key)
        const hit = cached && cached.expires > Date.now()
        let html = hit ? cached.html : undefined
        if (!html) {
          const response = await fetch(key, { signal: controller.signal, credentials: 'same-origin', headers: { Accept: 'text/html' } })
          const finalURL = new URL(response.url)
          if ((!response.ok && response.status !== 404) || !inside(finalURL)
            || finalURL.href !== key
            || !response.headers.get('content-type')?.includes('text/html')) throw Error('Not a wiki page')
          html = await response.text()
        }
        if (id !== serial) return
        page = readWikiPage(html, identity)
        cache.delete(key); cache.set(key, { html, expires: hit ? cached.expires : Date.now() + 60000 })
        if (cache.size > 6) cache.delete(cache.keys().next().value)
      }
      if (id !== serial) return
      clearTimeout(timeout)
      if (mode !== 'pop') {
        save()
        const state = { ...history.state, wikiNavigation: entry(url) }
        if (mode === 'replace' || url.href === committed) history.replaceState(state, '', url.href)
        else history.pushState(state, '', url.href)
      }
      committed = url.href
      saving = true
      if (mode === 'pop' && history.state?.wikiNavigation?.href !== url.href) {
        history.replaceState({ ...history.state, wikiNavigation: entry(url) }, '', url.href)
      }
      if (positions.size > 100) positions.delete(positions.keys().next().value)
      const done = () => {
        position(url, point)
        nProgress.done()
      }
      if (page) {
        Object.assign(window, page.values)
        const source = document.createElement('div')
        while (page.content.firstChild) source.appendChild(page.content.firstChild)
        window.__wikiContentSource = source
        window.__wikiClientNavigation = true
        document.documentElement.lang = page.doc.documentElement.lang
        document.documentElement.classList.toggle('wiki-rss-reading', window.__isArticle === true && url.searchParams.get('from') === 'rss')
        document.head.querySelectorAll(headSelector).forEach(node => node.remove())
        page.doc.head.querySelectorAll(headSelector).forEach(node => document.head.appendChild(document.importNode(node, true)))
        render(done)
      } else done()
    } catch {
      if (id !== serial) return
      nProgress.done()
      // Keep the server's redirects, error pages and ordinary browser behavior.
      if (mode === 'replace') location.replace(url.href)
      else location.assign(url.href)
    } finally {
      clearTimeout(timeout)
    }
  }
  const click = (event: MouseEvent) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const link = (event.target as Element)?.closest?.('a[href]') as HTMLAnchorElement
    if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')
      || link.hasAttribute('data-wiki-reload') || link.rel.split(/\s+/).includes('external') || link.closest('[contenteditable="true"]')) return
    const url = new URL(link.href)
    if (!inside(url) || /\.[^/]+\/?$/.test(url.pathname) && !/\.html?$/.test(url.pathname)) return
    event.preventDefault()
    void navigate(url)
  }
  const pop = () => { void navigate(new URL(location.href), 'pop') }
  const hash = () => {
    const url = new URL(location.href), old = new URL(committed)
    if (url.href !== committed && url.pathname === old.pathname && url.search === old.search) pop()
  }
  const programmatic = (href: string, replace = false) => {
    const url = new URL(href, location.href)
    if (inside(url)) void navigate(url, replace ? 'replace' : 'push')
    else location.assign(url.href)
  }
  const pagehide = () => {
    try { save(true) } finally {
      serial++; controller?.abort(); stopPosition(); nProgress.done()
      history.scrollRestoration = oldRestoration
    }
  }
  const pageshow = (event: PageTransitionEvent) => {
    if (!event.persisted) return
    history.scrollRestoration = 'manual'
    const url = new URL(location.href)
    if (url.href === committed) {
      saving = true
      position(url, localPoint(url, positions))
    } else void navigate(url, 'pop')
  }
  if (initialPoint) {
    // Reloads and native back/forward visits mount a fresh React shell. Retain
    // the saved coordinates instead of overwriting them with the initial top.
    window.__wikiClientNavigation = true
    position(new URL(location.href), initialPoint)
  }
  window.__navigateWiki = programmatic
  window.addEventListener('click', click)
  window.addEventListener('popstate', pop)
  window.addEventListener('hashchange', hash)
  window.addEventListener('scroll', scroll, { passive: true })
  window.addEventListener('pagehide', pagehide)
  window.addEventListener('pageshow', pageshow)
  return () => {
    serial++; controller?.abort(); stopPosition(); cancelAnimationFrame(scrollFrame)
    window.removeEventListener('click', click)
    window.removeEventListener('popstate', pop)
    window.removeEventListener('hashchange', hash)
    window.removeEventListener('scroll', scroll)
    window.removeEventListener('pagehide', pagehide)
    window.removeEventListener('pageshow', pageshow)
    history.scrollRestoration = oldRestoration
    if (window.__navigateWiki === programmatic) delete window.__navigateWiki
  }
}
