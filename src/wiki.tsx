import 'normalize.css'
import 'animate.css/source/flippers/flipInX.css'
import './style/animation.less'
import './style/shadow.less'
import './style/components.less'
import './app.less'
import './style/rss-reading.less'
import './style/wiki-article.less'
// The builder supplies this shared SSR/client theme before first paint.
// Do not download a second copy with the client bundle.
import 'nprogress/nprogress.css'

import React, { useEffect, useLayoutEffect, useMemo } from 'react'
import ReactDOM from 'react-dom'

import { ErrorBoundary } from './components/error-boundary'
import { SearchInput } from './components/searchInput'
import { Themer } from './components/themer'
import { getCurrentLang, I18nSelect } from './components/i18n-select'
import { origin } from './config'
import { useBlogMenu, useEvent, useFullWindow } from './hooks'
import { i18n } from './i18n'
import { Blog } from './pages/blog'
import { getHash, queryRootFirstChildMemo, whenInDEV } from './utils'
import { createWikiPostPath, filterTreeByNav, getWikiNavTitle, getCurrentWikiNav, getWikiHomeNode, parseWikiLeaf } from './utils/parseWikiLeaf'
import nProgress from 'nprogress'
import { startWikiNavigation } from './utils/wikiNavigation'
import { startWikiReadingProgress } from './utils/wikiReadingProgress'
import { readWikiMenu } from './utils/wikiMenuData'
import { captureWikiMenuHandoff } from './utils/wikiMenuHandoff'
import { BottomLinks } from './components/bottom-links'
import { WikiNav } from './components/wiki-nav'

nProgress.configure({
  showSpinner: false,
})

document.documentElement.dataset.wikiDesign = 'reading'

export interface App {
  blogTree: Blog['tree']
  pageKey?: number
}

export const App = ({ blogTree, pageKey = 0 }: App) => {
  const firstBlog = origin.isWiki
    ? getWikiHomeNode(blogTree)
    : queryRootFirstChildMemo(blogTree) as App['blogTree'] | undefined
  const navFilteredTree = useMemo(
    () => (origin.isWiki ? filterTreeByNav(blogTree) : blogTree),
    [blogTree, pageKey]
  )
  const expand = useBlogMenu(navFilteredTree, origin.isWiki)
  const navItems = useMemo(() => [{
    key: 'posts',
    title: (firstBlog ? parseWikiLeaf(firstBlog.title).name : '') || window.__title || 'Home',
    href: window.__basename + '/',
    active: getCurrentWikiNav() === 'posts',
  }, ...(window.__navlist || []).map(nav => ({
    key: nav,
    title: getWikiNavTitle(nav),
    href: createWikiPostPath(window.__navFirst?.[nav] || '', nav),
    active: getCurrentWikiNav() === nav,
  }))], [firstBlog, pageKey])

  const title = useMemo(() => document.title, [])

  const setTitle = () => {
    if (origin.isWiki) return
    const hash = getHash()

    if (hash === '/' && firstBlog?.path) {
      location.hash = '#' + firstBlog.path
    }

    hash.startsWith(blogTree.path) && expand(hash)
    const docTitle = hash.split('/').pop().split('?')[0] || title

    document.title = docTitle
  }
  useEvent('hashchange', setTitle)
  useEffect(() => {
    // Wiki Tree reads __expandDirs synchronously. A post-paint force-update
    // here recenters the sidebar after the static menu has already disappeared.
    if (!origin.isWiki) setTitle()
  }, [navFilteredTree])

  const [header_ref, main_ref, footer_ref, btn_ref, fullWinBtnAPI] =
    useFullWindow({
      enableClassName: 'FullWinBtn iconfont icon-fullwin-enable',
      disableClassName: 'FullWinBtn iconfont icon-fullwin-disable',
    })

  // Capture before child layout effects move the existing article nodes into React's shell.
  const prerenderViewport = useMemo(() => {
    const pre = document.getElementById('root-pre')
    return { pre, scrollTop: pre?.scrollTop || 0, oldFooter: pre?.querySelector('footer')?.getBoundingClientRect() }
  }, [])
  useLayoutEffect(() => {
    const { pre, scrollTop, oldFooter } = prerenderViewport
    if (pre) {
      const preserveFooter = scrollTop > 0 && oldFooter && oldFooter.top < innerHeight && oldFooter.bottom > 0
      pre.remove()
      if (scrollTop > 0) {
        const footer = footer_ref.current?.getBoundingClientRect()
        window.scrollTo(0, preserveFooter && footer ? window.scrollY + footer.top - oldFooter.top : scrollTop)
      }
    }
  }, [])

  return (
    <>
      <header ref={header_ref}>
        <nav className="nav">
          <ul className="nav-ul wiki-nav">
            <li className="wiki-nav-items">
              <WikiNav items={navItems} />
            </li>
            <li>
              <SearchInput key={pageKey} blog={blogTree} />
            </li>
            {/* <li className="nav-last">
              <a href="https://github.com/Saber2pr">GitHub</a>
            </li> */}
            <li>
              <I18nSelect />
            </li>
            <li className="nav-tool">
              <Themer />
            </li>
          </ul>
        </nav>
      </header>
      <div ref={main_ref} className="main main-wiki">
        {window.__backgroundImage && (
          <picture
            className="main-bg"
            style={{
              background: `url(${window.__backgroundImage})`,
            }}
          />
        )}
        <Blog
          pageKey={pageKey}
          ref={btn_ref}
          fullWinBtnAPI={fullWinBtnAPI}
          tree={navFilteredTree}
          firstBlog={firstBlog}
          showOp={{
            latest: false,
          }}
        />
      </div>
      <footer ref={footer_ref} className="footer footer-wiki">
        <BottomLinks />
      </footer>
    </>
  )
}

declare global {
  interface Window {
    __wikiContentSource?: HTMLElement
    __wikiClientNavigation?: boolean
    __navigateWiki?: (href: string, replace?: boolean) => void
    __wiki
    __wikiTree?: App['blogTree']
    __wikiHome?: { title: string; path: string }
    __wikiIndexUri?: string
    __blog
    __blogEncoding?: 'text' | 'uri'
    __updateTime
    __title
    __basename
    __adsSlotHtml
    __backgroundImage
    __i18nConfig
    __expandAllMenu
    __wikiMenuHandoff?: { native: boolean; open: boolean; scrollTop: number }
    __loadWikiAds?: () => Promise<void>
    __bottomLinks?: Record<string, { name: string; href: string }[]>
    __copyrightYear?: number
    __buttomlinksUri
    __navlist?: string[]
    __navFirst?: Record<string, string>
    __navTitles?: Record<string, string>
    __nav?: string
    __homeId?: string
    __headingIds?: { tagName: string; id: string | null }[]
    __is404?: boolean
    __isArticle?: boolean
    __publishedTime?: string
    __modifiedTime?: string
    __copyrightName?: string
    __giscusConfig?: {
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
  }
}

const createWiki = (repo: string) => {
  origin.repo = repo
  origin.isWiki = true
  window.__wikiMenuHandoff = captureWikiMenuHandoff()
  const refreshReadingProgress = startWikiReadingProgress()
  if (window.__isArticle === true && new URLSearchParams(location.search).get('from') === 'rss') {
    document.documentElement.classList.add('wiki-rss-reading')
  }
  const current = getCurrentLang()
  i18n.setLocal(current.lang || 'en')

  const host = location.host || ''
  const result = host.match(/^([\s\S]*?)\.github\.io$/)
  if (result && result[1]) {
    origin.userId = result[1]
  }

  const nativeTree = window.__wikiIndexUri && readWikiMenu(document, window.__wikiHome)
  ;(nativeTree ? Promise.resolve(nativeTree) : Promise.all([import('./request/fetches'), import('./utils/parseTree')]).then(async ([{ request }, { parseTree }]) => parseTree(await request('wiki'), 'blog', true)))
    .then(tree => {
      let pageKey = 0
      const render = (done?: () => void) => ReactDOM.render(
        <ErrorBoundary>
          <App blogTree={window.__wikiTree || tree} pageKey={pageKey++} />
        </ErrorBoundary>,
        document.getElementById('root'),
        () => { refreshReadingProgress(); done?.() }
      )
      render(() => startWikiNavigation(render))
    })
    .catch(err => {
      console.log('request wiki fail', err)
    })
}

if (whenInDEV()) {
  createWiki('./')
} else {
  createWiki(location.pathname.replace(/\//g, ''))
}
