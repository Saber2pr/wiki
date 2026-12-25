import './style.less'

import React from 'react'

import { origin } from '../../config'
import { checkIsMob, getArray } from '../../utils'
import { useAsync } from '../../hooks'

export interface BottomLinksProps {}

type Link = {
  name: string
  href: string
}

type LinkData = {
  [category: string]: Link[]
}

const getLinkData = async () => {
  if (window.__buttomlinksUri) {
    try {
      const { axios } = __WIKI_BUILD__ ? await import('../../request/axios') : require('../../request/axios')
      const res = await axios.get<LinkData>(window.__buttomlinksUri)
      return res.data
    } catch (error) {
      return {}
    }
  }
  return {}
}

export const BottomLinks: React.FC<BottomLinksProps> = ({}) => {
  const snapshot = origin.isWiki ? window.__bottomLinks as LinkData | undefined : undefined
  const data = useAsync(() => snapshot !== undefined ? Promise.resolve(snapshot) : getLinkData(), snapshot || {} as LinkData)

  const categoryList = Object.keys(data || {})

  return (
    <div className={`sitebottom-links${origin.isWiki ? ' wiki-bottom-links' : ''}`}>
      <div className="sitebottom-links_content">
        <div
          className={`sitebottom-links-head${origin.isWiki && !categoryList.length ? ' sitebottom-links-head-empty' : ''}`}
          style={origin.isWiki ? undefined : {
            width: checkIsMob()
              ? '100%'
              : categoryList.length > 0
              ? 'calc(100% / 3)'
              : '100%',
          }}
        >
          <span>
            Copyright © {(origin.isWiki && window.__copyrightYear) || new Date().getFullYear()} {window.__copyrightName || origin.userId}
          </span>
        </div>
        <div className="sitebottom-block">
          <div className="container">
            {categoryList.map(category => {
              return (
                <div className="column" key={category}>
                  <div className="sitebottom-block-title">{category}</div>
                  <ul className="sitebottom-block-list">
                    {getArray(data[category]).map(item => (
                      <li
                        className="sitebottom-block-list-item"
                        key={item.name}
                      >
                        <a
                          referrerPolicy="no-referrer"
                          rel="noopener noreferrer"
                          href={item.href}
                          target="_blank"
                          className="sitebottom-block-list-item-link"
                        >
                          {item.name}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
