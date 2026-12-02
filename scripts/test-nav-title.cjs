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
