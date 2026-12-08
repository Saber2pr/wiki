const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const { test } = require('node:test')
const ts = require('typescript')

const loadNavigation = window => {
  const source = fs.readFileSync(path.join(__dirname, '../src/utils/parseWikiLeaf.ts'), 'utf8')
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  })
  const context = { exports: {}, window }
  vm.runInNewContext(outputText, context)
  return context.exports
}

test('custom labels keep nav paths and filtering unchanged', () => {
  const { getWikiNavTitle, createWikiPostPath, filterTreeByNav } = loadNavigation({
    __basename: '/demo',
    __nav: 'guides',
    __navTitles: { guides: '教程' },
  })
  assert.equal(getWikiNavTitle('guides'), '教程')
  assert.equal(createWikiPostPath('123', 'guides'), '/demo/guides/123/')
  const tree = {
    title: 'root',
    children: [{
      title: '目录', path: '/blog/目录',
      children: [
        { title: '示例:123:guides', path: '/blog/目录/示例' },
        { title: '其他:456:other', path: '/blog/目录/其他' },
      ],
    }],
  }
  const filtered = filterTreeByNav(tree)
  assert.equal(filtered.children[0].children.length, 1)
  assert.equal(filtered.children[0].children[0].title, '示例:123:guides')
})

test('old payloads, missing titles and empty titles fall back to nav', () => {
  assert.equal(loadNavigation({}).getWikiNavTitle('guides'), 'guides')
  const { getWikiNavTitle } = loadNavigation({ __navTitles: { empty: '' } })
  for (const nav of ['empty', 'guides', '测试', 'constructor', '__proto__']) {
    assert.equal(getWikiNavTitle(nav), nav)
  }
})

test('nav tabs lift their named root folder while retaining nested paths and filtering', () => {
  const { filterTreeByNav, createWikiPostPath, parseWikiLeaf } = loadNavigation({
    __basename: '/zh', __nav: 'essays', __navTitles: { essays: '我的随笔' },
  })
  const tree = {
    title: 'root', path: '/blog', children: [
      { title: '首页:0', path: '/blog/首页' },
      { title: '我的随笔', path: '/blog/我的随笔', children: [
        { title: '第一篇:11:essays', path: '/blog/我的随笔/第一篇' },
        { title: '子目录', path: '/blog/我的随笔/子目录', children: [
          { title: '第二篇:22:essays', path: '/blog/我的随笔/子目录/第二篇' },
          { title: '没有 nav:44', path: '/blog/我的随笔/子目录/没有 nav' },
          { title: '更深目录', path: '/blog/我的随笔/子目录/更深目录', children: [
            { title: '第三篇:33:essays', path: '/blog/我的随笔/子目录/更深目录/第三篇' },
            { title: '骑行:55:life', path: '/blog/我的随笔/子目录/更深目录/骑行' },
          ] },
        ] },
      ] },
    ],
  }
  const result = filterTreeByNav(tree)
  assert.equal(result.children.length, 3)
  assert.equal(result.children[1].title, '第一篇:11:essays')
  const folder = result.children[2]
  assert.equal(folder.title, '子目录')
  assert.equal(folder.path, '/blog/我的随笔/子目录')
  assert.equal(folder.children.length, 2)
  const nested = folder.children[1]
  assert.equal(nested.title, '更深目录')
  assert.equal(nested.children.length, 1)
  const { href, nav } = parseWikiLeaf(nested.children[0].title)
  assert.equal(createWikiPostPath(href, nav), '/zh/essays/33/')
  assert.equal(tree.children[1].title, '我的随笔')

  // The default posts view retains its folder structure and the untagged article.
  const posts = filterTreeByNav(tree, 'posts')
  assert.equal(posts.children[1].title, '我的随笔')
  assert.equal(posts.children[1].children[0].children[0].title, '没有 nav:44')
})
