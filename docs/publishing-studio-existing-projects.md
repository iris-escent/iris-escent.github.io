# 现成 GitHub 项目调研与适配判断

检索日期：2026-10-26。范围：保留现有 Astro Theme Pure 网站、Typora 写作、Windows
电脑、本地图片和 GitHub Pages 发布。仅阅读项目说明、源码与公开元数据，未安装或
运行候选项目，未将私人笔记发送给外部服务。

结论：优先试用现成项目，自研完整发布台暂停。没有找到已经核实可原样完成此前全部
细化需求的单个项目，但后台、图片管理和 Git 操作有较大复用空间。

## 1. 优先候选：AstroCMS

- 仓库：https://github.com/lonestone/astrocms
- npm 发布版本核对：`astrocms@0.4.1`。
- MIT；仓库创建于 2026-04-08，公开 API 返回最近推送 2026-10-09；调研时约 16 stars。
- README 要求 Node 22.12+；本机 Node 24.11.1 满足版本门槛，但不等于已验证兼容。

### 已明确存在的能力

- 本地浏览器后台，直接编辑既有 Astro 内容目录，不要求使用它的示例站点替换当前主题。
- 管理 Markdown/MDX、读取 Zod schema 生成元数据表单、浏览和上传图片。
- Git 状态、差异、暂存、提交和推送。
- 可配置 PR 模式：在工作分支修改、推送后创建或复用 PR。
- 支持指定项目根目录、内容目录、图片目录和端口。
- 无内容数据库；AI 功能为可选，本需求不需要启用。

### 对本仓库的静态核对

已读取 `backend/parsers/collections.ts`。它明确处理函数式 schema
`({ image }) => z.object(...)`，与本仓库 writingSchema 的形式相符。真正的标签
transform、嵌套封面对象、日期和历史文章 round-trip 仍需用隔离副本试验。

已读取 `docs/pr-based-edits.md` 和 GitHub helper：当前 PR 模式的边界明确不包括在
CMS 中合并 PR、展示 CI 检查状态。GitHub helper 使用 GIT_PAT；不能假设所有功能
都自动复用本机现有 Git Credential Manager。

### 尚未覆盖/不能直接承诺的部分

- 仓库外任意 Typora MD 的原始路径、散落图片和 typora-root-url 自动导入。
- 导入后保存来源关联、源文件移动后重新关联、源图变化后稳定更新。
- 可视化编辑保存是否完全保留现有 HTML 图片、公式、代码块等原稿写法。
- 自动合并 PR、按合并 SHA 跟踪 Pages 部署、失败任务持久化恢复。
- 它操作配置的工作目录，不等于具备此前设计的隔离 worktree 发布能力。

因此适合先作后台和 Git UI 的验证对象，不直接宣称一装就拥有完整的三个模块。

## 2. 成熟替代：Front Matter CMS（VS Code 插件）

- 仓库：https://github.com/estruyf/vscode-front-matter
- 文档：https://frontmatter.codes/
- MIT；仓库创建于 2019-08-23，公开 API 返回最近推送 2026-10-12；调研时约 2549 stars。

已明确存在内容/媒体管理、元数据表单、站点预览、Git 同步、自定义提交消息和项目脚本
扩展。它支持 MD/MDX，也有 Astro 配置文档。可将定制导入脚本挂成按钮，复用现有界面。

它需要进入 VS Code 操作后台，不是独立浏览器发布台。文档没有证明它能自动收集任意
外部 Typora 图片，也不能把 Git 同步等同于完整的 PR/构建/部署状态机。

维护者 2026 年说明会继续维护，但大型新增功能取决于其自身需求、公司或社区支持。
不能仅凭 star 数保证某个缺失功能会很快实现。

适合作者愿意在 VS Code 中管理元数据、预览和发布，并希望优先使用成熟工具的情况。

## 3. 轻量备选：Astro MD Editor

- 仓库：https://github.com/bimsina/astro-md-editor
- MIT；创建于 2026-03-07，公开 API 返回最近推送 2026-03-16；调研时约 25 stars。

它能指定既有 Astro 项目，读取 `.astro/collections/*.schema.json`，提供元数据表单、
Markdown/MDX 编辑、保存校验、图片选择器和文件 Git 历史查看。

它更接近内容编辑器。README 所述 Git history 是查看/应用历史字段，不等同于自动
commit、push、PR、merge 和部署。没有核实到任意外部 Typora 原稿自动导入能力。

适合作为轻量表单编辑器备选；若以它为基础，发布部分仍需要另接。

## 4. 可复用的图片搬运工具：Easy Markdown Migrate

- 仓库：https://github.com/xiaohajiayou/Easy-Markdown-Migrate
- MIT；公开 API 返回最近推送 2025-01-05；调研时约 5 stars。

VS Code 扩展，明确提供 MD 与引用图片一起迁移、图文复制粘贴、图片路径相对/绝对
转换、图片分析等功能。与“搬 MD 却忘了搬图片”的痛点直接相关。

它不是 Astro 后台，不管理本项目元数据 schema，也不覆盖 GitHub Pages 的发布流程。
部分迁移操作是移动文件和图片，与此前希望保留原笔记的导入策略不同。应在副本上
验证，再决定是否用作一次性历史笔记整理工具，不直接用于全部原稿。

## 5. 脚本参考：obsidian-to-astro-sync

- 仓库：https://github.com/rachsmithcodes/obsidian-to-astro-sync
- MIT；公开 API 返回最近推送 2025-05-26；调研时约 48 stars。

Node 脚本，配置源/目标目录后同步带 publish 属性的笔记；说明中特别提到可以转换
HTML img 中的 file:/// 引用。这部分与 Typora 原稿有交集。

它原本为 Obsidian vault 与作者自身网站编写，不能按 Astro Pure 的 schema、Windows
路径和来源更新规则直接套用。它不是完整管理后台，不覆盖 PR 自动合并和部署监测。
适合作为导入逻辑参考，若要嵌入必须保留许可证并测试实际行为。

## 6. 筛除/低优先级项目

- `obgnail/typora_plugin` 的 article_uploader 文档主要列出 CSDN、WordPress、博客园
  发布流程，未核实有适配既有 Astro Git 仓库的直接发布后端。
- 若干 Obsidian 发布插件支持图片同步和 Astro 路径，但要求在 Obsidian 中运行；
  第一阶段不应为使用插件就强制作者更换 Typora。
- 新站点模板不作为后台候选；当前已完成的主题不需要被替换。

## 7. 能力矩阵

“待补”表示未核实为现成功能，不代表项目永远不能扩展。

| 需求                     | AstroCMS       | Front Matter     | Astro MD Editor  | 图片迁移/同步工具 |
| ------------------------ | -------------- | ---------------- | ---------------- | ----------------- |
| 复用当前 Astro 站点      | 支持项目根目录 | 支持配置 Astro   | 支持指定项目     | 需设置导出路径    |
| 本地管理界面             | 浏览器         | VS Code          | 浏览器           | 插件或 CLI        |
| 元数据表单               | schema 驱动    | 配置内容类型     | schema JSON 驱动 | 待补              |
| 媒体管理                 | 已有           | 已有             | 图片选择器       | 图片收集/移动     |
| 外部 Typora 全文带图导入 | 待补/验证      | 待补/验证        | 待补/验证        | 部分能力，需适配  |
| 原稿无损与稳定更新       | 待验证         | 待验证           | 待验证           | 待验证            |
| Git 提交/推送            | 已有           | 已有同步         | 未核实           | 多数需另接        |
| 创建 PR                  | 已有 PR 模式   | 未核实为原生流程 | 未核实           | 待补              |
| 自动 merge/部署跟踪      | 待补           | 待补             | 待补             | 待补              |

## 8. 最省开发的两种实际工作流

### A. 准备发布的文章直接在仓库中用 Typora 写

```text
Typora 编辑仓库中的文章
  → 插图由 Typora 自动复制到文章旁边，使用相对路径
  → AstroCMS 或 Front Matter 填元数据、查看预览
  → 提交/推送，必要时在 GitHub 合并 PR
  → 现有 Actions 自动部署
```

这没有更换 Typora，只改变待发布文章的保存位置。可以省掉大部分“从仓库外导入和
跟踪来源”的自研工作。旧笔记仍需做一次导入/归拢；主仓库有代码改动时优先在专用
内容工作区使用后台，以免混入代码。

Typora 官方支持插图时复制到指定目录和相对路径：
https://support.typora.io/Images/

### B. 源笔记仍在个人目录，发布时生成副本

```text
Typora 保留原保存位置
  → 小型导入器收集 MD、图片并转换引用
  → 现成后台管理发布副本
  → 现成 Git/PR 流程与 Actions
```

可以复用 AstroCMS 的大部分界面和 Git 操作，但来源关联、外部路径解析等仍需适配。
若还要求“一次点击自动合并、追踪部署、失败恢复”，这部分不能假设现成 CMS 已具备。
此前完整自研状态机可以暂缓，先验证作者是否接受现成流程。

## 9. 建议下一步：只做兼容性试用

首选 AstroCMS，备选 Front Matter。使用隔离副本/专用工作区、固定版本、没有远程写
权限的环境试用，不直接让第三方后台改写当前唯一原稿或执行真实发布。

试用关注：

1. 识别当前函数式 schema、嵌套封面和标签规则。
2. 能否从界面管理真实文章、图片与草稿，不改变已发布 URL。
3. 不编辑正文只保存元数据时，HTML 图片/代码块/公式是否发生不必要重写。
4. Git 状态、差异和暂存是否能明确选择文件；PR 模式行为是否符合说明。
5. 当前 Windows/Node 环境能否启动，依赖是否影响网站原有构建。

通过后选择工作流 A 或 B，再重新估算剩余适配。当前不承诺具体节省比例或小时数，
不以仓库 README 代替已经跑通的本机验收。

## 10. 调研证据与限制

已阅读各项目 README；额外静态阅读 AstroCMS 的 package.json、collections parser、
Git/PR 文档、GitHub helper 和部分文件/服务路由。版本 0.4.1 同时由 npm registry
latest 元数据核对。维护日期/规模来自 GitHub 公开 API，只反映检索时状态。

公开 API 在最后一次额外查询 head commit 时触发 rate limit，未继续重试，也没有为
提高限额读取用户私有凭据。上述已取得的项目元数据不受影响；本报告不提供未核实的
head commit SHA。没有安装、运行或进行安全审计。

参考：

- https://github.com/lonestone/astrocms
- https://github.com/lonestone/astrocms/blob/main/docs/pr-based-edits.md
- https://github.com/lonestone/astrocms/blob/main/packages/astrocms/backend/parsers/collections.ts
- https://github.com/estruyf/vscode-front-matter
- https://frontmatter.codes/docs/git-integration/
- https://frontmatter.codes/docs/custom-actions/
- https://github.com/bimsina/astro-md-editor
- https://github.com/xiaohajiayou/Easy-Markdown-Migrate
- https://github.com/rachsmithcodes/obsidian-to-astro-sync
