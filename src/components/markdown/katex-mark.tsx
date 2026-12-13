import React, { useEffect } from 'react'
import ReactMarkdown from 'react-markdown'
import rehypeKatex from 'rehype-katex'
import html from 'rehype-raw'
import gfm from 'remark-gfm'
import math from 'remark-math'
import comment from 'remark-remove-comments'

import { CodeBlock } from '../codeblock'
import { origin } from '../../config'
import { wikiHeadingIds } from '../../utils/wikiHeadingIds'
import { useWikiFragment } from '../../hooks/useWikiFragment'

export interface KatexMarkdownProps {}

export const KatexMarkdown: React.FC<KatexMarkdownProps> = ({ children }) => {
  useWikiFragment(children)
  useEffect(() => {
    if (document.querySelector('#katex-css')) {
      return
    }
    // 动态加载 CSS 文件
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.id = 'katex-css'
    link.href = '/__$basename$__/release/katex.min.css' // 组件的 CSS 文件路径
    document.head.appendChild(link)
  }, [])

  return (
    <ReactMarkdown
      remarkPlugins={[gfm, comment, math]}
      rehypePlugins={origin.isWiki ? [html, rehypeKatex, wikiHeadingIds] : [html, rehypeKatex]}
      components={{
        code: __WIKI_BUILD__ ? props => /(?:^|\s)language-mermaid(?:\s|$)/i.test(props.className || '')
          ? React.createElement(require('./wiki-mermaid-block').WikiMermaidBlock, null, props.children)
          : <CodeBlock {...props} /> : CodeBlock,
        table: props => {
          const { node, ...rest } = props
          return (
            <div className="blog_table_wrap">
              <table {...rest} />
            </div>
          )
        },
        img: props => {
          const { node, ...rest } = props
          return <img loading="lazy" {...rest} />
        },
      }}
    >
      {String(children).trim()}
    </ReactMarkdown>
  )
}

export default KatexMarkdown
