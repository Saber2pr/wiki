import { createWikiPostPath, normalizeWikiPath, parseWikiLeaf } from './parseWikiLeaf'

export interface Wiki404Candidate {
  title: string
  path: string
  exact: boolean
}

export const getWiki404Candidates = (wiki: string, pathname: string): Wiki404Candidate[] => {
  const requested = normalizeWikiPath(pathname)
  const base = normalizeWikiPath(window.__basename || '')
  if (base !== '/' && requested !== base && !requested.startsWith(base + '/')) return []
  const relative = base !== '/' && requested.startsWith(base + '/') ? requested.slice(base.length) : requested
  const parts = relative.split('/').filter(Boolean)
  const legacySource = parts[0] === 'blog'
  const sourcePath = (legacySource ? parts.slice(1) : parts).join('/').replace(/\.md$/, '')
  const targetName = parts.at(-1)?.replace(/\.md$/, '')
  if (!targetName) return []
  const knownNavs = new Set(['posts', ...(window.__navlist || [])])
  const lines = wiki.split('\n').filter(line => line.trim())
  const directories: { indent: number; name: string }[] = []
  const leaves: (Wiki404Candidate & { source: string; href: string })[] = []
  lines.forEach((line, index) => {
    const indent = line.length - line.trimStart().length
    while (directories.length && directories[directories.length - 1].indent >= indent) directories.pop()
    const next = lines[index + 1]
    if (next && next.length - next.trimStart().length > indent) {
      directories.push({ indent, name: line.trim() })
      return
    }
    const { name, href, nav } = parseWikiLeaf(line.trim())
    if (!href || !/^\d+(?:\/\d+)*$/.test(href)) return
    knownNavs.add(nav)
    const path = createWikiPostPath(href, nav)
    if (normalizeWikiPath(path) === requested) return // Never redirect a missing URL to itself.
    leaves.push({ title: name, href, path, exact: false, source: [...directories.map(dir => dir.name), name].join('/') })
  })
  const routeParts = parts.length > 1 && (knownNavs.has(parts[0]) || !/^\d+$/.test(parts[0])) ? parts.slice(1) : parts
  const numericRoute = !legacySource && routeParts.every(part => /^\d+$/.test(part))
  const byRoute = numericRoute ? leaves.filter(leaf => leaf.href === routeParts.join('/')) : []
  const bySource = legacySource ? leaves.filter(leaf => leaf.source === sourcePath) : []
  const byName = numericRoute ? [] : leaves.filter(leaf => leaf.title === targetName)
  const exact = byRoute.length ? byRoute : bySource.length ? bySource : byName
  const matches = exact.length ? exact : numericRoute ? [] : leaves.filter(leaf => leaf.title.includes(targetName))
  const unique = new Map<string, Wiki404Candidate>()
  matches.forEach(leaf => unique.set(leaf.path, { title: leaf.title, path: leaf.path, exact: exact.length > 0 }))
  return Array.from(unique.values())
}
