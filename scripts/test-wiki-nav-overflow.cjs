const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const { test } = require('node:test')
const ts = require('typescript')
const source = fs.readFileSync(path.join(__dirname, '../src/components/wiki-nav/overflow.ts'), 'utf8')
const scope = { exports: {} }
vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, scope)
const { getVisibleNavCount } = scope.exports

test('all tabs stay visible when their full width fits, without reserving More', () => {
  assert.equal(getVisibleNavCount([70, 80, 90], 240, 50), 3)
  assert.equal(getVisibleNavCount([70, 80, 90], 1000, 50), 3)
})

test('overflow reserves More and keeps the longest fitting prefix', () => {
  assert.equal(getVisibleNavCount([70, 80, 90, 100], 210, 50), 2)
  assert.equal(getVisibleNavCount([70, 80, 90, 100], 199, 50), 1)
})

test('home stays available on narrow screens and with long titles', () => {
  assert.equal(getVisibleNavCount([400, 100, 80], 160, 50), 1)
  assert.equal(getVisibleNavCount([80, 100], 0, 50), 1)
  assert.equal(getVisibleNavCount([], 160, 50), 0)
})

test('fractional widths do not allow the chosen prefix to overflow its budget', () => {
  const widths = [59.5, 63.25, 76.75, 120.5]
  for (let width = 120; width < 320; width += 0.5) {
    const count = getVisibleNavCount(widths, width, 45.5)
    const used = widths.slice(0, count).reduce((a, b) => a + b, 0)
    assert.ok(used + 45.5 <= width)
    if (count < widths.length - 1) assert.ok(used + widths[count] + 45.5 > width)
  }
})
