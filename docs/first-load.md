# wiki 模式首屏加载

本轮基线为 `54ef9da2`，配合 wiki-builder v0.0.134 的后续改动。正文和当前目录的静态 HTML 保留；React 从原生菜单恢复当前树，不把全站搜索索引放在接管的网络依赖上。搜索索引与解析器在搜索时加载，404 恢复按需读取。代码增强仅在存在代码块时加载；评论在接近视口时加载并支持失败重试。

`wiki-menu-data: dom-v1` 标识新模板协议。新 builder 使用内容哈希的搜索索引、安全 JSON 文本正文，以及与静态 HTML 共享的阅读主题。旧 builder 继续使用原内联索引、URI 正文和单独的 `wiki-theme` CSS，允许分步升级。修改原生目录结构时，要同步检查 `src/utils/wikiMenuData.ts` 与 builder 的菜单输出，避免破坏原路径、提升根目录或纯英文名称。

阅读主题仍以 `src/style/wiki-design.css` 为源文件；构建为独立 CSS，供旧 builder 使用。新 builder 移除该重复引用，保留内联副本并确保其级联顺序处于旧客户端规则之后。不要把关键样式改为首屏后异步补齐。

wiki Babel 目标设为 Chrome/Edge 80、Firefox 78、Safari 13.1，减少不必要的旧语法转换；standalone 编译目标不变。该设置不代表对所有旧浏览器原生 API 的新增兼容保证。

验收包括 33 项集成测试、两种入口的生产构建、60 组静态/React 几何交接、reading/navigation 浏览器回归，以及索引延迟/失败、评论重试、JS 全部失败和 4 秒慢脚本下的首个提交。Lighthouse 同条件中位数：首页 97→98、文章 99→99、桌面 100→100，CLS 均为 0。完整方法、字节和原始测量范围见配套 wiki-builder 的 `docs/first-load-20261225.md`。

`release/` 和 `build/wiki-release.tar.gz` 仅用于本地验收，不随源码提交；合并后通过 Build Wiki 工作流生成正式产物。
