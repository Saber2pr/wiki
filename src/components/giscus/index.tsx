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

export const BlogGiscus = () => {
  const config = (window as Window & { __giscusConfig?: GiscusConfig }).__giscusConfig
  const hostRef = useRef<HTMLDivElement>()
  const chinese = document.documentElement.lang.startsWith('zh')

  useEffect(() => {
    const host = hostRef.current
    if (!host || !config) return

    let active = true
    let dispose: (() => void) | undefined
    let started = false
    const failed = () => {
      dispose?.()
      dispose = undefined
      started = false
      if (active) {
        const button = document.createElement('button')
        button.type = 'button'
        button.textContent = chinese ? '评论加载失败，点击重试。' : 'Comments unavailable. Click to retry.'
        host.replaceChildren(button)
      }
    }
    const load = () => {
      if (started) return
      started = true
      observer?.disconnect()
      void import(/* webpackChunkName: "wiki-comments" */ './load').then(module => {
        if (active && host.isConnected) dispose = module.mountGiscus(host, config, failed)
      }).catch(failed)
    }
    const retry = () => { if (!started) { host.textContent = ''; load() } }
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) load()
    }, { rootMargin: '200px 0px' })
    host.addEventListener('click', retry)
    if (observer) observer.observe(host)
    else load()
    return () => {
      active = false
      observer?.disconnect()
      host.removeEventListener('click', retry)
      dispose?.()
    }
  }, [config, window.location.pathname])

  if (!config) return null

  return (
    <section className="Blog-Giscus" aria-label={chinese ? '评论' : 'Comments'}>
      <div className="Blog-Giscus-Host" ref={hostRef} />
    </section>
  )
}
