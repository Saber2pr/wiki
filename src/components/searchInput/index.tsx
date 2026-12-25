import './style.less'

import React, { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'

import { origin } from '../../config'
import { useIsMob } from '../../hooks'
import { i18n } from '../../i18n'
import { Blog } from '../../pages'
import { store } from '../../store'
import { checkIsMob, collect, debounce } from '../../utils'
import { createWikiPostPath, parseWikiLeaf } from '../../utils/parseWikiLeaf'
import { handleKeyInput } from '../../utils/handleKeyInput'
import { loadWikiIndex } from '../../utils/wikiMenuData'
// Only the standalone search uses server-side HTML string rendering.
const HighLightHTML = __WIKI_BUILD__ ? null : require('../highLight-html').HighLightHTML

type Item = {
  path: string
  title: string
  isBlank?: boolean
  searchMeta?: string
  href?: string
}

type Search = (value: string) => void

const useSearch = (blog: Blog['tree']): [Item[], Search, string, boolean, boolean] => {
  const [index, setIndex] = useState<Blog['tree']>()
  const [indexError, setIndexError] = useState(false)
  const list = collect(index || blog).filter(l => l.title && !l['children'])
  const [result, set] = useState<Item[]>([])
  const [query, setSearch] = useState('')

  useEffect(() => {
    if (!query || !origin.isWiki || !window.__wikiIndexUri || index) return
    let active = true
    setIndexError(false)
    loadWikiIndex().then(tree => { if (active) setIndex(tree) })
      .catch(() => { if (active) setIndexError(true) })
    return () => { active = false }
  }, [query, index])

  useEffect(() => {
    if (query) {
      const acc: Item[] = []
      for (const item of list) {
        if (item.title) {
          const { name, href, nav } = parseWikiLeaf(item.title)
          if (name.toLowerCase().includes(query.toLowerCase())) {
            acc.push({
              path: createWikiPostPath(href, nav),
              searchMeta: query,
              title: name,
            })
          }
        }
      }
      set(acc)
    } else {
      set([])
    }
  }, [query, index, blog])

  return [result, setSearch, query, !!(query && window.__wikiIndexUri && !index), indexError]
}

const Input = React.forwardRef<
  { blur: Function },
  {
    search: Search
    onblur?: Function
    onfocus?: Function
  }
>(({ search, onblur, onfocus }, ref) => {
  const isMob = useIsMob()
  const styles = {
    open: { width: isMob ? '7rem' : '10rem' },
    close: { width: '0' },
  }
  const [style, update] = useState<React.CSSProperties>(styles.close)

  const inputRef = useRef<HTMLInputElement>()
  const pendingBlur = useRef<ReturnType<typeof setTimeout>>()
  const pendingSearch = useRef<ReturnType<typeof setTimeout>>()
  useEffect(() => () => {
    clearTimeout(pendingBlur.current)
    clearTimeout(pendingSearch.current)
  }, [])
  useImperativeHandle(
    ref,
    () => ({
      blur: () => inputRef.current.blur(),
    }),
    []
  )

  return (
    <>
      <span
        className="SearchInput-Icon"
        onClick={() => inputRef.current.focus()}
        title={i18n.format('searchNote')}
      >
        <svg className="SearchInput-Glyph" width="18" height="18" viewBox="0 0 24 24"
          fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round"
          aria-hidden="true" focusable="false">
          <circle cx="10.75" cy="10.75" r="6.75" />
          <path d="m16 16 4.25 4.25" />
        </svg>
        <span className="SearchInput-Icon-Name">{i18n.format('search')}</span>
      </span>
      <input
        className="SearchInput-Input"
        type="search"
        ref={inputRef}
        list="blog"
        onInput={e => {
          const input: string = e.target['value']
          if (input.startsWith('encode=') || input.startsWith('decode=')) {
            store.dispatch('context', input)
            inputRef.current.value = ''
          } else {
            if (origin.isWiki) {
              clearTimeout(pendingSearch.current)
              pendingSearch.current = setTimeout(() => search(input), 300)
            } else debounce(() => search(input))
          }
        }}
        style={style}
        onFocus={() => {
          clearTimeout(pendingBlur.current)
          onfocus && onfocus()
          update(styles.open)
        }}
        onBlur={() => {
          onblur && onblur()
          clearTimeout(pendingBlur.current)
          pendingBlur.current = setTimeout(() => update(styles.close), 500)
        }}
        placeholder={i18n.format('inputKw')}
      />
    </>
  )
})

const renderResult = (result: Item[], enable: boolean, onSubmit: Function) => {
  const blanks: JSX.Element[] = []
  const items: JSX.Element[] = []
  for (const { title, path, isBlank, searchMeta } of result) {
    const matchIndex = searchMeta ? title.toLowerCase().indexOf(searchMeta.toLowerCase()) : -1
    if (isBlank) {
      blanks.push(
        <li key={path}>
          <a href={path} target="_blank" title={path}>
            {title}
          </a>
        </li>
      )
    } else {
      items.push(
        <li key={path}>
          {!origin.isWiki && <div className="SearchInput-List-Name">{title}</div>}
          <a href={path} title={path} className="SearchInput-List-AText"
            onClick={origin.isWiki ? () => onSubmit() : undefined}>
            {origin.isWiki ? <span>
              {matchIndex < 0 ? title : <>
                {title.slice(0, matchIndex)}
                <mark className="SearchInput-List-Key">{title.slice(matchIndex, matchIndex + searchMeta.length)}</mark>
                {title.slice(matchIndex + searchMeta.length)}
              </>}
            </span> : <HighLightHTML
              source={title}
              target={searchMeta}
              transform={str =>
                `<span class="SearchInput-List-Key">${str}</span>`
              }
            />}
            {origin.isWiki ? (
              <span className="SearchInput-List-Arrow" aria-hidden="true">→</span>
            ) : <>...
              <span className="SearchInput-List-Btn">{i18n.format('viewContent')}</span>
            </>}
          </a>
        </li>
      )
    }
  }

  if (!enable) return <></>
  if (result.length === 0) {
    return (
      <div
        style={{
          paddingLeft: '1rem',
          paddingRight: '1rem',
        }}
      >
        No Results.
      </div>
    )
  }
  return (
    <>
      {blanks[0] && (
        <li>
          <span className="SearchInput-List-Head" />
          <div className="SearchInput-List-Name">
            {i18n.format('searchOnNet')}
          </div>
        </li>
      )}
      {blanks}
      {items}
      <li className="SearchInput-List-More">
        <a
          target="_blank"
          href="https://github.com/marketplace/actions/wiki-builder"
        >
          By WikiBuilder
        </a>
      </li>
    </>
  )
}

export interface SearchInput {
  blog: Blog['tree']
}

export const SearchInput = ({ blog }: SearchInput) => {
  const [result, search, query, loadingIndex, indexError] = useSearch(blog)
  const [enable, set] = useState(false)
  const ref = useRef<HTMLInputElement>()
  const pendingBlur = useRef<ReturnType<typeof setTimeout>>()
  useEffect(() => () => clearTimeout(pendingBlur.current), [])
  const onSubmit = () => {
    set(false)
    ref.current.blur()
    if (!result[0]) return
    handleKeyInput(query)
  }

  const [isMob, setIsMob] = useState(false)
  useEffect(() => {
    setIsMob(checkIsMob())
  }, [])

  const popupOpen = origin.isWiki && enable && !!query
  useLayoutEffect(() => {
    if (!popupOpen) return
    const html = document.documentElement
    const body = document.body
    const htmlOverflow = html.style.overflow
    const bodyOverflow = body.style.overflow
    const gutter = html.style.scrollbarGutter
    // Preserve the reading column when the page scrollbar disappears.
    html.style.scrollbarGutter = 'stable'
    html.style.overflow = 'hidden'
    body.style.overflow = 'hidden'
    return () => {
      html.style.overflow = htmlOverflow
      body.style.overflow = bodyOverflow
      html.style.scrollbarGutter = gutter
    }
  }, [popupOpen])

  return (
    <span className="SearchInput">
      <form
        onSubmit={event => {
          event.preventDefault()
          onSubmit()
        }}
      >
        <Input
          ref={ref}
          search={search}
          onblur={() => { clearTimeout(pendingBlur.current); pendingBlur.current = setTimeout(() => set(false), 500) }}
          onfocus={() => {
            clearTimeout(pendingBlur.current)
            set(true)
            if (origin.isWiki && window.__wikiIndexUri) void loadWikiIndex().catch(() => {})
          }}
        />
      </form>
      {popupOpen && <div className="SearchInput-Backdrop" aria-hidden="true"
        onClick={() => { set(false); ref.current.blur() }} />}
      <ul className="SearchInput-List">
        {popupOpen && loadingIndex && <li role="status" style={{ padding: '8px 12px' }}>
          {indexError ? (document.documentElement.lang.startsWith('zh') ? '全站搜索暂不可用，当前目录仍可搜索；修改关键词可重试。' : 'Full search unavailable. Current menu results remain available; change your query to retry.') : (document.documentElement.lang.startsWith('zh') ? '正在加载全站搜索…' : 'Loading full search…')}
        </li>}
        {renderResult(
          result.slice(0, isMob ? 5 : 6),
          enable && !!query && (!loadingIndex || result.length > 0 || indexError),
          onSubmit
        )}
      </ul>
    </span>
  )
}
