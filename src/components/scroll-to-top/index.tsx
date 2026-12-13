import './style.less'

import React, { useState } from 'react'

import { useEvent } from '../../hooks'
import { origin } from '../../config'
import { Icon } from '../../iconfont'
import { throttle } from '../../utils'

export interface ScrollToTop {}

const useNeedToTop = () => {
  const [state, setState] = useState(false)
  const d = document.documentElement
  useEvent("scroll", () => {
    throttle(() => setState(d.scrollTop > d.clientHeight), 300)
  })
  return state
}

export const ScrollToTop = ({  }: ScrollToTop) => {
  const needToTop = useNeedToTop()
  const Element = origin.isWiki ? 'button' : 'div'
  if (needToTop) {
    return (
      <Element
        type={origin.isWiki ? 'button' : undefined}
        aria-label={origin.isWiki ? (document.documentElement.lang.startsWith('zh') ? '回到顶部' : 'Back to top') : undefined}
        className="ScrollToTop"
        onClick={() => {
          document.documentElement.scrollTo({
            top: 0,
            behavior: "smooth"
          })
        }}
      >
        <Icon.Top />
      </Element>
    )
  }

  return <></>
}
