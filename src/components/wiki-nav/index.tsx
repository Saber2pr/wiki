import './style.less'

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { getVisibleNavCount } from './overflow'

export interface WikiNavItem {
  key: string
  title: string
  href: string
  active: boolean
}

export const WikiNav = ({ items, onNavigate }: { items: WikiNavItem[]; onNavigate?: () => void }) => {
  const root = useRef<HTMLDivElement>(null)
  const measurements = useRef<HTMLDivElement>(null)
  const moreMeasure = useRef<HTMLSpanElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const popup = useRef<HTMLUListElement>(null)
  const pendingFocus = useRef<'first' | 'last' | null>(null)
  const [mobile, setMobile] = useState(() => window.innerWidth <= 790)
  const [visibleCount, setVisibleCount] = useState(1)
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState({ top: 0, left: 0 })
  const chinese = document.documentElement.lang.startsWith('zh')
  const moreLabel = chinese ? '更多' : 'More'
  const overflow = items.slice(visibleCount)
  const activeOverflow = overflow.find(item => item.active)

  useLayoutEffect(() => {
    let mounted = true
    let previousWidth = window.innerWidth
    const measure = () => {
      if (!mounted || !root.current || !measurements.current || !moreMeasure.current) return
      const widths = Array.from(measurements.current.querySelectorAll<HTMLElement>('[data-nav-width]'))
        .map(item => item.getBoundingClientRect().width)
      const smallScreen = window.innerWidth <= 790
      setMobile(smallScreen)
      setVisibleCount(smallScreen ? 1 : getVisibleNavCount(widths, root.current.getBoundingClientRect().width, moreMeasure.current.getBoundingClientRect().width))
      if (!smallScreen) setOpen(false)
    }
    const resize = () => {
      if (window.innerWidth !== previousWidth) setOpen(false)
      previousWidth = window.innerWidth
      measure()
    }
    measure()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    observer?.observe(root.current)
    observer?.observe(measurements.current)
    const nav = root.current.closest('nav')
    if (!observer) nav?.addEventListener('transitionend', measure)
    window.addEventListener('resize', resize)
    document.fonts?.ready.then(measure)
    return () => {
      mounted = false
      observer?.disconnect()
      nav?.removeEventListener('transitionend', measure)
      window.removeEventListener('resize', resize)
    }
  }, [items])

  useLayoutEffect(() => {
    if (!open || !button.current || !popup.current) return
    const anchor = button.current.getBoundingClientRect()
    const width = popup.current.getBoundingClientRect().width
    if (!mobile) setPosition({ top: anchor.bottom + 4, left: Math.max(8, Math.min(anchor.right - width, window.innerWidth - width - 8)) })
    if (pendingFocus.current) {
      const links = popup.current.querySelectorAll<HTMLAnchorElement>('a')
      links[pendingFocus.current === 'first' ? 0 : links.length - 1]?.focus()
      pendingFocus.current = null
    } else {
      const active = popup.current.querySelector<HTMLElement>('[aria-current]')
      if (active) {
        popup.current.scrollTop += active.getBoundingClientRect().top - popup.current.getBoundingClientRect().top
          - popup.current.clientHeight / 2 + active.getBoundingClientRect().height / 2
      }
    }
  }, [open, mobile])

  useLayoutEffect(() => {
    if (!open || !mobile) return
    const htmlOverflow = document.documentElement.style.overflow
    const bodyOverflow = document.body.style.overflow
    document.documentElement.style.overflow = 'hidden'
    document.body.style.overflow = 'hidden'
    return () => {
      document.documentElement.style.overflow = htmlOverflow
      document.body.style.overflow = bodyOverflow
    }
  }, [open, mobile])

  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  const link = (item: WikiNavItem) => (
    <a key={item.key} className={`WikiNav-Link nav-a${item.active ? ' nav-a-active' : ''}`}
      href={item.href} title={item.title} aria-current={item.active ? 'true' : undefined}
      onClick={() => { setOpen(false); onNavigate?.() }}>
      {item.title}
    </a>
  )

  const close = () => { setOpen(false); button.current?.focus() }
  const openWithKeyboard = (event: React.KeyboardEvent) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    const end = event.key === 'ArrowDown' ? 'first' : 'last'
    if (open) {
      const links = popup.current?.querySelectorAll<HTMLAnchorElement>('a')
      links?.[end === 'first' ? 0 : links.length - 1]?.focus()
    } else {
      pendingFocus.current = end
      setOpen(true)
    }
  }
  const navList = (className: string, id: string, entries: WikiNavItem[]) => (
    <ul ref={popup} id={id} className={className} hidden={!open}
      aria-label={chinese ? '全部导航' : 'All navigation'}
      style={mobile ? undefined : position}
      onKeyDown={event => {
        const links = Array.from(popup.current.querySelectorAll<HTMLAnchorElement>('a'))
        const current = links.indexOf(document.activeElement as HTMLAnchorElement)
        let next: number
        if (event.key === 'ArrowDown') next = (current + 1) % links.length
        else if (event.key === 'ArrowUp') next = (current - 1 + links.length) % links.length
        else if (event.key === 'Home') next = 0
        else if (event.key === 'End') next = links.length - 1
        else return
        event.preventDefault()
        links[next]?.focus()
      }}>
      {entries.map(item => <li key={item.key}>{link(item)}</li>)}
    </ul>
  )

  return (
    <div className="WikiNav" ref={root}
      onBlurCapture={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node)) setOpen(false)
      }}
      onKeyDown={event => {
        if (event.key === 'Escape' && open) {
          event.preventDefault()
          close()
        }
      }}>
      {mobile && <button ref={button} type="button"
        className={`WikiNav-DrawerToggle nav-a${activeOverflow ? ' nav-a-active' : ''}${open ? ' is-open' : ''}`}
        aria-expanded={open} aria-controls="wiki-nav-drawer"
        aria-label={chinese ? (open ? '收起导航' : '展开导航') : (open ? 'Close navigation' : 'Open navigation')}
        onClick={() => setOpen(value => !value)} onKeyDown={openWithKeyboard}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" focusable="false">
          <path d={open ? 'M6 6l12 12M6 18L18 6' : 'M4 6h16M4 12h16M4 18h16'} />
        </svg>
      </button>}
      <div className="WikiNav-Visible">{items.slice(0, mobile ? 1 : visibleCount).map(link)}</div>
      {mobile && open && <div className="WikiNav-DrawerBackdrop" aria-hidden="true"
        onPointerDown={event => event.preventDefault()} onClick={close} />}
      {mobile && navList('WikiNav-Drawer', 'wiki-nav-drawer', items)}
      {!mobile && overflow.length > 0 && <div className="WikiNav-More">
        <button ref={button} type="button"
          className={`WikiNav-Control nav-a${activeOverflow ? ' nav-a-active' : ''}`}
          aria-expanded={open} aria-controls="wiki-nav-overflow"
          aria-label={activeOverflow ? `${moreLabel}: ${activeOverflow.title}` : moreLabel}
          onClick={() => setOpen(value => !value)} onKeyDown={openWithKeyboard}>
          {moreLabel}<span aria-hidden="true">▾</span>
        </button>
        {navList('WikiNav-Overflow', 'wiki-nav-overflow', overflow)}
      </div>}
      <div className="WikiNav-Measurements" aria-hidden="true">
        <div ref={measurements} className="WikiNav-MeasureRow">
          {items.map(item => <span key={item.key} className="WikiNav-Link" data-nav-width>{item.title}</span>)}
          <span ref={moreMeasure} className="WikiNav-Control">{moreLabel}<span>▾</span></span>
        </div>
      </div>
    </div>
  )
}
