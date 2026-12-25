import './style.less'

import React, { useEffect, useLayoutEffect, useRef } from 'react'

import { Tree } from '@saber2pr/rc-tree'
import { Link, NavLink, Route, Switch } from '@saber2pr/react-router'

import { AniBtn } from '../../components/ani-btn'
import { ErrorBack } from '../../components/error-back'
import { BlogGiscus } from '../../components/giscus'
import { LazyCom } from '../../components/lazy-com'
import { Loading } from '../../components/loading'
import { NextBefore } from '../../components/next-before'
import { ScrollToTop } from '../../components/scroll-to-top'
import { TwoSide } from '../../components/two-side'
import { Content404, getContent404List } from '../../components/Content404'
import { origin } from '../../config'
import {
  fullWinBtnAPI,
  useAniLayout,
  useAsideHidable,
  useIsMobile,
} from '../../hooks'
import { useTwoSlash } from '../../hooks/useTwoSlash'
import { i18n } from '../../i18n'
import { Icon } from '../../iconfont'
import { API } from '../../request/api'
const requestContent: typeof import('../../request/fetches').requestContent = __WIKI_BUILD__
  ? (...args) => import('../../request/fetches').then(module => module.requestContent(...args))
  : require('../../request/fetches').requestContent
import { store } from '../../store'
import {
  collect,
  findNodeByPath,
  queryRootFirstChildMemo,
  TextTree,
  timeDeltaFromNow,
} from '../../utils'
import { createWikiPostPath, parseWikiLeaf, normalizeWikiPath } from '../../utils/parseWikiLeaf'
import { getQuery } from '../../utils/getQuery'
import { NotFound } from '../not-found'
import { Markdown } from '../../components/markdown'
import { Adsense } from '../../components/adsense'
import { parseTitle } from '../../utils/parseTitle'

const getDataLink = (to: string) => {
  return origin.isWiki
    ? normalizeWikiPath(to).replace(/^\//, '')
    : decodeURIComponent(to.replace(/^\//, '').replace(/\/$/, ''))
}

const DirectoryList: React.FC = ({ children }) => origin.isWiki
  ? <ul className="Blog-Tree-Root">{children}</ul>
  : <>{children}</>

const BLink = (props: Link) => {
  if (origin.isWiki) {
    const active = getDataLink(props.to) === getDataLink(window.location.pathname)
    return <a href={props.to} className={`Blog-A${active ? ' Blog-A-Active' : ''}`}
      aria-current={active ? 'page' : undefined} data-link={getDataLink(props.to)}
      onClick={props.onClick as React.MouseEventHandler<HTMLAnchorElement>}>{props.children}</a>
  }
  return (
    <NavLink
      isActive={(to, path) => {
        if (origin.isWiki) {
          if (to && path) {
            const pathname = getDataLink(path)
            const curPath = getDataLink(to)
            return pathname === curPath
          }
        } else {
          return to === path
        }
      }}
      activeClassName="Blog-A-Active"
      className="Blog-A"
      {...props}
      data-link={getDataLink(props.to)}
      useBrowserLink={origin.isWiki}
    />
  )
}

export interface Blog {
  pageKey?: number
  tree: TextTree
  firstBlog?: TextTree
  fullWinBtnAPI: fullWinBtnAPI
  showOp?: {
    latest?: boolean
    musicBox?: boolean
  }
}

const createOriginHref = (href: string) =>
  API.createBlobHref(origin.userId, origin.repo, href + '.md')

export const getParentPath = (path: string) => {
  if (path) {
    const names = path.split('/')
    names.pop()
    return names.join('/')
  }
}

export const Blog = React.forwardRef<HTMLElement, Blog>(
  (
    {
      tree,
      pageKey,
      firstBlog: firstBlogProp,
      fullWinBtnAPI: { select, selectProps, re: isFullWin },
      showOp = { latest: true, musicBox: true },
    }: Blog,
    fullwinBtn_ref
  ) => {
    const firstBlog = firstBlogProp ?? queryRootFirstChildMemo(tree)
    const links = collect(tree)
    const content404List = getContent404List()
    const WikiBody = window.__isArticle ? 'article' : 'section'
    const chineseDates = document.documentElement.lang.startsWith('zh')

    const isOpen = useRef(origin.isWiki && !!window.__wikiMenuHandoff?.open)
    const aniBtnRef = useRef<{ close: Function }>()
    const [ref, open, close] = useAniLayout()
    const isMobile = useIsMobile(origin.isWiki ? () => {
      isOpen.current = close(false)
      aniBtnRef.current?.close()
    } : close, open)

    useLayoutEffect(() => {
      if (!origin.isWiki || pageKey === undefined) return
      if (isMobile()) {
        if (pageKey === 0 && window.__wikiMenuHandoff?.open) {
          ref.current.style.display = 'block'
          ref.current.style.animation = 'none'
          ref.current.style.opacity = '1'
          ref.current.scrollTop = window.__wikiMenuHandoff.scrollTop
        } else {
          isOpen.current = close(false)
          aniBtnRef.current?.close()
        }
      }
    }, [pageKey])

    const getLastModified = (href: string): string =>
      findNodeByPath(href, tree)?.['LastModified'] || ''

    useLayoutEffect(() => {
      if (origin.isWiki) return
      window.scroll(0, 0)
      ref.current.scrollTop = store.getState().blogScrollTop
      return () => {
        store.getState().blogScrollTop = ref.current.scrollTop
      }
    }, [])

    const jumpMenu = () => {
      if (origin.isWiki) {
        if (document.getElementById('root-pre') && window.__wikiMenuHandoff) {
          ref.current.scrollTop = window.__wikiMenuHandoff.scrollTop
          return
        }
        const anchor = document.querySelector(
          `[data-link="${getDataLink(window.location.pathname)}"]`
        )
        const aside = ref.current
        if (anchor && aside?.clientHeight) {
          const target = anchor.getBoundingClientRect()
          aside.scrollTop += target.top - aside.getBoundingClientRect().top - aside.clientHeight / 2 + target.height / 2
        }
      }
    }

    const Routes = links.reduce((acc, node, i) => {
      if (!node?.path) {
        return acc
      }
      const { title, path: href, children } = node
      if (!children) {
        acc.push(
          <Route
            key={href}
            path={href}
            component={() => (
              <>
                <h1 className="Blog-Main-Title">{title}</h1>
                <div className="Blog-Main-Content">
                  <LazyCom
                    fallback={<Loading type="line" />}
                    await={requestContent(href + '.md')}
                    errorBack={<ErrorBack />}
                  >
                    {content => {
                      useTwoSlash()
                      return <Markdown>{content}</Markdown>
                    }}
                  </LazyCom>
                  {isPlain || origin.isWiki || (
                    <div className="Blog-Main-Content-Edit">
                      <a
                        className="Blog-Main-Content-Edit-A"
                        href={createOriginHref(href)}
                      >
                        {i18n.format('editPage')}
                      </a>
                      {firstBlog?.path === href || (
                        <a
                          className="Blog-Main-Content-Edit-A"
                          target="_blank"
                          href={API.createNewHref(
                            origin.userId,
                            origin.repo,
                            getParentPath(href)
                          )}
                        >
                          {i18n.format('newPage')}
                        </a>
                      )}
                    </div>
                  )}
                  {showOp.latest && (
                    <p className="Blog-Main-Content-Date">
                      最近更新 {timeDeltaFromNow(getLastModified(href))}
                    </p>
                  )}
                  <NextBefore before={links[i - 1]} next={links[i + 1]} />
                </div>
              </>
            )}
          />
        )
      }
      return acc
    }, [] as JSX.Element[])

    const [main_ref, btn_ref, switchIsHide, isShow] = useAsideHidable(ref)
    const beforeFullWinAside = useRef(true)

    const isRssReading = origin.isWiki && window.__isArticle === true
      && new URLSearchParams(getQuery()).get('from') === 'rss'
    const selectFullWin = () => {
      if (origin.isWiki && !isFullWin.current) beforeFullWinAside.current = isShow
      select()
      if (origin.isWiki) {
        document.documentElement.classList.toggle('wiki-fullwin', isFullWin.current)
        document.documentElement.classList.toggle('wiki-rss-reading', isRssReading && isFullWin.current)
      }
      if (isFullWin.current) {
        switchIsHide(true)
      } else {
        switchIsHide(origin.isWiki ? !beforeFullWinAside.current : false)
      }
      if (origin.isWiki && isMobile()) {
        isOpen.current = close(false)
        aniBtnRef.current?.close()
      }
    }

    const search = getQuery()
    const isPlainBlog = search.includes('plain-blog')
    const isPlainMenuBlog = search.includes('plain-menu-blog')
    const isPlain = isPlainBlog || isPlainMenuBlog
    useEffect(() => {
      if (isRssReading || isPlainBlog) {
        if (!isFullWin.current) selectFullWin()
        if (origin.isWiki) {
          document.documentElement.classList.add('wiki-fullwin')
          document.documentElement.classList.toggle('wiki-rss-reading', isRssReading)
          switchIsHide(true)
        }
      } else if (isPlainMenuBlog) {
        if (!isFullWin.current) select()
        if (origin.isWiki) {
          document.documentElement.classList.remove('wiki-fullwin', 'wiki-rss-reading')
          switchIsHide(false)
        }
      }
    }, [isRssReading, search, pageKey])

    return (
      <div className={`Blog${origin.isWiki ? ` Blog-Wiki${isShow ? '' : ' Blog-Wiki-AsideCollapsed'}` : ''}`}>
        <TwoSide>
          <main className="Blog-Main" ref={main_ref}>
            {origin.isWiki ? (
              <>
                {content404List.length === 1 && content404List[0].exact !== false ? (
                  <div className="Blog-Main-Content">
                    <Content404 list={content404List} />
                  </div>
                ) : (
                  <WikiBody key={pageKey} className="Blog-Wiki-Body" aria-labelledby="wiki-page-title">
                    <h1 id="wiki-page-title" className="Blog-Main-Title">{window.__title}</h1>
                    <div className="Blog-Main-Content">
                      <Markdown>{window.__blogEncoding === 'text' ? window.__blog : decodeURIComponent(window.__blog)}</Markdown>
                      {(window.__is404 || content404List.length > 0) && <Content404 key={window.location.pathname} list={content404List} />}
                    </div>
                    {(window.__publishedTime || window.__modifiedTime) ? (
                      <p className="Blog-Wiki-Date">
                        {window.__publishedTime && <>
                          {chineseDates ? '发布于 ' : 'Published '}
                          <time dateTime={window.__publishedTime}>{window.__publishedTime.slice(0, 10)}</time>
                        </>}
                        {window.__modifiedTime && window.__modifiedTime !== window.__publishedTime && <>
                          {window.__publishedTime ? ' · ' : ''}{chineseDates ? '更新于 ' : 'Updated '}
                          <time dateTime={window.__modifiedTime}>{window.__modifiedTime.slice(0, 10)}</time>
                        </>}
                      </p>
                    ) : window.__updateTime && (
                      <p className="Blog-Wiki-Date">
                        {i18n.format('lastUpdate')}{' '}
                        {timeDeltaFromNow(window.__updateTime * 1000)}
                      </p>
                    )}
                    {window.__isArticle && window.__giscusConfig && (
                      <BlogGiscus key={window.location.pathname} />
                    )}
                  </WikiBody>
                )}
                {window.__adsSlotHtml && (
                  <div
                    className="Blog-Wiki-Body Blog-Wiki-Ads"
                    style={{ marginBottom: '2rem' }}
                  >
                    <Adsense key={origin.isWiki ? pageKey : undefined} />
                  </div>
                )}
              </>
            ) : (
              <Switch>
                {[
                  ...Routes,
                  <Route
                    key="not-found"
                    path="*"
                    component={() => <NotFound />}
                  />,
                ]}
              </Switch>
            )}
          </main>
          <aside className="Blog-Aside" ref={ref}>
            {!origin.isWiki && <div
              ref={btn_ref}
              className="Blog-Aside-Btn"
              onClick={() => switchIsHide()}
            >
              {Icon.TreeBtn(isShow, '-90deg', '90deg', 'rotate')}
            </div>}
            <section className="Blog-Aside-Content">
              {tree.children?.length ? (
              <DirectoryList>
              <Tree
                key={origin.isWiki ? pageKey : undefined}
                expandAll={window.__expandAllMenu === 'on' && !(origin.isWiki && window.__wikiMenuHandoff?.native)}
                from={tree}
                selectBtn={Icon.TreeBtn}
                map={(node: TextTree) => {
                  if (!node?.path) {
                    return <></>
                  }
                  const { path: href, title, children } = node
                  if (firstBlog && href === firstBlog.path) return <></>
                  if (origin.isWiki) {
                    if (children) return <span>{parseTitle(title)}</span>
                    const { name, href: md5Path, nav } = parseWikiLeaf(title)
                    return (
                      <BLink
                        to={createWikiPostPath(md5Path, nav)}
                        onClick={() => {
                          if (!isMobile()) return
                          isOpen.current = close(false)
                          aniBtnRef.current.close()
                        }}
                      >
                        {parseTitle(name)}
                      </BLink>
                    )
                  }
                  if (children) return <span>{title}</span>
                  return (
                    <BLink
                      to={href}
                      onClick={() => {
                        if (!isMobile()) return
                        isOpen.current = close(false)
                        aniBtnRef.current.close()
                      }}
                    >
                      {title}
                    </BLink>
                  )
                }}
              />
              </DirectoryList>
              ) : null}
            </section>
          </aside>
        </TwoSide>
        <AniBtn
          ref={aniBtnRef}
          initialOpen={origin.isWiki && !!window.__wikiMenuHandoff?.open}
          onClick={() => {
            isOpen.current = isOpen.current ? close() : open()
          }}
        />
        {isShow || <ScrollToTop />}
        {origin.isWiki ? <button {...selectProps()} type="button"
          ref={fullwinBtn_ref as React.Ref<HTMLButtonElement>} onClick={selectFullWin}
          aria-label={chineseDates ? '切换全屏阅读' : 'Toggle fullscreen reading'} aria-pressed={isFullWin.current}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path className="FullWinBtn-Enter" d="M8 3H3v5M16 3h5v5M21 16v5h-5M8 21H3v-5" />
            <path className="FullWinBtn-Exit" d="M3 8h5V3M21 8h-5V3M16 21v-5h5M8 21v-5H3" />
          </svg>
        </button> : <i {...selectProps()} ref={fullwinBtn_ref} onClick={selectFullWin} />}
        <div
          ref={el => {
            if (el) {
              jumpMenu()
            }
          }}
        ></div>
      </div>
    )
  }
)
