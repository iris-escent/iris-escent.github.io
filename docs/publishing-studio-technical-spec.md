# 本地发布台技术规格：模块一至三

版本：0.1（实施前规格）  
日期：2026-10-26  
工作分支：`publishing-studio`  
核对基线：网站提交 `36d7fa1`  
状态：本轮先交付技术文档，以下功能、目录、接口与命令均尚未实现。

路线更新：作者要求优先评估现成 GitHub 项目，完整自研计划暂停。先阅读
[现成项目调研](./publishing-studio-existing-projects.md)，以兼容性试用结果决定复用与适配范围。
本文保留为需求和验收参考，不代表已决定继续开发整套后台。

## 1. 范围与完成定义

本轮完成以下三个模块：

1. Typora Markdown、图片和元数据的导入与更新核心。
2. 电脑本地发布台、草稿管理和网站真实预览。
3. Git 隔离发布、PR 合并、GitHub Pages 部署跟踪与失败恢复。

Life 的快捷录入、集合扩展和图文流属于后续模块。本轮不改 notes 的数据模型，
不增加数据库、在线账号系统、手机发布、图床、富文本编辑器或源笔记双向同步。

端到端验收目标：作者选择一篇已保存的 Typora 笔记，确认标题和图片后预览、点击发布，
最终取得可访问的正式文章链接。重复导入可以更新原文；原始文件和主仓库工作现场不变。

### 1.1 术语

| 名称     | 定义                                                          |
| -------- | ------------------------------------------------------------- |
| 源笔记   | 作者用 Typora 保存的原始 MD，工具只读                         |
| 本地草稿 | 工具管理的正文、图片快照、元数据和来源关联                    |
| revision | 一次不可变的导入/编辑结果，发布与预览均指向具体版本           |
| 发布快照 | 某 revision 在某个 main 基线上的精确导出文件集合              |
| manifest | 快照内文件路径、角色、大小与 SHA-256 的清单                   |
| 工作区   | Git worktree 创建的独立检出目录，索引独立于作者主目录         |
| 发布任务 | 有稳定 taskId 的状态机，记录 commit、PR、merge 和部署 run     |
| 已上线   | 对应合并提交的 Pages 工作流成功，且正式文章及关键资源检查通过 |

## 2. 已核对的仓库约束

| 项目     | 当前情况                                              | 设计影响                                     |
| -------- | ----------------------------------------------------- | -------------------------------------------- |
| 网站     | Astro `^5.16.6`，`output: static`                     | 不把本机 API 部署进网站                      |
| 正文     | `src/content/blog/**/*.{md,mdx}`                      | 第一版导入 `.md`；不执行任意 MDX             |
| Schema   | title 最长 60、publishDate 必填、description 最长 160 | 表单和导出共用校验规则                       |
| 路由     | `/blog/${post.id}`                                    | 已有文章保留 loader 产生的 id 和目标文件路径 |
| 草稿     | 生产环境过滤 draft，开发环境包含 draft                | 静态预览需明确处理本地草稿                   |
| 排序     | updatedDate 优先于 publishDate                        | 真正更新才修改 updatedDate                   |
| 部署     | 仅 push main 触发 `.github/workflows/deploy.yml`      | PR 源分支 push 不等于上线                    |
| 包管理   | 本机 npm 可用，CI 使用 Bun 和 bun.lock                | 新依赖必须直接声明并同步锁文件               |
| 运行环境 | 本机 Node v24.11.1、Git 2.51.2 for Windows            | Windows 为首要验收环境                       |
| 图片处理 | 已有 Sharp，正文含 Markdown 与 HTML 图片              | 第一版原图复制，避免重压截图                 |
| RSS      | 当前按 post.id 拼接相对图片目录                       | 必须验证新导入内容和既有 RSS 图片            |

源码依据：`src/content.config.ts`、`src/pages/blog/[...id].astro`、
`packages/pure/utils/server.ts`、`src/pages/rss.xml.ts`、`package.json`、
`astro.config.ts` 和 `.github/workflows/deploy.yml`。

## 3. 总体结构与依赖选择

```mermaid
flowchart LR
  T[Typora 原稿和本地图片] --> I[导入器：解析与只读收集]
  I --> D[本地草稿与不可变 revision]
  U[本地网页界面] --> D
  D --> S[发布快照与文件 manifest]
  B[远程 main 基线] --> W[隔离 Git 工作区]
  S --> W
  W --> P[Astro 构建与静态预览]
  P --> C[内容提交与 GitHub PR]
  C --> M[合并 main]
  M --> A[GitHub Pages 工作流]
  A --> V[正式文章与资源验证]
```

### 3.1 技术栈

| 能力      | 选择                                           | 说明                                             |
| --------- | ---------------------------------------------- | ------------------------------------------------ |
| 后端      | TypeScript + Node，Fastify                     | 本机 HTTP 服务，使用成熟路由、大小限制和生命周期 |
| 开发执行  | tsx                                            | 不要求作者先手工编译服务端                       |
| 界面      | HTML/CSS + TypeScript，Vite 构建               | 几个表单和状态页面，不新增富文本编辑器           |
| 结构校验  | Zod                                            | API、文件持久化与元数据使用显式版本校验          |
| MD 解析   | unified、remark-parse、remark-gfm、remark-math | AST 定位，保留原始正文                           |
| HTML 分析 | parse5，启用源码位置                           | 只改真实 HTML 图片属性，避开代码示例             |
| YAML      | yaml 的文档解析接口                            | 禁止自定义可执行标签，保留可支持的未知字段       |
| 图片      | node:crypto + Sharp                            | 内容哈希、格式和尺寸验证；不默认二次压缩         |
| 子进程    | node:child_process 的参数数组接口              | 不将文件名、标题拼接为 shell 语句                |
| GitHub    | Node fetch + REST API                          | 不依赖当前本机缺失的 gh CLI                      |
| 测试      | node:test + tsx，临时仓库与 HTTP mock          | 核心测试无需真实推送私人笔记                     |

工具依赖直接写入 devDependencies，不依赖 Astro 偶然安装的传递依赖。具体版本在实现
时结合 Node 24、Astro 5 和锁文件做兼容性验证，记录在 package.json 与 bun.lock。
不在本轮顺带升级 Astro 或主题依赖。

### 3.2 计划文件结构

```text
tools/studio/
  cli.ts                    启动、预检、打开浏览器、退出
  config.ts                 项目定位、端口、限制和固定仓库信息
  domain/                   领域模型、校验与错误码
  importer/                 编码、MD/YAML/HTML 解析、路径和资源收集
  store/                    revision、注册表、原子写入和锁
  preview/                  快照、worktree、构建、静态服务与缓存
  publish/                  Git、凭据、GitHub、状态机与恢复
  server/                   HTTP 路由、会话、事件和进程管理
  web/                      页面、样式、表单和状态展示
  tests/                    合成测试笔记、临时仓库与测试
scripts/start-studio.cmd    Windows 双击入口
.local/studio/
  settings.json
  documents/<documentId>.json
  revisions/<revisionId>/   source.md、export.md、metadata.json、assets.json
  objects/<sha256>          原图与其他快照对象，仅本地
  snapshots/<snapshotId>/   精确发布文件和 manifest
  tasks/<taskId>.json
  logs/<taskId>.jsonl
  ws/<shortJobId>/          隔离检出，缩短 Windows 路径
  cache/                    UI 构建、网站构建和预览缓存
```

`.local/` 整体忽略；不放进 `src/content`。`.env*`、来源绝对路径、日志和凭据不得进入
发布 manifest。新脚本仅从 tools 导入，网站生产 bundle 不导入工具模块。

## 4. 模块一：导入与更新核心

### 4.1 导入入口和信任范围

通过本机文件选择器选择原 MD。Windows 首版用固定 PowerShell/.NET OpenFileDialog
适配器：选择器脚本和筛选条件固定，返回路径通过标准输出编码传递；不插入笔记内容。
选择器不需要管理员权限；取消返回明确的 cancelled 结果。

服务端将选中文件登记为短期 sourceHandle。网页后续只提交 handle，不通过任意 URL
参数开放本机文件读取。开发测试可通过受控 CLI 传绝对路径，HTTP 不开放通用 readFile。

工具读取选中文件及其中实际引用的图片，不遍历整个图片缓存目录。符号链接和 junction
按 realpath 解析，记录最终来源；网络 UNC、网络盘、远程文件下载和视频附件暂不支持。

### 4.2 确定的导入流水线

1. 验证文件存在、扩展名为 `.md`、大小合规；读取源字节并计算 sourceMdHash。
2. 识别 UTF-8 与 UTF-8 BOM。非 UTF-8 返回 ENCODING_UNSUPPORTED，不用错误编码猜读。
3. 将解析用副本的换行统一为 LF，记录原编码和换行，源文件不写入。
4. 解析开头的 YAML frontmatter；重复键或不支持标签报错。
5. 解析正文 AST，收集 H1、image、imageReference、definition 和真实 HTML 节点。
6. 解析图片路径，读取图片字节、验证格式与尺寸，计算资源哈希；检查读取前后稳定性。
7. 将文件和元数据形成不可变 revision；任何资源读取中断不产生半个可发布 revision。
8. 生成 import report、源码补丁计划和发布副本，等待作者确认元数据。
9. 校验完成后标为 ready；缺图、不支持语法或必要字段错误时保存诊断，但禁止发布。

源 MD 若在导入过程中变化，返回 SOURCE_CHANGED，提示保存后重试。图片不能只依赖
mtime，必须对读取到的实际字节计算哈希；正文不变但图片内容变化也算新 revision。

### 4.3 图片路径优先级

| 输入                             | 处理                                                              |
| -------------------------------- | ----------------------------------------------------------------- |
| `https://...`、`http://...`      | 保留外链；显示远程资源提示，不自动下载                            |
| `file:///C:/...`                 | 使用 URL 标准解析，再转换成本机路径                               |
| `C:\\...`、`C:/...`              | 作为 Windows 本地绝对路径                                         |
| `/C:/...`                        | 仅在可无歧义识别为 Windows 文件 URL 形式时归一化                  |
| `./x.png`、`../x.png`            | 相对原 MD 的目录解析，不能相对发布台目录                          |
| `/img/x.png` + typora-root-url   | 相对于该根目录；根配置本身为相对路径时以原 MD 为基准              |
| `/images/...` + 已关联仓库原稿   | 按该仓库 public 目录查找；没有该上下文时要求作者选择根目录        |
| 引用式图片                       | 只修改实际被图片使用的 definition；与普通链接共用时为图片另建定义 |
| data URI、UNC、blob、未知 scheme | 第一版报告不支持，不尝试外连或执行                                |

普通 Windows 路径中的 `#`、`?` 可能是文件名，不无条件当 URL 查询参数切除。URL
形式按 URL 规则解码，普通路径先尝试实际文件名，再做一次受控百分号解码；不重复解码。
HTML 属性先做 HTML entity 解码。大小写匹配沿用 Windows 读取行为，但导出路径严格
使用 manifest 中的规范大小写，必须在 Linux CI 上也能解析。

`typora-copy-images-to` 仅是 Typora 的插图设置，不能当成全部既有图片的实际位置。
解析完成后，发布副本移除 typora-root-url、typora-copy-images-to 等本机操作字段，
不把这些绝对路径送入仓库。

### 4.4 源码保留与补丁策略

- 使用 AST 的位置定位真实图片，不对全文做单个正则替换。
- fenced code、inline code 和代码中的 HTML 不作为资源引用。
- 按偏移从后往前应用补丁；补丁范围重叠视为内部错误，不能继续导出。
- 普通文字、表格、公式、代码高亮注释、硬换行和标题保持原文；不调用 stringify 重排全文。
- frontmatter 单独序列化，已知字段顺序稳定；未知的可序列化字段保留并在报告中列出。
- 发布输出为 UTF-8 无 BOM、LF；源文件仍保持原字节。与 Git 比较时使用对应仓库的文本
  归一化规则，不能将纯 CRLF/LF 差异误判为文章更新，也不能删除 Markdown 有意义的行尾空格。
- 不执行内容中的脚本。真实 HTML 中的 script、事件处理属性、javascript URL 等主动内容
  作为发布阻断项；代码块中的同样文字正常保留。

### 4.5 图片落盘策略（细化总方案）

正文图片统一复制到：

```text
public/images/blog/<documentId>/<sha256>.<canonicalExtension>
```

发布副本写站点根路径，例如 `/images/blog/p-20261026-a1b2c3d4/abc....png`。
这样 Markdown 图片、保留 width/style 的 HTML img 和 RSS 使用相同的公开资源 URL，
避免原生 HTML img 相对地址在 `/blog/...` 路由下解析错误。第一版不强制走 Astro 图片
优化，也不下载外链；后续压缩仅作用于发布副本。

封面需要兼容当前 `heroImage.src: image()`。如果作者选择封面，额外放一份到：

```text
src/content/blog/<documentId>.assets/<sha256>.<canonicalExtension>
```

frontmatter 封面写该 src 内图片的相对路径，让现有 schema 导入元数据。封面同时是
正文图片时，允许这一个文件存在 src/public 两份；避免为了去掉这一份副本改动全站
图片类型。已有文章的目标 MD 路径不迁移，封面相对路径按真实目标目录计算。

图片字节通过格式检测与 Sharp metadata 校验；扩展名不能代替真实格式。默认支持
PNG、JPEG、WebP、GIF、AVIF；动态 GIF 原样复制。SVG 先报不支持，避免未审查的主动
内容。按完整 SHA-256 命名去重；单篇正文重复使用同一图片只导出一份，alt 文本各自保留。

初始限制：MD 10 MiB、单图 30 MiB、单篇 200 图/200 MiB，图片读取并发 4。超过限制
报告实际大小与上限，不在后台静默压缩。参数可在本机配置中调整，写入 revision 记录。

### 4.6 元数据与稳定身份

新文章 documentId 格式为 `p-YYYYMMDD-<8位随机十六进制>`，只使用安全 ASCII；创建
时同时检查注册表与目标远程文件，碰撞则重新生成。目标为 `src/content/blog/<id>.md`，
标准新路由为 `/blog/<id>`。作者可以修改标题，但第一版界面不提供自动改 URL。

已有文章通过“关联已有文章”读取权威 id 和目标文件路径，不用标题或 basename 猜测。
同名源文件不自动合并；源文件移动后通过重新选择、查看摘要并确认关联。

| 字段        | 默认与更新规则                                           |
| ----------- | -------------------------------------------------------- |
| title       | 源 frontmatter → 首个正文 H1 → 文件名；作者确认；最长 60 |
| publishDate | 已发布值优先保留；新文章从源数据读取或使用首次创建时间   |
| updatedDate | 仅最终发布内容确有变化时写入，不随打开/保存界面不断变化  |
| description | 可选，最长 160；不自动生成 AI 摘要                       |
| tags        | 可空；按现有站点 lowercase + 去重规则处理                |
| language    | 可选，保留已有值                                         |
| comment     | 默认 true，保留作者设置                                  |
| heroImage   | 可选，保持现有对象结构与宽高语义                         |
| draft       | 本地草稿状态独立管理；发布快照明确导出 false             |

输入的 source draft:true 使该记录进入本地草稿，不自动推送。静态预览快照可导出
draft:false，使被选中的草稿生成预览页面，但该文件只存在于本机隔离工作区；“预览”
接口不能执行 commit/push。未被选中的其他草稿不加入快照。

### 4.7 核心模型（接口草案）

```ts
type Hash = string // 64 位 SHA-256
type Id = string

interface DocumentRecord {
  schemaVersion: 1
  documentId: Id
  sourceRealPath?: string // 仅本机，不出现在发布元数据
  targetMarkdownPath: string // 仓库相对路径
  routeId: string
  currentRevisionId: Id
  generation: number // 界面更新的乐观锁版本
  published?: {
    mergeSha: string
    exportDigest: Hash
    fileHashes: Record<string, Hash>
    liveUrl: string
  }
}

interface SourceRevision {
  schemaVersion: 1
  revisionId: Id
  documentId: Id
  createdAt: string
  sourceMdHash: Hash
  sourceDigest: Hash // MD + 实际图片字节 + 解析选项
  metadata: Record<string, unknown>
  resources: ResourceRecord[]
  report: ImportIssue[]
}

interface SnapshotManifest {
  schemaVersion: 1
  snapshotId: Id
  documentId: Id
  revisionId: Id
  baseSha: string
  exportDigest: Hash
  files: Array<{
    path: string
    role: 'markdown' | 'body-image' | 'cover-image'
    sha256: Hash
    bytes: number
  }>
  routePath: string
}
```

ResourceRecord 记录原引用、所在行列、解析后的本机路径、图片哈希、尺寸、格式和
目标角色。ImportIssue 至少有 code、severity、message、位置及可执行的修正提示。
模型均由 Zod 检查并带 schemaVersion，升级格式前保留可恢复副本。

sourceDigest 使用规范化的可发布正文、图片清单与有效元数据计算；未知无关本机字段
变化可以记录 sourceMdHash，但不必生成发布提交。判断无变化应先于生成 updatedDate。

### 4.8 冲突和持久化

存储按 document 拆分 JSON，revision/object 为不可变文件。写入采用同目录临时文件、
flush、rename，再更新记录引用；失败时旧记录仍有效。对 Windows 文件占用只做有上限
重试，不无限循环。启动时清理未被引用的未完成临时写入，不自动删已发布资源。

发布前比较上次发布基线中的受管 MD/图片哈希与当前远程 main：

- 远程未变，本地有变：可继续。
- 远程内容已变：先拉取到隔离区展示差异，要求重新确认基线；不强行覆盖。
- 远程变化与本次导出完全一致：回填发布状态并返回无变化。
- main 仅其他文件变化：重做该基线的预览和构建，不误报文章冲突。

## 5. 模块二：本地界面与真实预览

### 5.1 启动和预检

新增计划命令 `npm run studio`、`npm run studio:test`、`npm run studio:check`，以及
双击启动脚本。启动不需要管理员权限，首次运行检查：

- 从脚本位置向上定位仓库，而不是依赖终端当前目录。
- Node/Git/依赖可用；git remote 为配置的仓库，检测 Git 用户身份。
- 本地存储目录可写、路径长度可用、单实例锁有效。
- 默认绑定 127.0.0.1:4390；端口冲突在 4390–4399 范围选择空闲端口并显示真实地址。
- 网络不可用时仍可导入和管理草稿；未获取远程基线时不宣称有正式发布预览。

本地导入无需 GitHub 授权；预览及发布阶段按实际操作分别检查 fetch/API 权限。启动
后自动打开浏览器失败时保留地址供手动打开，不因此终止服务。

### 5.2 界面与交互

| 页面      | 内容                                                               |
| --------- | ------------------------------------------------------------------ |
| 博客文章  | 已关联文章、本地草稿、未发布更新、缺图与异常状态                   |
| 导入/编辑 | 选择文件、重新读取、标题/时间/标签、封面、评论开关、来源信息       |
| 导入报告  | 图片缩略图、来源与目标摘要、缺失项、未知语法、与上次版本的差异     |
| 网站预览  | 新窗口打开真实 Astro 输出，显示版本、main 基线和“仅本地未发布”标记 |
| 发布任务  | 阶段、进度、可重试动作、commit/PR/部署链接及脱敏诊断               |
| 设置      | 仓库、main、Git 用户状态、限制、缓存占用和手动清理                 |

表单保存写本地 revision，不回写 Typora。重新读取时，若来源元数据和表单修改冲突，
展示“沿用表单 / 使用来源”的字段级选择。第一版只允许手动刷新来源，不常驻监听所有
笔记。多窗口修改必须携带 generation，不以最后一个窗口静默覆盖。

点击发布前显示简要确认：文章、revision、公开网址、文件数及“发布会合并 main”。
作者点击确认后后端推进整个任务；正常路径不在每个 Git 步骤重复弹窗。

### 5.3 HTTP 合约

HTTP 仅用于本机，统一前缀 `/api/v1`；所有资源路径使用 ID，来源路径仅在选择后通过
handle 传递。后台任务返回 202 + taskId，界面用 SSE 订阅或按退避规则读取状态。

| 方法与路径                    | 输入/用途                             | 主要结果                                |
| ----------------------------- | ------------------------------------- | --------------------------------------- |
| GET `/bootstrap`              | 建立本机会话、能力检查                | 版本、session nonce、配置摘要           |
| GET `/documents`              | 状态筛选、分页                        | 本地记录及已关联文章摘要                |
| POST `/source-dialog`         | 打开选择器                            | sourceHandle 或 cancelled               |
| POST `/imports`               | sourceHandle、可选 existingDocumentId | 导入 taskId                             |
| GET `/imports/:id`            | 查看导入结果                          | revisionId、报告、建议元数据            |
| GET `/documents/:id`          | 读取当前记录                          | 文档、generation 和 revision            |
| PATCH `/documents/:id`        | generation、元数据修改                | 新 revision 和新 generation             |
| POST `/documents/:id/refresh` | generation、已关联来源                | 新导入任务或 no-change                  |
| POST `/documents/:id/relink`  | generation、sourceHandle              | 新关联，经摘要确认后生效                |
| GET `/resources/:id`          | 受控资源 ID                           | 已登记图片缩略图，不能读任意文件        |
| POST `/previews`              | documentId、revisionId                | 预览任务                                |
| GET `/previews/:id`           | 读取状态                              | 本机 URL、snapshotId、baseSha、验证结果 |
| DELETE `/previews/:id`        | 关闭本地预览                          | 停止静态服务，按规则回收                |
| POST `/publishes`             | 已确认的 snapshotId、idempotencyKey   | 发布任务；副本已变则 409                |
| GET `/tasks/:id`              | 查看任务                              | 状态、输出链接、nextActions             |
| GET `/tasks/:id/events`       | SSE，支持 Last-Event-ID               | 按序号发送脱敏事件                      |
| POST `/tasks/:id/retry`       | 选择允许重试的阶段                    | 原 task 恢复；不新建重复 PR             |
| POST `/tasks/:id/cancel`      | 取消可取消任务                        | 明确是否已经推送/合并                   |

成功返回 `{ data, requestId }`。失败返回
`{ error: { code, message, retryable, details }, requestId }`，不向网页发送 token、
凭据头或完整环境变量。状态码使用 400 校验、403 来源/会话、404、409 版本/冲突、
413 大小限制、422 无法发布的内容、503 外部服务暂不可用。

### 5.4 隔离预览：采用生产构建

第一版采用“生成静态站 → 本地静态服务”的正式发布预览，不维护另一套 Markdown
渲染器。这样代码块、字体、数学公式、阅读宽度与线上共享同一套 Astro 处理。

1. fetch origin/main，记录不可变 baseSha；不修改作者工作分支或索引。
2. `git worktree add --detach <受管路径> <baseSha>`，记录工作区所有权。
3. 按 manifest 逐个写入导出文件，已有目标更新必须已通过基线检查。
4. 在该目录运行与项目 build 等价的固定检查流程，生成 dist。
5. 检查目标文章确实生成、图片 URL 存在且尺寸正确、RSS 中新文章图像 URL 可解析。
6. 仅绑定 loopback 的静态服务公开该 dist，返回独立的本机预览地址。

预览不提交、不推送、不评论、不增加线上访问计数。现有 Waline 在预览模式关闭，
开场不遮挡文章预览；通过本地构建环境标志控制，生产输出必须仍保留正常评论功能。
已有 About 外部统计可能超时：有回退的非关键警告展示出来；构建非零、目标文章未生成、
图片失效才阻断成功，不能因看到日志含有单词 Error 就武断判断失败。

缓存键包含 baseSha、exportDigest、锁文件哈希、Node/构建配置版本和 preview/publish
模式。表单或来源变化生成新 revision，旧预览显示过期；不能把旧预览作为新内容的
发布凭据。预览的原文/图片正确性以快照为准，不受导入后原图片移动影响。

### 5.5 依赖与 Windows 工作区约束

工作区使用自身 package.json、bun.lock、配置与构建脚本，不能从作者未提交的 package.json
取构建指令。优先使用依赖缓存：仅在安装身份及锁文件一致时建立经验证的本机依赖链接；
不兼容时在受管区安装精确锁定的依赖。原生依赖、包解析或 Astro 虚拟配置有串工作区
问题时回退独立安装，以正确性优先。

构建使用受信的固定脚本和已解析的可执行入口。Windows 对 `.cmd` 的启动差异由适配层
处理；用户提供的标题、路径、正文不能进入 shell 命令字符串。验证带空格的仓库路径。

工作区输出 dist/.astro/node_modules 均不提交。删除前停止所有子进程、核对 realpath 和
任务所有权，优先 `git worktree remove`。未合并或失败工作区默认保留；必要强制移除时
只能清理工具可从快照重建的路径，不能触及主仓库或作者文件。

### 5.6 与现有网站的最小接入

- 新正文图片使用 `/images/blog/...`，由 public 原样部署，HTML img 保留安全尺寸属性。
- 封面继续使用当前 image()；检查 BaseHead、文章元数据和 RSS 不生成无效 undefined 图片。
- 修正/验证 RSS 的图片定位：必须从实际源文件目录或明确的导出 URL 得到地址，不能默认
  把 post.id 当作源文件夹。引用式图片和 HTML 图片同样要覆盖到测试。
- 修改 `src/layouts/BaseLayout.astro`/评论挂载处以支持只在本地构建生效的预览开关。
- 使用生产数据规则进行预览；仅快照选中文章显式生成，其他 draft 仍按生产规则过滤。
- 不为发布台改变全站路由、现有文章文件布局、标签规则或 Life 页面。

## 6. 模块三：Git 发布与部署

### 6.1 身份、仓库与权限

配置固定 Git remote、仓库 owner/name、baseBranch=main、siteUrl、deployWorkflow=deploy.yml。
首次运行从现有配置读取并让作者确认。不是 GitHub 的 origin、无 push 权限或仓库不匹配
时明确停止发布；不把内容推送到猜测出来的其他仓库。

Git push 使用已有凭据助手。需要 API 时经 `git credential fill` 在进程内获取授权，
不记录输出，不将密码写到参数、网页、JSON 或日志；关闭交互提示，缺失时请作者在
本机完成正常登录。push 权限不保证 PR/Actions 权限，分别预检，并区分 401、403、404
与速率限制。拒绝凭据后不循环重试同一个无效 token。

### 6.2 任务模型与互斥

```ts
interface PublishTask {
  schemaVersion: 1
  taskId: string
  idempotencyKey: string
  documentId: string
  revisionId: string
  snapshotId: string
  baseSha: string
  exportDigest: string
  state: PublishState
  branchName?: string
  headSha?: string
  prNumber?: number
  prUrl?: string
  mergeSha?: string
  workflowRunId?: number
  workflowRunAttempt?: number
  lastEventId: number
  error?: { code: string; retryable: boolean; stage: string }
}
```

同一仓库同时只允许一个发布任务，避免工具自己的任务相互改变 main。导入可排队，
同一 document 的写入需要单独锁。双击“发布”通过 idempotencyKey 返回已有任务，
不能生成两个分支。其他人的 Git 操作仍可能并发，必须依赖基线/远程检查处理。

### 6.3 发布状态机

```text
QUEUED → PREFLIGHT → SNAPSHOTTING → VALIDATING
       → COMMITTING → PUSHING → OPENING_PR → WAITING_CHECKS
       → MERGING → WAITING_DEPLOYMENT → VERIFYING_LIVE → SUCCEEDED

分支状态：NO_CHANGE / NEEDS_INPUT / FAILED / CANCELLED / SUPERSEDED
```

每个外部副作用执行前写入 intent，执行后写入结果。应用重启时将运行中任务转为恢复
检查，不直接重做 merge 等动作。时间、事件序号与结果原子落盘；日志逐行追加并脱敏。

### 6.4 正常发布算法

1. 检查作者确认的 revision/snapshot 未过期，无阻断项，Git 身份和权限可用。
2. fetch main，比较文章受管文件基线；有远程文章冲突转 NEEDS_INPUT。
3. 如果 main 已前进但没有文章冲突，在新 base 上重新物化、预览/构建；新基线造成的
   可见内容差异需要作者重新确认。不能拿旧 main 构建冒充新 main 验证。
4. 将发布副本中的 draft 设为 false，确认 manifest 与已确认的导出语义一致。
5. 创建 `publish/<documentId>-<shortTaskId>`，不加 codex 前缀；分支只基于已验证 main。
6. 逐个暂存 manifest 路径；用 `git diff --cached --name-status -z` 核对恰好允许集合。
   新文章不允许删除现存文件；第一版更新也不主动删除旧图片。发现其他文件立即停止。
7. 用 UTF-8 message 文件提交，保留约定的中文格式；空 diff 返回 NO_CHANGE。
8. 普通 push 分支，不 force；读取远程分支确认 SHA，保存 headSha。
9. 查询相同 owner/head/base 的已有 PR，存在则复用，否则创建并保存 PR ID。
10. 读取可合并状态、check runs 和 commit statuses；未知 mergeable 有上限等待，失败
    不绕过。当前仓库没有 PR 构建流程，应在模块三增加只检查不部署的 PR workflow。
11. 再读取 main/PR head，内容或基线发生变化则重新验证或转 NEEDS_INPUT。
12. 通过 REST merge API，传入准确 head SHA 与 `merge_method: merge`，保留内容提交历史。
13. 确认 PR merged，保存返回的 mergeSha；跟踪该提交的指定 Pages workflow。
14. workflow 成功后验证正式文章、关键图片及可读取的部署关联，回填 published 基线。
15. 最后清理已合并分支与可重建工作区，记录 SUCCEEDED。

REST merge 的 sha 参数锁定 PR head，并不能原子锁定 main。其他操作在最后一次检查
后推进 main 仍存在竞争窗口；本地检查不能保证最终 merge commit 未变化。因此还需
对实际 mergeSha 跑现有部署构建，且任务只有该部署成功后才算上线。若仓库后来启用
保护规则或 merge queue，尊重其要求，不由工具管理员权限绕过。

### 6.5 提交与 PR 内容

新文章标题示例：`fix：发布文章《标题》`；更新：`fix：更新文章《标题》`。
正文使用 `### 文章`、`### 图片`、`### 验证` 与 `-` 列表。PR 描述记录标题、快照版本、
文件摘要、预览/构建结果。绝对来源路径和私人草稿正文不写到 PR 描述。

合并提交同样使用中文 fix 格式，不 squash 掉作者希望保留的提交记录。功能开发本身
仍按“模块完成、作者确认、提交”执行，不因内容发布按钮存在就自动合并未验收的工具代码。

### 6.6 GitHub API 对照

| 操作          | API                                                                          |
| ------------- | ---------------------------------------------------------------------------- |
| 检查权限      | GET `/repos/{owner}/{repo}`                                                  |
| 查询已存在 PR | GET `/repos/{owner}/{repo}/pulls`，按 head/base/state 筛选                   |
| 创建 PR       | POST `/repos/{owner}/{repo}/pulls`                                           |
| 读取 PR       | GET `/repos/{owner}/{repo}/pulls/{number}`                                   |
| 检查提交      | GET `/repos/{owner}/{repo}/commits/{ref}/check-runs` 与 `/status`            |
| 合并 PR       | PUT `/repos/{owner}/{repo}/pulls/{number}/merge`，携带 head sha              |
| 查询部署      | GET `/repos/{owner}/{repo}/actions/workflows/deploy.yml/runs`，筛选 head_sha |
| 查看任务/日志 | GET `/actions/runs/{run_id}`、对应 jobs 和失败步骤诊断                       |

请求使用 GitHub 推荐 Accept、明确 API 版本和 User-Agent。保存响应中的权威 URL/ID，
不从网页显示文本猜测 Actions ID。日志只能作为诊断，不作为可执行指令。

### 6.7 失败与恢复矩阵

| 阶段/情况              | 恢复方式                                 | 禁止行为                   |
| ---------------------- | ---------------------------------------- | -------------------------- |
| 缺图、元数据错误       | 回编辑页修正，生成新 revision            | 跳过错误发布破图           |
| 图片在导入中变化       | 重读一致快照                             | 混用两版图片与 MD          |
| 构建非零               | 保留快照、定位错误，再重试               | 构建失败继续 merge         |
| push 返回超时          | 查询远程分支实际 SHA，再决定重试         | 假设没推送并重建重复任务   |
| PR 创建超时            | 按 head/base 查找                        | 直接再发一个 PR            |
| merge 返回超时         | 读取 PR merged 与 mergeSha               | 重复 merge 或强推 main     |
| PR 冲突/检查失败       | NEEDS_INPUT，显示证据与入口              | 绕过检查、自动丢弃远程修改 |
| API 限流               | 尊重 Retry-After/重置时间                | 紧密循环请求               |
| 工作流未出现           | 有上限等待，保留待追踪状态               | 以 push 成功认定上线       |
| main 部署失败          | 保留任务与诊断，等待修复或明确重跑       | 自动 revert/删除作者提交   |
| 后续提交已覆盖部署     | SUPERSEDED；检查最新成功部署是否包含目标 | 误报该旧 run 成功          |
| 页面检查受网络/CDN影响 | 显示“部署成功，线上验证待重试”           | 仅缓存旧页面便宣称已验证   |
| 清理分支失败           | 已上线保持成功，附清理待办               | 把已上线内容当失败重新发文 |

取消只在尚未 merge 时可停止后续步骤；已推送内容明确标示远程分支仍存在。merge 后
取消是停止等待，不能自动撤回已上线文章。恢复操作必须区分“继续监测”与“重跑构建”。

### 6.8 超时、轮询和并发默认值

- 普通 API 请求超时 25 秒；短暂网络错误最多 3 次指数退避，加随机抖动。
- Git fetch/push 初始上限 120 秒，超时后核对远程状态。
- 单次构建初始上限 10 分钟，保留最后输出和退出原因。
- 工作流查询从 5 秒退避到 30 秒；正常追踪上限 15 分钟，随后转可恢复待处理状态。
- 长任务始终能查询状态；SSE 事件有递增 ID，断线重连不重复触发业务步骤。
- 本地预览服务空闲 30 分钟可回收，正文和任务快照继续保存。

## 7. 本机服务和数据边界

- 只监听 127.0.0.1；校验实际 Host 和 Origin，阻止 DNS rebinding 与外部页面代发操作。
- 会话使用随机 nonce 和受限 cookie；修改接口要求会话与自定义 CSRF 头，禁止跨源 CORS。
  token 不放 URL、localStorage 或任务日志。
- 缩略图只能访问已登记且验证为图片的对象；不提供按任意文件路径读取的接口。
- manifest 路径必须是规范仓库相对路径，无 `..`、盘符、symlink 写出或控制字符。
- 工具清理仅操作配置工作根下、所有权一致的解析后路径；Windows 递归删除先检查边界。
- 一切 Git/文件操作用参数 API；源文件路径、标题、标签都按数据处理。
- 原稿、本机设置、session、凭据和日志不出现在提交集合；发布前展示真实文件清单。
- 新依赖与 Astro 配置变更走功能分支；本机程序没有“自动更新并运行远程脚本”的功能。

## 8. 测试与验收计划

核心逻辑自动化测试使用合成笔记、临时图片、临时 Git 仓库和 GitHub mock。真实笔记
用于兼容性验收时只读，测试导出留本机；未经作者明确确认，不自动发布私人材料。

### 8.1 导入测试

| 编号 | 样例                                | 必须断言                               |
| ---- | ----------------------------------- | -------------------------------------- |
| I01  | UTF-8、BOM、CRLF                    | 输出规范；源 MD/图字节哈希不变         |
| I02  | 相对路径、盘符、file URL、中文空格  | 所有本地图正确收集                     |
| I03  | 文件名含括号、百分号、井号          | 不用错误的 URL 解析截断文件名          |
| I04  | imageReference/definition，定义共用 | 图片修改正确，普通链接语义不变         |
| I05  | HTML img、width/style/alt           | 图片访问正常，安全显示属性保留         |
| I06  | 代码块、inline code 内伪图片        | 不复制、不改写示例内容                 |
| I07  | 公式、表格、代码注释                | 非补丁范围正文不变                     |
| I08  | 不同目录同名图、同图多次引用        | 不覆盖，正确去重                       |
| I09  | 源图内容变但文件名和 MD 不变        | 产生新 revision，发布资源更新          |
| I10  | 缺图、非 UTF-8、非法 YAML、SVG      | 有定位的阻断错误                       |
| I11  | 外链图、Typora root 配置            | 外链保留；本机根路径不导出             |
| I12  | 源文件导入中变化                    | 返回 SOURCE_CHANGED，无半个 ready 草稿 |
| I13  | 重复导入、改标题、源文件移动        | 无重复文章、URL 稳定、可重新关联       |

### 8.2 界面和预览测试

- 首次启动、端口冲突、文件选择取消、关闭后再启动恢复草稿。
- 必填字段和长度错误可在界面修正；多窗口过期 generation 返回 409。
- 新文章、既有文章更新、多个本地草稿只预览选中内容。
- 预览展示当前主题、代码高亮、公式和图片；不启用线上评论/计数操作。
- preview/public URL、RSS 图片、无封面文章元数据均可解析，不生成 undefined 资源。
- 图片/表单变化后旧预览明确过期，不允许以旧快照发布新版本。
- 预览缓存键基于依赖与 main 基线，Node/Vite 配置不串作者工作目录。

### 8.3 发布测试

- 主目录同时存在未暂存、已暂存和未跟踪的主题文件，发布前后逐个哈希与索引相同。
- 允许文件清单中故意加入代码、路径穿越、symlink 写出，必须阻断。
- 远程 main 前进、远程文章独立编辑、远程内容与导出相同的三种分支正确处理。
- 双击发布、push/PR/merge 超时、服务中途退出后恢复，不生成重复提交和 PR。
- GitHub 401/403/404、限流、检查失败、未知 mergeable 与部署失败有明确状态。
- merge SHA 与跟踪的 run 匹配；不把其他提交的成功 run 当成此次成功。
- 部署成功但清理失败不重新发文；取消不会偷偷撤回已 merge 内容。
- 正式首次验收由作者选择公开文章，检查正式 URL、图片和 RSS，并记录工作流链接。

### 8.4 平台与工程检查

Windows 为主，包括带空格/中文路径、不同盘符、文件被占用、子进程退出和 LF/CRLF。
Linux CI 跑纯逻辑和临时 Git 测试；Windows 专用文件选择器通过适配器 mock，并在本机
单独验收。执行工具类型检查、核心测试、全站 `npm run build` 和新的 PR 构建。

## 9. 开发拆分与产物

| 里程碑 | 主要产物                          | 完成门槛                     |
| ------ | --------------------------------- | ---------------------------- |
| M1a    | 模型、路径/编码解析、图片清单     | I01–I08 通过                 |
| M1b    | revision、注册表、更新/关联、快照 | I09–I13 及无变化检查通过     |
| M2a    | 启动器、本机 API、导入/编辑界面   | 可恢复草稿，界面流程可演示   |
| M2b    | 隔离构建、静态预览、RSS/HTML 兼容 | 作者真实笔记在网站预览通过   |
| M3a    | Git/GitHub 适配器、状态机、mock   | 无夹带提交，网络异常恢复通过 |
| M3b    | PR/部署追踪、一次受控真实发布     | 正式页面与资源验证成功       |

第一版 API 以单篇发布为验收单位，不同时加入批量发文、自动定时发布或孤立图片清理。
每个模块完成后提供预览/报告，作者确认后单独提交。当前只生成文档；后续代码不在
技术方案尚未检查时自动合并上线。

## 10. 计划修改清单

| 文件/目录                                   | 修改目的                                     |
| ------------------------------------------- | -------------------------------------------- |
| `tools/studio/**`                           | 新增前三模块程序、UI、测试和固定选择器适配器 |
| `scripts/start-studio.cmd`                  | Windows 双击启动入口                         |
| `package.json`、`bun.lock`                  | 明确工具依赖、命令及兼容锁文件               |
| `.gitignore`                                | 忽略 `.local/` 与工具临时缓存                |
| `src/pages/rss.xml.ts`                      | 验证并修正资源路径和缺失封面的输出           |
| `src/layouts/BaseLayout.astro` 等预览挂载点 | 仅本机预览的评论/开场控制                    |
| `.github/workflows/check-content.yml`       | PR 检查，不部署；具体命名实现时固定          |
| `docs/**`                                   | 使用手册、技术规格、故障排查和模块验收记录   |

不批量重排现有文章，不修改全局 Git 换行配置，不接数据库，不改 Life。

## 11. 估算、限制与需要真实样本验证的事项

前三模块原粗估合计 22–36 小时工程量，包含调试，非固定交付时限。隔离工作区依赖、
HTML 图片与历史 RSS 兼容是本次细化后明确的主要风险，需要先做小样验证后再校准。

实现前后持续使用真实样本验证：图片默认存储位置、常见 HTML 写法、嵌套路径和元数据
习惯。样本通过作者明确选择器提供；不预先扫描作者全部笔记。若遇到未覆盖的 Typora
语法，先给明确报告和兼容方案，再决定扩展支持，不强制重写源笔记。

图像公共 URL 与封面 src 副本是为现有 Astro HTML/RSS/schema 兼容作出的首版取舍；
以后统一优化需另立迁移方案，不能在日常发布时偷偷改变已发布文章 URL。

## 12. 官方参考

- Typora 图片与路径：https://support.typora.io/Images/
- Astro 5 图片处理：https://v5.docs.astro.build/en/guides/images/
- Git worktree：https://git-scm.com/docs/git-worktree
- GitHub PR API：https://docs.github.com/en/rest/pulls/pulls
- GitHub workflow runs API：https://docs.github.com/en/rest/actions/workflow-runs

以上文档用于核对平台能力；具体服务接口、状态机、存储与发布策略是本项目的设计。
