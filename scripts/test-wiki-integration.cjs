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
  const context = { exports: {}, window, document: window.document, __WIKI_BUILD__: (imports['../../config'] || imports['../config'])?.origin?.isWiki === true, require: name => imports[name] || {} }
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
  assert.equal(article.is404(), false)
  assert.equal(error.is404(), true)
  const state = { __title: '首页', __is404: false }
  const changing = load('components/Content404/index.tsx', state, imports)
  assert.equal(changing.is404(), false)
  state.__is404 = true
  assert.equal(changing.is404(), true)
  state.__is404 = false
  assert.equal(changing.is404(), false)
})

test('404 title suggestions do not turn a wrong parent directory into an exact match', () => {
  const window = { __basename: '/zh' }
  const nav = load('utils/parseWikiLeaf.ts', window)
  const { getWiki404Candidates } = load('utils/wikiNotFound.ts', window, { './parseWikiLeaf': nav })
  const wiki = '生活娱乐\n  骑行:11/22:@life'
  assert.equal(getWiki404Candidates(wiki, '/zh/blog/其他目录/骑行.md')[0].exact, false)
  assert.equal(getWiki404Candidates(wiki, '/zh/blog/生活娱乐/骑行.md')[0].exact, true)
  assert.equal(getWiki404Candidates(wiki, '/zh/blog/骑行')[0].exact, true)
})

test('404 numeric blog routes cannot be confused with numeric article titles or source aliases', () => {
  const window = { __basename: '/zh' }
  const nav = load('utils/parseWikiLeaf.ts', window)
  const { getWiki404Candidates } = load('utils/wikiNotFound.ts', window, { './parseWikiLeaf': nav })
  const wiki = '文章:11/22:@life\n22:33/44:@posts'
  assert.equal(getWiki404Candidates(wiki, '/zh/blog/11/22/')[0].path, '/zh/life/11/22/')
  const ambiguous = wiki + '\n11\n  22:55/66:@essays'
  assert.equal(getWiki404Candidates(ambiguous, '/zh/blog/11/22/').length, 2)
  assert.equal(getWiki404Candidates(ambiguous.replace('@life', '@blog'), '/zh/blog/11/22/').length, 0)
})

test('explicit nav markers preserve numeric groups and named root directories', () => {
  const window = { __basename: '/zh', __nav: '2026' }
  const nav = load('utils/parseWikiLeaf.ts', window)
  assert.equal(nav.parseWikiLeaf('文章:11/22:@2026').href, '11/22')
  assert.equal(nav.parseWikiLeaf('文章:11/22:@2026').nav, '2026')
  assert.equal(nav.parseWikiLeaf('默认:2026:33/44:@posts').name, '默认:2026')
  const { parseTree } = load('utils/parseTree.ts', window, {
    '@saber2pr/tree-lang': require('@saber2pr/tree-lang'),
    '@saber2pr/memo': { default: fn => fn },
  })
  const tree = parseTree('root\n  子目录\n    文章:11/22:@2026', 'blog', true)
  assert.equal(tree.children[0].children[0].path, '/blog/root/子目录')
  assert.match(nav.findWikiNodePath(tree, '/zh/2026/11/22/'), /^\/blog\/root\/子目录\//)
  const { getWiki404Candidates } = load('utils/wikiNotFound.ts', window, { './parseWikiLeaf': nav })
  assert.equal(getWiki404Candidates('文章:11/22:@2026', '/zh/posts/11/22/')[0].path, '/zh/2026/11/22/')
  assert.equal(getWiki404Candidates('文章:11/22:@2026', '/zh/2026/11/22/').length, 0)
})

test('folder names that resemble leaf metadata retain their real hierarchy', () => {
  const { filterTreeByNav } = load('utils/parseWikiLeaf.ts', {
    __nav: 'life', __navTitles: { life: '生活娱乐' },
  })
  const filtered = filterTreeByNav({ title: 'blog', path: '/blog', children: [
    { title: '生活娱乐:2026', path: '/blog/生活娱乐:2026', children: [
      { title: '文章:11/22:@life', path: '/blog/生活娱乐:2026/文章' },
    ] },
  ] })
  assert.equal(filtered.children[0].title, '生活娱乐:2026')
  assert.equal(filtered.children[0].children.length, 1)
})

test('React headings reuse builder IDs while respecting explicit HTML IDs', () => {
  const { wikiHeadingIds } = load('utils/wikiHeadingIds.ts', { __headingIds: [
    { tagName: 'h2', id: '段落' }, { tagName: 'h2', id: 'custom' },
  ] })
  const heading = { tagName: 'h2', properties: {} }
  const custom = { tagName: 'h2', properties: { id: 'custom' } }
  wikiHeadingIds()({ children: [heading, custom] })
  assert.equal(heading.properties.id, '段落')
  assert.equal(custom.properties.id, 'custom')
})

test('initial fragment restoration handles Chinese and malformed percent IDs safely', () => {
  const { scrollWikiFragment } = load('hooks/useWikiFragment.ts', {})
  const reached = []
  const root = { querySelectorAll: () => ['段落', '100%'].map(id => ({ id, scrollIntoView: () => reached.push(id) })) }
  scrollWikiFragment(root, '#%E6%AE%B5%E8%90%BD')
  scrollWikiFragment(root, '#100%')
  scrollWikiFragment(root, '#missing')
  scrollWikiFragment(null, '#段落')
  assert.deepEqual(reached, ['段落', '100%'])
})

test('top fragments use the native top fallback while an explicit ID still wins', () => {
  const calls = []
  const { scrollWikiFragment } = load('hooks/useWikiFragment.ts', { scrollTo: (x, y) => calls.push([x, y]) })
  scrollWikiFragment({ querySelectorAll: () => [] }, '#top')
  scrollWikiFragment({ querySelectorAll: () => [] }, '#TOP')
  scrollWikiFragment({ querySelectorAll: () => [{ id: 'top', scrollIntoView: () => calls.push('explicit') }] }, '#top')
  assert.deepEqual(calls, [[0, 0], [0, 0], 'explicit'])
})

test('404 recovery and manual choices keep query parameters and heading fragments', () => {
  let redirect
  const window = { __is404: true, location: {
    search: '?from=old', hash: '#段落', replace: path => { redirect = path },
  } }
  const { Content404 } = load('components/Content404/index.tsx', window, {
    react: { useState: () => [undefined, () => {}], useEffect: fn => fn(), default: { createElement: (type, props, ...children) => ({ type, props, children }) } },
  })
  Content404({ list: [{ title: '文章', path: '/zh/life/11/22/', exact: true }] })
  assert.equal(redirect, '/zh/life/11/22/?from=old#段落')
  redirect = undefined
  const rendered = Content404({ list: [{ title: '文章', path: '/zh/life/11/22/', exact: false }] })
  const links = []
  const visit = node => {
    if (Array.isArray(node)) return node.forEach(visit)
    if (!node || typeof node !== 'object') return
    if (node.type === 'a') links.push(node.props.href)
    node.children?.forEach(visit)
  }
  visit(rendered)
  assert.equal(redirect, undefined)
  assert.deepEqual(links, ['/zh/life/11/22/?from=old#段落'])
})

test('wiki Markdown preserves external md URLs while standalone behavior stays unchanged', () => {
  const origin = { isWiki: true }
  const react = {
    createElement: (type, props, ...children) => ({ type, props: { ...props, children } }),
    lazy: () => () => null,
  }
  const { Markdown } = load('components/markdown/renderer.tsx', {}, {
    react: { default: react },
    'react-markdown': { default: 'Markdown' },
    '../../config': { origin },
    '../../hooks/useWikiFragment': { useWikiFragment: () => {} },
  })
  const renderLink = () => Markdown({ children: 'text' }).props.components.a({ href: 'https://example.com/README.md' }).props.href
  assert.equal(renderLink(), 'https://example.com/README.md')
  origin.isWiki = false
  assert.equal(renderLink(), 'https://example.com/README')
})

test('long-form reading typography stays readable on desktop and mobile', () => {
  const style = fs.readFileSync(path.join(__dirname, '../src/pages/blog/style.less'), 'utf8')
  assert.match(style, /&-Content\s*\{[^}]*max-width: 760px;[^}]*margin: 1rem auto;[^}]*font-size: 18px;[^}]*line-height: 1\.8;/s)
  assert.match(style, /@media screen and \(max-width: 740px\)[\s\S]*?&-Content\s*\{[^}]*max-width: none;[^}]*font-size: 17px;[^}]*line-height: 1\.85;/)
  assert.match(style, /&-Wiki-Date\s*\{[^}]*margin: 1rem 1rem 0;[^}]*color: #6d6d6d;[^}]*font-size: 0\.875rem;/s)
})

test('wiki dates render after the article content', () => {
  const blog = fs.readFileSync(path.join(__dirname, '../src/pages/blog/index.tsx'), 'utf8')
  assert.match(
    blog,
    /<h1 id="wiki-page-title"[^]*?<div className="Blog-Main-Content">[^]*?<Markdown>[^]*?<\/div>[^]*?className="Blog-Wiki-Date"/,
  )
})

test('Giscus is article-only, follows dates, and uses the fixed client endpoint', () => {
  const blog = fs.readFileSync(path.join(__dirname, '../src/pages/blog/index.tsx'), 'utf8')
  assert.match(
    blog,
    /className="Blog-Wiki-Date"[^]*?window\.__isArticle && window\.__giscusConfig[^]*?<BlogGiscus/,
  )
  const source = fs.readFileSync(path.join(__dirname, '../src/components/giscus/load.ts'), 'utf8')
  assert.match(source, /script\.src = 'https:\/\/giscus\.app\/client\.js'/)
  assert.match(source, /script\.crossOrigin = 'anonymous'/)
  assert.match(source, /data-wiki-theme/)
  assert.match(source, /host\.replaceChildren\(\)/)
})

test('wiki footer separation stays inside the reading surface', () => {
  const style = fs.readFileSync(path.join(__dirname, '../src/style/wiki-article.less'), 'utf8')
  const wiki = fs.readFileSync(path.join(__dirname, '../src/wiki.tsx'), 'utf8')
  assert.match(style, /\.Blog-Wiki-Date\s*\{[^}]*margin:\s*1\.5rem 0 0\.75rem;/s)
  assert.match(style, /\.footer-wiki\s*\{\s*margin-top:\s*0;/s)
  assert.doesNotMatch(style, /\.footer-wiki\s*\{\s*margin-top:\s*[1-9]/)
  assert.match(wiki, /className="footer footer-wiki"/)
  assert.match(wiki, /className="main main-wiki"/)
  assert.match(style, /\.main-wiki\s*\{\s*padding-bottom:\s*4rem;/)
  assert.match(style, /@media screen and \(max-width: 740px\)\s*\{\s*\.main-wiki\s*\{\s*padding-bottom:\s*2rem;/)
})


test('wiki viewport reacts to the first rapid breakpoint crossing and removes its listener', () => {
  let matches = false, listener, removed = false, mobile = 0, desktop = 0, cleanup;
  const media = { get matches() { return matches }, addEventListener(event, callback) {
    assert.equal(event, 'change'); listener = callback
  }, removeEventListener(event, callback) { removed = callback === listener } }
  const window = { document: { documentElement: { clientWidth: 1440 } }, matchMedia(query) {
    assert.equal(query, '(max-width: 740px)'); return media
  } }
  const { useIsMobile } = load('hooks/useIsMobile.ts', window, {
    react: { useEffect(callback) { cleanup = callback() } }, '../config': { origin: { isWiki: true } },
  })
  useIsMobile(() => mobile++, () => desktop++)
  matches = true; listener()
  matches = false; listener()
  assert.equal(mobile, 1)
  assert.equal(desktop, 1)
  cleanup(); assert.equal(removed, true)
})


test('wiki fallback recognizes Mermaid fences while standalone keeps its original code renderer', () => {
  for (const isWiki of [true, false]) {
    const CodeBlock = () => null
    const react = { createElement: (type, props, ...children) => ({ type, props: { ...props, children } }), lazy: () => () => null }
    const { Markdown } = load('components/markdown/renderer.tsx', {}, {
      react: { default: react }, 'react-markdown': { default: 'Markdown' },
      '../../config': { origin: { isWiki } },
      '../../hooks/useWikiFragment': { useWikiFragment: () => {} },
      '../codeblock': { CodeBlock }, './wiki-mermaid-block': { WikiMermaidBlock: 'Mermaid' },
    })
    const code = Markdown({ children: 'text' }).props.components.code
    if (isWiki) {
      assert.equal(code({ className: 'language-mermaid', children: 'flowchart LR' }).type, 'Mermaid')
      assert.equal(code({ className: 'language-mermaid-extra', children: 'text' }).type, CodeBlock)
      assert.equal(code({ className: 'language-typescript', children: 'const x = 1' }).type, CodeBlock)
    } else assert.equal(code, CodeBlock)
  }
})

test('theme reveal applies each toggle once and cleans up its temporary state', async () => {
  let updates = 0, animation, finish, skips = 0
  const classes = new Set()
  const media = { matches: false, addEventListener() {}, removeEventListener() {} }
  const document = {
    documentElement: { classList: { add: key => classes.add(key), remove: key => classes.delete(key) },
      animate: (frames, options) => { animation = options } },
    startViewTransition: apply => {
      apply(); apply()
      return { ready: Promise.resolve(), finished: new Promise(resolve => { finish = resolve }), skipTransition: () => { skips++ } }
    },
  }
  const file = path.join(__dirname, '../src/theme/reveal.ts')
  const scope = { exports: {}, document, window: { matchMedia: () => media }, innerWidth: 1440, innerHeight: 900 }
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, scope)
  scope.exports.revealTheme(() => updates++, { x: 1400, y: 24 })
  await Promise.resolve()
  assert.equal(updates, 1)
  assert.equal(animation.duration, 580)
  scope.exports.revealTheme(() => updates++, { x: 1400, y: 24 })
  assert.equal(updates, 2); assert.equal(skips, 1)
  finish(); await new Promise(resolve => setImmediate(resolve))
  assert.equal(classes.size, 0)
  media.matches = true
  scope.exports.revealTheme(() => updates++, { x: 0, y: 0 })
  assert.equal(updates, 3); assert.equal(classes.size, 0)
  media.matches = false
  delete document.startViewTransition
  scope.exports.revealTheme(() => updates++, { x: 0, y: 0 })
  assert.equal(updates, 4)
  document.startViewTransition = () => { throw Error('unsupported') }
  scope.exports.revealTheme(() => updates++, { x: 0, y: 0 })
  assert.equal(updates, 5); assert.equal(classes.size, 0)
})

test('reading progress follows SSR/window scrolling, coalesces events and stays idle between updates', () => {
  const bar = { style: {} }, events = {}, frames = []
  let pre = { scrollTop: 100, scrollHeight: 500, clientHeight: 100 }, resized
  const page = { scrollTop: 0, scrollHeight: 900, clientHeight: 100 }
  const document = { body: {}, scrollingElement: page,
    getElementById: id => id === 'root-pre' ? pre : bar,
    addEventListener: (name, fn) => { events[name] = fn },
  }
  const scope = { exports: {}, document, window: { addEventListener: () => {} },
    requestAnimationFrame: fn => { frames.push(fn); return frames.length },
    ResizeObserver: class { constructor(fn) { resized = fn } observe() {} },
  }
  const file = path.join(__dirname, '../src/utils/wikiReadingProgress.ts')
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, scope)
  const refresh = scope.exports.startWikiReadingProgress()
  refresh(); refresh(); assert.equal(frames.length, 1)
  frames.shift()(); assert.equal(bar.style.transform, 'scaleX(0.25)'); assert.equal(frames.length, 0)
  events.scroll({ target: {} }); assert.equal(frames.length, 0)
  pre = null; page.scrollTop = 400
  refresh(); frames.shift()(); assert.equal(bar.style.transform, 'scaleX(0.5)')
  page.scrollTop = 900; events.scroll({ target: document }); frames.shift()()
  assert.equal(bar.style.transform, 'scaleX(1)')
  page.scrollHeight = 100; resized(); frames.shift()(); assert.equal(bar.style.transform, 'scaleX(0)')
  page.scrollHeight = 900; page.scrollTop = -10; refresh(); frames.shift()()
  assert.equal(bar.style.transform, 'scaleX(0)'); assert.equal(frames.length, 0)
})

test('wiki handoff captures native folder edits, mobile panel and scroll before React mounts', () => {
  let native = true;
  const aside = { scrollTop: 91, querySelector: selector => selector.includes('data-wiki-tree') ? (native ? {} : null) : selector === 'nav' ? { scrollTop: 137 } : { checked: true },
    querySelectorAll: () => [{open:true,getAttribute:()=>'/blog/技术'},{open:false,getAttribute:()=>'/blog/其他'}] };
  const window = { document:{ documentElement:{clientWidth:390},querySelector:()=>aside }, __expandDirs:['old'] };
  const {captureWikiMenuHandoff}=load('utils/wikiMenuHandoff.ts',window);
  assert.deepEqual(JSON.parse(JSON.stringify(captureWikiMenuHandoff())),{native:true,open:true,scrollTop:137});
  assert.deepEqual(Array.from(window.__expandDirs),['/blog/技术']);
  window.document.documentElement.clientWidth=1440;
  assert.deepEqual(JSON.parse(JSON.stringify(captureWikiMenuHandoff())),{native:true,open:false,scrollTop:91});
  native=false; window.__expandDirs=['legacy']; captureWikiMenuHandoff();
  assert.deepEqual(window.__expandDirs,['legacy']);
});

test('wiki theme stays in its pre-rendered variables while standalone retains its theme stylesheet', () => {
  for(const isWiki of [true,false]) {
    let links=0; const sheet={};
    const window={document:{documentElement:{dataset:{}}}};
    const theme=load('theme/index.ts',window,{'../config':{origin:{isWiki}},
      '../utils/event':{Dispatcher:class { dispatch(){} }},
      './getStyleConfiger':{getStyleConfiger:()=>{links++;return sheet}},
      './styles':{themeStyle:{dark:'/dark.css',light:''}}});
    theme.selectTheme('dark');
    assert.equal(theme.getCurrentThemeType(),'dark');
    assert.equal(links,isWiki?0:1);
    if(isWiki)assert.equal(window.document.documentElement.dataset.wikiTheme,'dark');
    else assert.equal(sheet.href,'/dark.css');
  }
});

test('full wiki index is fetched only on demand, shared, and retryable after failure', async () => {
  const source = fs.readFileSync(path.join(__dirname, '../src/utils/wikiMenuData.ts'), 'utf8')
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
  const window = { __wikiIndexUri: '/zh/release/wiki-index.hash.txt' }
  let calls = 0, fail = true
  const context = { exports: {}, window, Map, Promise, AbortController, setTimeout, clearTimeout,
    fetch: async uri => { calls++; assert.equal(uri, window.__wikiIndexUri); return { ok: !fail, text: async () => '首页:0:@posts\n其他分类:1:@essays' } },
    require: () => ({ parseTree: text => ({ text }) }) }
  vm.runInNewContext(output, context)
  const { loadWikiIndex } = context.exports
  assert.equal(calls, 0)
  const first = loadWikiIndex()
  assert.equal(first, loadWikiIndex())
  await assert.rejects(first, /unavailable/)
  fail = false
  const result = await loadWikiIndex()
  assert.equal(calls, 2)
  assert.equal(result.text, window.__wiki)
  assert.equal(await loadWikiIndex(), result)
  assert.equal(calls, 2)
})

test('scoped native menu is not filtered or flattened twice', () => {
  const { filterTreeByNav } = load('utils/parseWikiLeaf.ts', { __nav: 'life' })
  const tree = { path: '/blog', title: 'blog', wikiScoped: true, children: [
    { title: 'life', path: '/blog/life/life', children: [{ title: '文章:1:@life', path: '/blog/life/life/文章:1:@life' }] },
  ] }
  assert.equal(filterTreeByNav(tree), tree)
})

test('native menu reconstruction preserves full numeric routes, punctuation, and lifted directory paths', () => {
  const leaf = { tagName: 'A', dataset: {}, textContent: '结构:路由', getAttribute: () => '/中文/11/22/33/' }
  const directory = { tagName: 'DETAILS', dataset: { wikiPath: '/blog/我的随笔/子目录' }, querySelector: () => ({ children: [{ firstElementChild: leaf, dataset: {} }] }) }
  const home = { title: 'Home:0:@posts', path: '/blog/Home:0:@posts' }
  const { readWikiMenu } = load('utils/wikiMenuData.ts', {})
  const tree = readWikiMenu({ querySelector: () => ({ children: [{ firstElementChild: directory }] }) }, home)
  assert.equal(tree.children[0], home)
  assert.equal(tree.children[1].title, '子目录')
  assert.equal(tree.children[1].children[0].title, '结构:路由:11/22/33:@中文')
  assert.equal(tree.children[1].children[0].path, '/blog/我的随笔/子目录/结构:路由:11/22/33:@中文')
})

test('native lifted leaves retain source parents and names normalized for display', () => {
  const { readWikiMenu } = load('utils/wikiMenuData.ts', { __basename: '/zh' })
  const leaf = { tagName: 'A', dataset: { wikiName: 'API' }, textContent: 'Api', getAttribute: () => '/zh/essays/12/34/' }
  const tree = readWikiMenu({ querySelector: () => ({ children: [{ dataset: { wikiParent: '/blog/我的随笔' }, firstElementChild: leaf }] }) })
  assert.equal(tree.children[0].title, 'API:12/34:@essays')
  assert.equal(tree.children[0].path, '/blog/我的随笔/API:12/34:@essays')
})
