import { useEffect } from 'react'
import { origin } from '../config'

export const scrollWikiFragment = (root: ParentNode | null, hash: string) => {
  if (!root || !hash) return
  let id = hash.slice(1)
  try { id = decodeURIComponent(id) } catch { /* Literal malformed percent signs are valid IDs. */ }
  const target = Array.from(root.querySelectorAll<HTMLElement>('[id]')).find(node => node.id === id)
  if (target) target.scrollIntoView({ block: 'start' })
  else if (id.toLowerCase() === 'top') window.scrollTo(0, 0)
}

// The prerendered fragment target is removed when React takes over. Restore the
// position after parent mount effects, and again when lazy KaTeX content mounts.
export const useWikiFragment = (content: unknown) => {
  useEffect(() => {
    if (!origin.isWiki || window.__wikiClientNavigation) return
    const frame = window.requestAnimationFrame(() => {
      scrollWikiFragment(document.getElementById('root'), window.location.hash)
    })
    return () => window.cancelAnimationFrame(frame)
  }, [content])
}
