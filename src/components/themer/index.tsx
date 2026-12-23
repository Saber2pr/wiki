import './style.less'

import React, { useCallback, useEffect, useState } from 'react'

import { Icon } from '../../iconfont'
import { localStore } from '../../store'
import { getCurrentThemeType, selectTheme, testStyle } from '../../theme'
import { ThemeStyleType } from '../../theme/styles'
import { getQuery } from '../../utils/getQuery'
import { origin } from '../../config'
import { revealTheme } from '../../theme/reveal'

export interface Themer {}

const useThemeSelector = (): [JSX.Element, () => void] => {
  const [view, display] = useState<JSX.Element>(<Icon.DarkTheme />)
  let localThemeCache = localStore.getItem('theme') as ThemeStyleType

  const query = getQuery()
  const res = query.match(/theme=(light|dark)/)
  if (res && res[1]) {
    const theme = res[1]
    localThemeCache = theme as any
  }

  useEffect(() => {
    if (testStyle(localThemeCache)) {
      selectTheme(localThemeCache)
      if (localThemeCache === 'dark') display(<Icon.DarkTheme />)
      if (localThemeCache === 'light') display(<Icon.LightTheme />)
    } else {
      display(<Icon.LightTheme />)
    }
  }, [localThemeCache])

  const changeTheme = useCallback(() => {
    const type = getCurrentThemeType()
    if (type === 'dark') {
      localStore.setItem('theme', 'light')
      selectTheme('light')
      display(<Icon.LightTheme />)
    }
    if (type === 'light') {
      localStore.setItem('theme', 'dark')
      selectTheme('dark')
      display(<Icon.DarkTheme />)
    }
  }, [])

  return [view, changeTheme]
}

export const Themer = ({}: Themer) => {
  const [view, changeTheme] = useThemeSelector()
  if (origin.isWiki) return (
    <span className="Themer" role="button" tabIndex={0}
      aria-label={document.documentElement.lang.startsWith('zh') ? '切换深浅色' : 'Toggle color theme'}
      onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.currentTarget.click() } }}
      onClick={event => {
        const rect = event.currentTarget.getBoundingClientRect()
        revealTheme(changeTheme, {
          x: event.detail ? event.clientX : rect.left + rect.width / 2,
          y: event.detail ? event.clientY : rect.top + rect.height / 2,
        })
      }}>{view}</span>
  )
  return (
    <span className="Themer" onClick={changeTheme}>
      {view}
    </span>
  )
}
