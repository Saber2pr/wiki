import { origin } from '../config'
import { Dispatcher } from '../utils/event'
import { getStyleConfiger } from './getStyleConfiger'
import { themeStyle, ThemeStyleType } from './styles'

let currentType: ThemeStyleType = 'light'

export const getCurrentThemeType = () => currentType

export const selectTheme = (type: ThemeStyleType) => {
  if (origin.isWiki) document.documentElement.dataset.wikiTheme = type
  else {
    const styleConfiger = getStyleConfiger()
    styleConfiger.href = themeStyle[type]
  }
  currentType = type
  themeEvent.dispatch('change', type)
}

export const testStyle = (type: any): type is ThemeStyleType =>
  (['light', 'dark'] as ThemeStyleType[]).includes(type)

export const themeEvent = new Dispatcher()
