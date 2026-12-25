import type { GiscusConfig } from './index'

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

export const mountGiscus = (host: HTMLDivElement, config: GiscusConfig, onError?: () => void) => {
  host.replaceChildren()
  const script = document.createElement('script')
  script.src = 'https://giscus.app/client.js'
  script.id = 'wiki-giscus-client'
  script.async = true
  script.crossOrigin = 'anonymous'
  script.onerror = () => onError?.()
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
    script.onerror = null
    host.replaceChildren()
  }
}
