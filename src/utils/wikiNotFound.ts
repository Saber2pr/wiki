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
  let isCurrentRoute = false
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
    if (normalizeWikiPath(path) === requested) {
      isCurrentRoute = true
      return
    }
    leaves.push({ title: name, href, path, exact: false, source: [...directories.map(dir => dir.name), name].join('/') })
  })
  // A known canonical route must not recover to another article just because
  // that article happens to share a title or a numeric legacy source path.
  if (isCurrentRoute) return []
  const routeParts = parts.length > 1 && (knownNavs.has(parts[0]) || !/^\d+$/.test(parts[0])) ? parts.slice(1) : parts
  const numericRoute = routeParts.every(part => /^\d+$/.test(part))
  const byRoute = numericRoute ? leaves.filter(leaf => leaf.href === routeParts.join('/')) : []
  const bySource = legacySource ? leaves.filter(leaf => leaf.source === sourcePath) : []
  const byName = numericRoute ? [] : leaves.filter(leaf => leaf.title === targetName)
  // "blog" can be a nav or the legacy source prefix. Keep both exact
  // interpretations when ambiguous instead of picking an arbitrary redirect.
  const structural = [...byRoute, ...bySource]
  const titleOnly = (legacySource ? parts.slice(1) : parts).length === 1
  const exact = structural.length ? structural : titleOnly ? byName : []
  const matches = exact.length ? exact : byName.length ? byName : numericRoute ? [] : leaves.filter(leaf => leaf.title.includes(targetName))
  const unique = new Map<string, Wiki404Candidate>()
  matches.forEach(leaf => unique.set(leaf.path, { title: leaf.title, path: leaf.path, exact: exact.length > 0 }))
  return Array.from(unique.values())
}
