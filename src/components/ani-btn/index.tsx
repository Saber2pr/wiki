import './style.less'

import React, { useImperativeHandle, useRef, useState } from 'react'

import { origin } from '../../config'
import { Icon } from '../../iconfont'

export interface AniBtn {
  onClick?: (event: React.MouseEvent<HTMLElement, MouseEvent>) => void
}

export const AniBtn = React.forwardRef(({ onClick }: AniBtn, ref) => {
  const isOpen = useRef(false)
  const [expanded, setExpanded] = useState(false)
  const Element = origin.isWiki ? 'button' : 'div'
  const topRef = useRef<HTMLDivElement>()
  const btmRef = useRef<HTMLDivElement>()

  const css = {
    toBtm: "translate(0%, 13px)",
    toTop: "translate(0%, -13px)",
    default: "translate(0%, 0%)"
  }

  const open = () => {
    if (origin.isWiki) setExpanded(true)
    else {
      topRef.current.style.transform = css.toBtm
      btmRef.current.style.transform = css.toTop
    }
    return true
  }

  const close = () => {
    if (origin.isWiki) setExpanded(false)
    else {
      topRef.current.style.transform = css.default
      btmRef.current.style.transform = css.default
    }
    return false
  }

  useImperativeHandle(ref, () => ({
    close: () => {
      isOpen.current = close()
    }
  }))

  return (
    <Element
      type={origin.isWiki ? 'button' : undefined}
      aria-label={origin.isWiki ? (document.documentElement.lang.startsWith('zh') ? '切换文章目录' : 'Toggle article navigation') : undefined}
      aria-expanded={origin.isWiki ? expanded : undefined}
      className="AniBtn"
      onClick={event => {
        onClick && onClick(event)
        isOpen.current = isOpen.current ? close() : open()
      }}
    >
      <div className="AniBtn-Col">
        {origin.isWiki ? <svg className="AniBtn-Glyph" width="24" height="24" viewBox="0 0 24 24"
          fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
          aria-hidden="true" focusable="false">
          <path d={expanded ? 'M7 4l5 5 5-5' : 'M7 9l5-5 5 5'} />
          <path d={expanded ? 'M7 20l5-5 5 5' : 'M7 15l5 5 5-5'} />
        </svg> : <>
        <div className="AniBtn-Btn" ref={topRef}>
          <Icon.BtnTop />
        </div>
        <div className="AniBtn-Btn" ref={btmRef}>
          <Icon.BtnBtm />
        </div>
        </>}
      </div>
    </Element>
  )
})
