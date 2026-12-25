import React, { useEffect, useState } from 'react'
import { loadWikiIndex } from '../../utils/wikiMenuData'
import { getWiki404Candidates } from '../../utils/wikiNotFound'
import { Loading } from '../loading'

export interface Content404Item {
  title: string
  path: string
  exact?: boolean
}

export interface Content404Props {
  list: Content404Item[]
}

export const is404 = () => window.__is404 ?? window.__title === '404'

export const getContent404List = (): Content404Item[] => {
  if (!is404()) return []

  return getWiki404Candidates(window.__wiki || '', window.location.pathname)
}

export const Content404: React.FC<Content404Props> = ({ list: initialList }) => {
  const [loaded, setLoaded] = useState<Content404Item[]>()
  const list = loaded || initialList
  useEffect(() => {
    if (!is404() || !window.__wikiIndexUri) return
    let active = true
    loadWikiIndex().then(() => { if (active) setLoaded(getContent404List()) }).catch(() => {})
    return () => { active = false }
  }, [window.location.pathname])
  useEffect(() => {
    if (list.length === 1 && list[0]?.exact !== false) {
      const href = list[0].path + window.location.search + window.location.hash
      if (window.__navigateWiki) window.__navigateWiki(href, true)
      else window.location.replace(href)
    }
  }, [list])

  if (list.length === 1 && list[0]?.exact !== false) return <Loading type="line" />

  if (list.length === 0) return null

  return (
    <div className="Content404">
      <h3>The following are links similar to the content being accessed.</h3>
      <ul>
        {list.map(item => (
          <li key={item.path}>
            <a href={item.path + window.location.search + window.location.hash}>{item.title}</a>
          </li>
        ))}
      </ul>
    </div>
  )
}
