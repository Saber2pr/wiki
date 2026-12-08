import memo from '@saber2pr/memo'
import parse, { getAbsPath } from '@saber2pr/tree-lang'

import { TextTree } from './collect'

export const parseTree = (menu: string, base = "blog", preserveNamedRoots = false) => {
  const tree = parse(menu, n => {
    n.title = n.name
    const parts = []
    if (preserveNamedRoots) {
      for (let node = n; node.parent; node = node.parent) parts.unshift(node.name)
    }
    n.path = `/${base}/` + (preserveNamedRoots ? parts.join('/') : getAbsPath(n))
    return n
  })
  tree.title = base
  tree.path = `/${base}`
  return tree as TextTree
}

export interface Node {
  path: string
  children?: Array<Node>
  text?: any
  title?: string
}

export const findNodeByPath = (path: string, entry: Node) => {
  const stack = [entry]
  while (stack.length) {
    const node = stack.pop()
    if (!node) {
      continue
    }
    if (node.path === path) {
      return node
    }
    if (node.children) {
      stack.push(...node.children.filter(Boolean))
    }
  }
}

export const queryRootFirstChild = (entry: Node): Node | undefined => {
  const children = entry.children
  if (!children) {
    return undefined
  }
  for (const ch of children) {
    if (!ch.children) {
      return ch
    }
  }
}

export const queryRootFirstChildMemo = memo(queryRootFirstChild)
