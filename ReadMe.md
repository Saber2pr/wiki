# [saber2pr.github.io](https://saber2pr.github.io/)

> saber2pr's blog.

```bash
git clone https://github.com/Saber2pr/saber2pr.github.io.git --depth=1

cd ./saber2pr.github.io

yarn install

yarn dev
```

# Feature

1. 前端路由

2. markdown 博客 + 树形目录

3. 响应式布局，PC 端移动端自适应

4. 更新日志生成

5. 支持 PWA 桌面离线应用

## Wiki 顶部导航

移动端在第一个 nav 左侧提供展开/收起按钮，打开左侧抽屉，显示全部导航分组。
首页保留在顶部，长标题会省略显示；抽屉保留当前分组高亮，点击遮罩、按钮或 Esc 可收起。
抽屉打开时锁定背景滚动，底部预留 `safe-area-inset-bottom` 和基础间距，避免最后一项贴近手势条。

桌面端按实际可用宽度展示 tab，放不下的分组收进“更多”下拉列表。
当前分组在收纳列表中时，“更多”也会高亮。列表支持滚动、长标题换行、方向键浏览和 Enter 跳转。
窗口宽度、字体或搜索框宽度变化时会重新计算布局。

本地验证：`yarn test:wiki`、`yarn build:wiki`。
不要提交本地 `release/` 和 `build/wiki-release.tar.gz`；合并后手动触发 Build Wiki，
再重新构建使用该模板的博客站点。客户端接管前，静态导航仍保留全部链接并可横向滑动。

# Publish

```bash
# 编译项目
yarn build
```

```bash
# 生成更新日志
yarn update
```

# License

MIT

> Author: saber2pr

