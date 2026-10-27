# About 拼图维护

普通页面：`/about`。图片、明暗配置写进 Git，部署仍为静态网站，不需要数据库。

## 在本机选择图片

1. 在仓库运行 `npm run dev -- --host 127.0.0.1 --port 4322`。
2. 打开 `http://127.0.0.1:4322/about?edit`，点击人物上的拼图。
3. 选择 PNG / JPEG / WebP 图片（5 MB 以内），设置点亮状态、图片说明，点击保存。
4. 页面会刷新显示结果。保存同时更新 `src/data/about-puzzle.json` 和 `public/images/about/piece-*.webp`；像其他网站修改一样确认、提交、推送后上线。

移除图片会恢复该块白色人物纹理，不删除磁盘上的旧图片，避免误删仍被使用的素材。
编辑接口仅在 Astro 开发服务器中注册，只接受来自本机、同源页面的请求。正式构建不包含编辑面板、编辑脚本或写入接口。

## 手动配置

10 行 × 10 列、100 块，行高和列宽有变化，拼图大小错落。ID 从左上角 `r1-c1` 到右下角 `r10-c10`。
未配置的拼图默认点亮。示例（路径对应 `public/images/about/`）：

```json
{
  "r5-c3": {
    "lit": true,
    "image": "/images/about/my-picture.webp",
    "label": "对我的影响"
  },
  "r8-c7": { "lit": false }
}
```

拼图边界是 SVG 贝塞尔曲线，共用相邻边并以细缝分隔。人物素材提供单个透明轮廓 mask，中心不显示五官；轮廓内填充半透明白色渐变与程序化星尘，不额外叠加头发线条或头发遮罩。下缘消散由外层 CSS 实现，避免多层 SVG 遮罩叠加影响完整人形显示。

人物处于正常文档流，桌面设计宽度为 1800 CSS 像素，小屏时以可用内容宽度为上限。没有固定一屏高度或视口裁切，内容超过一屏时可向下滚动查看完整人物。宽屏下不再使用 `vw` 跟着视口补偿尺寸，浏览器缩放会正常改变人物显示大小；小屏触及限宽时仍会响应式收缩。手机端独立适配为完整构图，保留自然的下缘消散。

返回首页的签名链接固定在左上角。桌面鼠标环境下，仅这个导航控件按浏览器内外窗口宽度比做缩放补偿，页面缩小时仍保持近似的屏幕视觉大小与边距；人物等页面内容保持正常缩放。触屏不做反向补偿，保留正常触屏放大。

`puzzle-motion.ts` 用弹簧回弹实现局部鼠标随动：190 个 SVG 单位以内逐渐衰减，最大位移 5 单位、旋转 1.6 度；悬停块放大约 10%，提升绘制层级，移开平滑还原。CSS 提供更轻的自发浮动；手机触屏不强行触发悬停，编辑模式停用随动，便于选图。减少动态效果设置下停止动画，后台标签暂停 Canvas 和随动。

人物素材：`public/images/about/portrait-stardust.webp`，由现有 `src/assets/me.png` 通过内置 imagegen 编辑生成透明白色头像，再无损转码为 WebP；原头像保持不变。

生成提示：保留卷发女孩的外形、神情、转肩姿势与怀里的小猫；整体转换为珍珠白、银灰细线与细密星尘；透明背景，左右及下边缘逐渐消散为白色颗粒；无橙色、无文字、无框线、无拼图纹路，拼图由代码生成。

## 本次变更文件

- `src/site.config.ts`：隐藏 Projects 入口，Links 改 About，取消 Site Policy 和主题署名配置。
- `src/components/SiteFooter.astro`（新增）、`src/layouts/BaseLayout.astro`：精简页脚，保留 ICP、作者、GitHub 和 RSS。
- `src/pages/terms/`（删除五个模板页面）：移除空的政策占位内容。
- `src/pages/about/index.astro`：独立白色星尘人物页，只保留返回首页的签名链接，支持完整内容滚动与尺寸适配。
- `src/pages/links/index.astro`：旧地址跳转 About。
- `src/components/BaseHead.astro`、`src/components/SiteHeader.astro`：支持浏览器原生跨页面签名位置过渡；不支持的浏览器使用普通页面跳转和入场动画。
- `src/components/background/Stardust.astro`、`Stardust.ts`：加入可选白色粒子，其他页面沿用原配色。
- `src/components/about/PuzzlePortrait.astro`、`puzzle.ts`：100 块 SVG 拼图、曲线缝隙和轻微独立浮动。
- `src/components/about/portrait.ts`：沿人物边缘采样并绘制流动颗粒。
- `src/components/about/puzzle-motion.ts`：局部鼠标跟随、悬停放大和回弹。
- `src/components/about/puzzle-editor.ts`、`src/data/about-puzzle.json`：本地选图和明暗配置。
- `src/integrations/about-puzzle-editor.ts`、`astro.config.ts`：本地开发时的保存接口。
- `public/images/about/portrait-stardust.webp`：透明人物素材。
- 本说明文件：换图方法、素材来源与修改清单。
