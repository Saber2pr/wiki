// The builder supplies IDs from its rendered Markdown. Reuse them after React
// takes over so links keep working without changing existing English anchors.
export const wikiHeadingIds = () => (tree: any) => {
  if (!Array.isArray(window.__headingIds)) return
  let index = 0
  const visit = (node: any) => {
    if (/^h[1-6]$/.test(node.tagName || '')) {
      const heading = window.__headingIds[index++]
      if (heading?.tagName === node.tagName && typeof heading.id === 'string') {
        node.properties = node.properties || {}
        if (node.properties.id === undefined) node.properties.id = heading.id
      }
    }
    node.children?.forEach(visit)
  }
  visit(tree)
}
