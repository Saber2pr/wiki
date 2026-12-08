const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const { test } = require('node:test')
const ts = require('typescript')

const load = (relative, window, imports = {}) => {
  const file = path.join(__dirname, '../src', relative)
  const source = fs.readFileSync(file, 'utf8')
  const { outputText } = ts.transpileModule(source, { fileName: file, compilerOptions: {
    module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React,
  } })
  const context = { exports: {}, window, require: name => imports[name] || {} }
  vm.runInNewContext(outputText, context)
  return context.exports
}

test('wiki trees scope root articles and resolve nested routes back to original tree paths', () => {
  const window = { __basename: '/zh', __homeId: '0', __nav: 'life', __navTitles: { life: '生活娱乐' } }
  const nav = load('utils/parseWikiLeaf.ts', window)
  const tree = { title: 'root', path: '/blog', children: [
    { title: '其他根文章:9:essays', path: '/blog/其他根文章' },
    { title: '首页:0', path: '/blog/首页' },
    { title: '生活娱乐', path: '/blog/生活娱乐', children: [
      { title: '子目录', path: '/blog/生活娱乐/子目录', children: [
        { title: '结构:路由:11/22:life', path: '/blog/生活娱乐/子目录/结构:路由:11/22:life' },
      ] },
    ] },
  ] }
  assert.equal(nav.getWikiHomeNode(tree).title, '首页:0')
  const filtered = nav.filterTreeByNav(tree)
  assert.equal(filtered.children.length, 2)
  assert.equal(filtered.children[1].title, '子目录')
  assert.equal(nav.findWikiNodePath(filtered, '/zh/life/11/22/'), '/blog/生活娱乐/子目录/结构:路由:11/22:life')
  assert.equal(nav.parseWikiLeaf('结构:路由:11/22:life').name, '结构:路由')
  assert.equal(nav.normalizeWikiPath('/zh/%E7%94%9F%E6%B4%BB/'), '/zh/生活')
  assert.doesNotThrow(() => nav.normalizeWikiPath('/zh/100%/'))
  assert.equal(nav.findWikiNodePath(filtered, '/zh/essays/11/22/'), undefined)
})

test('404 candidates match complete routes and sources, exclude folders, and never redirect to themselves', () => {
  const window = { __basename: '/zh' }
  const nav = load('utils/parseWikiLeaf.ts', window)
  const { getWiki404Candidates } = load('utils/wikiNotFound.ts', window, { './parseWikiLeaf': nav })
  const wiki = `首页:0
我的随笔
  介绍:11/22:essays
生活娱乐
  介绍:33/22:life
  子目录
    骑行:44/55:life
    100%完成:66/77:life`
  assert.equal(getWiki404Candidates(wiki, '/zh/life/11/22/')[0].path, '/zh/essays/11/22/')
  assert.equal(getWiki404Candidates(wiki, '/zh/life/11/22/')[0].exact, true)
  assert.equal(getWiki404Candidates(wiki, '/zh/posts/99/22/').length, 0)
  assert.equal(getWiki404Candidates(wiki, '/zh/blog/生活娱乐/介绍.md')[0].path, '/zh/life/33/22/')
  assert.equal(getWiki404Candidates(wiki, '/zh/blog/介绍').length, 2)
  assert.equal(getWiki404Candidates(wiki, '/zh/blog/我的随笔').length, 0)
  assert.equal(getWiki404Candidates(wiki, '/zh/blog/骑')[0].exact, false)
  assert.equal(getWiki404Candidates(wiki, '/zh/life/44/55/').length, 0)
  assert.equal(getWiki404Candidates(wiki, '/zh/blog/100%25完成')[0].title, '100%完成')
  assert.doesNotThrow(() => getWiki404Candidates(wiki, '/zh/blog/%broken'))
  assert.equal(getWiki404Candidates(wiki, '/other/blog/介绍').length, 0)
})

test('a real article titled 404 is not treated as the generated error page', () => {
  const nav = { getWiki404Candidates: () => [] }
  const imports = { '../../utils/wikiNotFound': nav }
  const article = load('components/Content404/index.tsx', { __title: '404', __is404: false }, imports)
  const error = load('components/Content404/index.tsx', { __title: '404', __is404: true }, imports)
  assert.equal(article.is404, false)
  assert.equal(error.is404, true)
})

test('wiki Markdown preserves external md URLs while standalone behavior stays unchanged', () => {
  const origin = { isWiki: true }
  const react = {
    createElement: (type, props, ...children) => ({ type, props: { ...props, children } }),
    lazy: () => () => null,
  }
  const { Markdown } = load('components/markdown/index.tsx', {}, {
    react: { default: react },
    'react-markdown': { default: 'Markdown' },
    '../../config': { origin },
  })
  const renderLink = () => Markdown({ children: 'text' }).props.components.a({ href: 'https://example.com/README.md' }).props.href
  assert.equal(renderLink(), 'https://example.com/README.md')
  origin.isWiki = false
  assert.equal(renderLink(), 'https://example.com/README')
})
