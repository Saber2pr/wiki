import type { TextTree } from './collect'

// Reuse the exact native tree already displayed. No request is on the handoff path.
export const readWikiMenu = (doc: Document, home?: { title: string; path: string }): TextTree | null => {
  const root = doc.querySelector<HTMLElement>('#root-pre [data-wiki-tree="1"]')
  if (!root) return null
  const read = (list: Element, parent = '/blog'): TextTree[] => Array.from(list.children).map(item => {
    const node = item.firstElementChild as HTMLElement
    if (!node) throw Error('Invalid native menu')
    if (node.tagName === 'DETAILS') {
      const path = node.dataset.wikiPath
      const children = node.querySelector(':scope > ul')
      if (!path || !children) throw Error('Missing native menu directory')
      return { title: path.split('/').pop(), path, children: read(children, path) } as TextTree
    }
    const href = node.getAttribute('href') || ''
    const base = window.__basename || ''
    const route = href.startsWith(base + '/') && href.slice(base.length).match(/^\/([^/]+)\/(\d+(?:\/\d+)*)\/$/)
    if (!route) throw Error('Invalid native menu leaf')
    // Preserve the rare labels normalized by parseTitle; other text is already exact.
    const title = `${node.dataset.wikiName || node.textContent}:${route[2]}:@${route[1]}`
    const prefix = (item as HTMLElement).dataset.wikiParent || parent
    return { title, path: `${prefix}/${title}` } as TextTree
  })
  const tree = { title: 'blog', path: '/blog', children: [...(home ? [home] : []), ...read(root)], wikiScoped: true }
  return tree as TextTree
}

const pending = new Map<string, Promise<TextTree>>()
// Search/404 alone need all tabs. The content-hashed URL is shared across pages.
export const loadWikiIndex = (): Promise<TextTree> => {
  const uri = window.__wikiIndexUri
  if (!uri) return import('./parseTree').then(module => module.parseTree(window.__wiki || '', 'blog', true))
  if (!pending.has(uri)) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 12000)
    const request = Promise.all([import('./parseTree'), fetch(uri, { signal: controller.signal }).then(response => {
      if (!response.ok) throw Error('Wiki index unavailable')
      return response.text()
    })]).then(([{ parseTree }, text]) => {
      const tree = parseTree(text, 'blog', true)
      window.__wiki = text
      return tree
    }).catch(error => { pending.delete(uri); throw error }).finally(() => clearTimeout(timer))
    pending.set(uri, request)
  }
  return pending.get(uri)
}
