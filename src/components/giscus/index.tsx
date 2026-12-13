import React, { useEffect, useRef } from 'react'
import './style.less'

export interface GiscusConfig {
  repo: string
  repoId: string
  category: string
  categoryId: string
  mapping: string
  strict: string
  reactionsEnabled: string
  emitMetadata: string
  inputPosition: string
  theme: string
  lang: string
  loading: string
}

const attributes: Record<keyof GiscusConfig, string> = {
  repo: 'data-repo',
  repoId: 'data-repo-id',
  category: 'data-category',
  categoryId: 'data-category-id',
  mapping: 'data-mapping',
  strict: 'data-strict',
  reactionsEnabled: 'data-reactions-enabled',
  emitMetadata: 'data-emit-metadata',
  inputPosition: 'data-input-position',
  theme: 'data-theme',
  lang: 'data-lang',
  loading: 'data-loading',
}

const currentTheme = (config: GiscusConfig) =>
  document.documentElement.dataset.wikiTheme === 'dark'
    ? 'dark'
    : document.documentElement.dataset.wikiTheme === 'light'
      ? 'light'
      : config.theme

export const BlogGiscus = () => {
  const config = (window as Window & { __giscusConfig?: GiscusConfig }).__giscusConfig
  const hostRef = useRef<HTMLDivElement>()
  const chinese = document.documentElement.lang.startsWith('zh')

  useEffect(() => {
    const host = hostRef.current
    if (!host || !config) return

    host.replaceChildren()
    const script = document.createElement('script')
    script.src = 'https://giscus.app/client.js'
    script.id = 'wiki-giscus-client'
    script.async = true
    script.crossOrigin = 'anonymous'
    Object.entries(attributes).forEach(([key, attribute]) => {
      const value = key === 'theme' ? currentTheme(config) : config[key as keyof GiscusConfig]
      script.setAttribute(attribute, String(value))
    })
    host.appendChild(script)

    const applyTheme = () => {
      const frame = host.querySelector<HTMLIFrameElement>('iframe.giscus-frame')
      frame?.contentWindow?.postMessage(
        { giscus: { setConfig: { theme: currentTheme(config) } } },
        'https://giscus.app',
      )
    }
    const observer = new MutationObserver(applyTheme)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-wiki-theme'],
    })

    return () => {
      observer.disconnect()
      host.replaceChildren()
    }
  }, [config, window.location.pathname])

  if (!config) return null

  return (
    <section className="Blog-Giscus" aria-label={chinese ? '评论' : 'Comments'}>
      <div className="Blog-Giscus-Host" ref={hostRef} />
    </section>
  )
}
