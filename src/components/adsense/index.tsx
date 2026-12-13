import React, { useEffect, useRef } from 'react'
import { origin } from '../../config'

export interface AdsenseProps {}

export const Adsense: React.FC<AdsenseProps> = ({}) => {
  const slot = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!window.__adsSlotHtml) return
    const adsWindow = window as typeof window & { adsbygoogle?: { push: (value: object) => void } }
    if (!origin.isWiki) {
      ;(adsWindow.adsbygoogle = adsWindow.adsbygoogle || []).push({})
      return
    }
    let active = true
    let requested = false
    const request = () => {
      if (requested) return
      requested = true
      const ready = window.__loadWikiAds ? window.__loadWikiAds() : Promise.resolve()
      void ready.then(() => {
        if (active && !slot.current?.querySelector('[data-adsbygoogle-status]')) {
          ;(adsWindow.adsbygoogle = adsWindow.adsbygoogle || []).push({})
        }
      }).catch(() => { /* Ad blockers and offline mode must not affect article reading. */ })
    }
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect()
        request()
      }
    }, { rootMargin: '300px 0px' })
    if (observer) observer.observe(slot.current)
    else request()
    return () => { active = false; observer?.disconnect() }
  }, [])
  if (!window.__adsSlotHtml) return null
  return (
    <div ref={slot}
      className={origin.isWiki ? 'WikiAds' : undefined}
      style={{ width: '100%', height: 'auto', ...(origin.isWiki ? { minHeight: '280px' } : {}) }}
      dangerouslySetInnerHTML={{ __html: decodeURIComponent(window.__adsSlotHtml) }}
    />
  )
}
