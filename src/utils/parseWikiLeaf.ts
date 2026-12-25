export const parseWikiLeaf = (title = '') => {
  const match = title.match(/^(.*):(\d+(?:\/\d+)*):@([^:]+)$/)
    || title.match(/^(.*):(\d+(?:\/\d+)*)(?::([^:]+))?$/)
  if (match) return { name: match[1], href: match[2], nav: match[3] || 'posts' }
  // Preserve the legacy shape for standalone app data that is not a wiki route.
  const [name, href, nav = 'posts'] = title.split(':')
  return { name, href, nav }
}

const clearSlash = (str: string) => str.replace(/^\/+/g, '').replace(/\/+$/g, '')

export const createWikiPostPath = (href: string, nav = 'posts') =>
  `${window.__basename}/${clearSlash(nav)}/${clearSlash(href)}/`

export const getCurrentWikiNav = () => window.__nav || 'posts'

export const normalizeWikiPath = (value: string) => {
  let path = value.split(/[?#]/)[0]
  try { path = decodeURIComponent(path) } catch { /* Keep malformed percent sequences literal. */ }
  return '/' + path.replace(/^\/+|\/+$/g, '')
}

export const getWikiHomeNode = <T extends { title: string; path?: string; children?: T[] }>(tree: T) =>
  (tree.children || []).find(node => !node.children && (
    window.__homeId ? parseWikiLeaf(node.title).href === window.__homeId : parseWikiLeaf(node.title).nav === 'posts'
  ))

export const findWikiNodePath = <T extends { title: string; path?: string; children?: T[] }>(tree: T, pathname: string): string | undefined => {
  const target = normalizeWikiPath(pathname)
  const nodes = [...(tree.children || [])]
  while (nodes.length) {
    const node = nodes.shift()
    if (node.children) nodes.push(...node.children)
    else {
      const { href, nav } = parseWikiLeaf(node.title)
      if (href && normalizeWikiPath(createWikiPostPath(href, nav)) === target) return node.path
    }
  }
}

export const getWikiNavTitle = (nav: string) =>
  Object.prototype.hasOwnProperty.call(window.__navTitles || {}, nav)
    ? window.__navTitles[nav] || nav
    : nav

export const filterTreeByNav = <T extends { title: string; path?: string; children?: T[] }>(
  tree: T,
  nav = getCurrentWikiNav()
): T => {
  // Native HTML already contains the visible tab tree, with original paths.
  if (tree['wikiScoped']) return tree
  const isLeaf = (node: T) => !Array.isArray(node.children)
  const home = getWikiHomeNode(tree)

  const filterNode = (node: T, isRootChild = false): T | null => {
    if (!node) {
      return null
    }

    if (isLeaf(node)) {
      // Only the actual home page is shared; other root-level articles belong
      // to their own nav just like nested articles.
      if (isRootChild && node.path === home?.path) {
        return { ...node }
      }
      const { nav: leafNav } = parseWikiLeaf(node.title)
      if (leafNav !== nav) {
        return null
      }
      return { ...node }
    }

    const filteredChildren = (node.children || [])
      .map(child => filterNode(child, false))
      .filter((child): child is T => !!child?.path)

    if (filteredChildren.length === 0) {
      return null
    }

    return {
      ...node,
      children: filteredChildren,
    }
  }

  const filteredChildren = (tree.children || [])
    .map(child => filterNode(child, true))
    .filter((child): child is T => !!child?.path)

  const navTitle = getWikiNavTitle(nav)
  const visibleChildren = filteredChildren.flatMap(child => {
    if (nav !== 'posts' && Array.isArray(child.children) && [nav, navTitle].includes(child.title)) {
      // Only lift the tab's own outer folder; preserve child paths and directories.
      return child.children
    }
    return [child]
  })

  return {
    ...tree,
    children: visibleChildren,
  }
}
