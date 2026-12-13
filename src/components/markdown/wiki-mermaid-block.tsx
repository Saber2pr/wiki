import React, { useLayoutEffect, useRef } from 'react'
import { enhanceArticleCode } from './wiki-code'

// React Markdown owns the outer pre on formula/legacy pages.
export const WikiMermaidBlock: React.FC = ({ children }) => {
  const code = useRef<HTMLElement>(null)
  useLayoutEffect(() => enhanceArticleCode(code.current.parentElement), [children])
  return <code ref={code} className="language-mermaid">{children}</code>
}
