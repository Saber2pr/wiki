import refractor from 'refractor/core'

const loaders = {
  javascript: () => import('refractor/lang/javascript'),
  jsx: () => import('refractor/lang/jsx'),
  typescript: () => import('refractor/lang/typescript'),
  tsx: () => import('refractor/lang/tsx'),
  cpp: () => import('refractor/lang/cpp'),
  c: () => import('refractor/lang/c'),
  go: () => import('refractor/lang/go'),
  python: () => import('refractor/lang/python'),
  haskell: () => import('refractor/lang/haskell'),
  markup: () => import('refractor/lang/markup'),
  css: () => import('refractor/lang/css'),
  json: () => import('refractor/lang/json'),
  bash: () => import('refractor/lang/bash'),
  yaml: () => import('refractor/lang/yaml'),
  sql: () => import('refractor/lang/sql'),
}
const aliases = { js: 'javascript', ts: 'typescript', py: 'python', hs: 'haskell', 'c++': 'cpp', html: 'markup', xml: 'markup', svg: 'markup', sh: 'bash', shell: 'bash', yml: 'yaml' }
const pending: Record<string, Promise<void>> = {}

const appendTokens = (parent: Node, tokens: any[]) => {
  for (const token of tokens) {
    if (token.type === 'text') parent.appendChild(document.createTextNode(token.value))
    else if (token.type === 'element') {
      const span = document.createElement('span')
      span.className = (token.properties?.className || []).join(' ')
      appendTokens(span, token.children || [])
      parent.appendChild(span)
    }
  }
}
export const highlight = async (code: HTMLElement, requested: string, active: () => boolean) => {
  const language = Object.prototype.hasOwnProperty.call(aliases, requested) ? aliases[requested] : requested
  if (!Object.prototype.hasOwnProperty.call(loaders, language)) return
  if (!pending[language]) pending[language] = loaders[language]().then(module => { refractor.register(module.default) })
  await pending[language]
  if (!active()) return
  const fragment = document.createDocumentFragment()
  appendTokens(fragment, refractor.highlight(code.textContent, language))
  code.replaceChildren(fragment)
  code.dataset.wikiHighlighted = 'true'
}
