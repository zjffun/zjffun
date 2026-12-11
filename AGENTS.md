# ZJFFUN

ZJFFUN 是双语个人主页，收录代码、动漫、读书、音乐和个人项目。网站用 Vite 构建，由 GitHub Pages 部署。推送到 `main` 会触发部署。

## 从哪里改

- 首页结构在 `publish/index.html`，中英文文案分别在 `publish/i18n/index.zh-CN.yaml` 和 `publish/i18n/index.en.yaml`，首页样式在 `src/scss/index.scss`。
- 首页共用模板，英文为 `/index.html`，中文为 `/index.zh.html`。改文案时同步检查两份翻译。
- 作品和随笔正文统一放在 `pages/<slug>.html`，在 `publish/library.yaml` 登记标题、分类、摘要和主题。「全部」、主题书单和相关推荐共用这份目录。
- 新增作品、随笔或读书笔记时，在目录的 `intro` 中补上一句中文和一句英文简介。已有简介时，核对它是否仍贴合内容。
- 正文有实质更新时，在首行写 `<!-- updated: 2026-12-05 11:13 -->`，默认北京时间，历史文章可只填日期。首页展示最近更新的四篇，同一时间沿用目录顺序。待写书目不填 `updated`，样式调整和文件移动不改日期。
- 共用布局在 `publish/layout.html`。动漫书架的数据在 `public/acg/recommend/items.json`。

## 文案和界面

- 中文沿用「搞事情」的口吻，像在介绍自己做过的小东西。英文沿用 `just for fun` 的轻松语气，可以按英文习惯独立写。
- 工具简介先写清楚能做什么，一般一句话。博客和兴趣项目可以带一点自嘲。产品名、快捷键和实际功能要准确。
- 全站使用浅色和深色两套阅读配色。作品封面配衬线标题，正文与导航用系统字体，社交链接位于页尾。
- 新增位图时，优先压缩为本地 WebP，并按页面实际展示尺寸控制分辨率和体积。书封等带文字的图片要检查压缩后是否清晰。
- 窄屏顶栏保留导航、语言和主题，正文单栏，动漫书架双列。检查鼠标悬浮、键盘焦点和减少动态效果下的表现。

## 开发和检查

- 沿用 `pnpm-lock.yaml` 和 `package.json` 声明的 pnpm 版本。用 `pnpm dev` 启动，改完用 `pnpm build` 检查。
- 首页改动后，检查 `dist/index.html` 和 `dist/index.zh.html` 的文案及链接。
