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


### RSS 阅读模式与静态底部

wiki-builder 会把构建时的底部分类链接和版权年份注入为 `window.__bottomLinks`、`window.__copyrightYear`。wiki 首次渲染直接使用该快照，避免底部先空白再展开；旧 builder 未提供快照时，继续请求 `__buttomlinksUri`。静态底部滚动位置在接管时尽量保留。

wiki 文章（`__isArticle === true`）的 URL 包含 `from=rss` 时默认启用 fullwin：隐藏顶部和底部，目录默认折叠并保留入口，移动端也可点击全屏按钮退出。首页、生成的 404 和 standalone 模式忽略该参数。builder 首屏通过同名 CSS class 提前使用阅读布局，wiki 接管后等待 DOM 引用就绪再初始化既有全屏 API；RSS item GUID 与页面 canonical 继续使用不带来源参数的地址。

需要先合并 wiki 前端改动并手动运行 Build Wiki，再使用更新后的 wiki-builder 构建博客。无需手工提交 release 产物。

### 文章阅读列布局

wiki 的标题、正文和文末日期统一放在 `.Blog-Wiki-Body` 阅读列：最大外宽 1120px（含左右各 1rem 内边距），窄屏自动占满可用宽度。正文不再单独做 760px 限宽和居中，避免标题仍靠外层左边而正文向内缩。桌面正文 18px、移动正文 17px 及现有行距保持不变。

普通模式保留右侧目录布局；手动 fullwin 和 RSS 阅读模式移除 `.Blog` 外层页边距及旧的 80% 收窄，统一由阅读列控制行长。`.wiki-fullwin` 仅用于 wiki 的手动全屏布局；退出时恢复普通布局。wiki-builder 的 `.ssr-reading-column` 使用相同宽度和内边距，修改时应同步。

### Wiki 阅读性能

wiki 模式优先复用 builder 输出的 `.ssr-content-main` 正文节点，避免 React 接管时再次解析整篇 Markdown。表格在保留原节点的基础上增加横向滚动容器；代码块保留复制按钮，进入视口附近 200px 时才加载高亮核心和对应语言。加载失败时保留可读的纯文本。公式页和没有静态正文的旧页面按需加载原 Markdown 渲染器；standalone 继续使用原渲染路径。

wiki 构建使用内容指纹和独立 runtime，不再给每个 JS 文件注入构建时间；未改变的资源可复用同一 URL。CDN 缓存时长不由这些配置修改。

AdSense 显式广告位在接近视口时请求共享加载器，并预留至少 280px；需配合新版 builder 的静态占位和延迟脚本。Auto Ads 的后续插入仍由广告服务控制。图片处理规则保持不变。

本地与 `88d978e8` 基线对比，HTML 引用的首屏 JS 合计从 985,883 / gzip 288,434 字节降至 309,132 / gzip 84,104 字节，gzip 减少约 71%。此数据来自构建产物，不代表线上 LCP；公式和可见代码会额外加载异步资源。相同源码重复构建的 JS/CSS 文件名及 SHA-256 一致。

已验证 `yarn test:wiki`（20 项）、`yarn build:wiki`、standalone 生产构建，以及实际浏览器中的节点复用、延迟高亮、复制、表格、数学公式、导航、RSS 阅读模式和 404。跨仓库浏览器回归脚本位于 wiki-builder 的 `scripts/verify-reading-browser.js`，通过 `WIKI_TEMPLATE_TAR` 指向本仓库生成的压缩包运行。

### Mermaid 图表（wiki 模式）

使用标注为 `mermaid` 的 Markdown 围栏代码块：

````markdown
```mermaid
flowchart LR
  A[输入] --> B{是否通过}
  B -->|是| C[输出]
  B -->|否| A
```
````

图表接近视口 200px 时才请求渲染模块，Mermaid 核心和图形定义继续按需加载；普通页与尚未接近视口的图不加载 Mermaid。绘制任务串行并在空闲时开始，离开视口、组件卸载或主题已变化时跳过未开始的旧任务。缺少 IntersectionObserver 的浏览器回退到异步绘制。

图表保留原始源码，提供复制与图表/源码切换。语法错误或资源失败保留代码，不阻塞其他图。浅色/深色主题下，可视区域附近的图按当前主题重绘；离屏图回到视口时再更新。小屏图表保持比例适配阅读列。公式混排页和没有静态正文的旧页面也支持，standalone 原有渲染方式保持不变。

Mermaid 使用 strict 模式，关闭 HTML 标签与点击指令，限制单图文本和边数。builder 首屏与无 JS 场景继续显示源码，预留最小 200px，复杂图渲染后仍可能改变高度；RSS 也保留源码。渲染器从本站 release 分包加载，不额外依赖 CDN。


### Wiki 阅读样式

保留深灰顶栏与青色强调色，wiki 单独统一标题、引用、行内代码和目录层次：桌面正文 18px、移动正文 17px 保持不变；引用使用正文正体与浅青边线；长标题按正常单词边界换行，超长单词才允许断开。目录使用较轻字重和浅色选中背景。浮动目录、返回顶部与全屏工具统一为小圆角按钮，wiki 模式提供原生 button 的键盘操作与可访问名称。

wiki 的宽度断点统一为 740px，通过 matchMedia 监听首次及快速跨断点切换，并取消正文列宽动画；移动端始终占满可用宽度。standalone 保留原布局逻辑。深色主题通过 `data-wiki-theme` 同步色板，builder 静态 HTML 在 React 加载前读取已有主题偏好。

标题、引用、目录和深色配色的静态样式需与 wiki-builder 的 `reading-style.js` 同步；修改后执行两端构建及 `verify-reading-browser.js` 检查接管几何位置与响应式行为。本次不增加字体、UI 库或图片资源。

全屏按钮的 SVG 分为进入（向外展开）和退出（向内收拢）两个路径，由现有 `icon-fullwin-enable` / `icon-fullwin-disable` 状态 class 切换；`aria-pressed` 同步阅读模式。普通点击与 RSS 自动进入全屏均使用同一状态。


### 全屏中的文章目录

进入 wiki 全屏时目录默认折叠；桌面右侧保留 `.Blog-Aside-Btn`，可点击或用 Enter/空格展开、收起。折叠时正文占满窗口，展开后正文 70%、目录 30%，目录贴合窗口顶部。退出全屏恢复进入前的目录折叠状态。

手机继续使用浮动目录按钮，目录以覆盖层展开；全屏与 RSS 阅读模式均保留入口。退出阅读模式或切换屏幕尺寸时重置手机覆盖层，避免残留的内联宽度让目录不可用。返回顶部按钮与目录按钮错开，保留底部安全距离。

builder 的 RSS 静态 HTML 同样提供原生 checkbox 目录入口，无需等待 React。跨仓库回归：`WIKI_TEMPLATE_TAR=/absolute/path/to/wiki/build/wiki-release.tar.gz node scripts/verify-fullwin-menu-browser.js`。
