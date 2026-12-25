import React, { Suspense, useLayoutEffect, useRef, useState } from 'react'
import { useWikiFragment } from '../../hooks/useWikiFragment'
import './wiki-content.less'

const LegacyMarkdown = React.lazy(() => import('./renderer').then(module => ({ default: module.Markdown })))

const StaticContent: React.FC<{ source: HTMLElement }> = ({ source }) => {
  const marker = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const parent = marker.current.parentElement
    const nodes = Array.from(source.childNodes)
    const anchor = marker.current.nextSibling
    for (const node of nodes) parent.insertBefore(node, anchor)
    // Builder tables keep their nodes and semantics while gaining the existing scroll wrapper.
    const tables: Array<() => void> = []
    for (const table of Array.from(parent.querySelectorAll('table'))) {
      if (table.parentElement.classList.contains('blog_table_wrap')) continue
      const wrapper = document.createElement('div')
      wrapper.className = 'blog_table_wrap'
      table.before(wrapper)
      wrapper.appendChild(table)
      tables.push(() => { wrapper.before(table); wrapper.remove() })
    }
    let active = true
    let stop = () => {}
    if (parent.querySelector('pre > code')) {
      void import(/* webpackChunkName: "wiki-code" */ './wiki-code').then(module => {
        if (active && parent.isConnected) stop = module.enhanceArticleCode(parent)
      }).catch(() => { /* Formatted source stays readable if enhancement is unavailable. */ })
    }
    return () => {
      active = false
      stop()
      tables.forEach(unwrap => unwrap())
      for (const node of nodes) node.parentNode?.removeChild(node)
    }
  }, [source])
  return <span ref={marker} hidden data-wiki-static-content="" />
}

// Ordinary articles reuse the exact nodes already painted by the builder.
// Formula pages retain the old Markdown/KaTeX behavior as an async fallback.
export const WikiMarkdown: React.FC = React.memo(({ children }) => {
  const [source] = useState(() => window.__wikiContentSource || document.querySelector<HTMLElement>('#root-pre .ssr-content-main'))
  useWikiFragment(children)
  const fallback = source ? <StaticContent source={source} /> : null
  if (source && !/\$\$[\s\S]*?\$\$/.test(String(children))) return fallback
  return <Suspense fallback={fallback}><LegacyMarkdown>{children}</LegacyMarkdown></Suspense>
})
