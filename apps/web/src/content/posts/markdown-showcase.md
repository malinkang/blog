---
title: 'Markdown 全样式测试'
link: markdown-showcase
description: '用于检查文章页面的 Markdown 排版、GitHub 风格热力图、数据图表，以及音乐、图书、播客与影视嵌入样式。'
pubDate: '2026-12-24T11:00:00+08:00'
ogImage: 'https://images.unsplash.com/photo-1773398348702-500c3d26a6c1?q=80&w=2071&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D'
---

这是一篇用于验收排版与富媒体嵌入能力的测试文章，覆盖常见 Markdown / GFM 写法，以及面向年终总结的 GitHub 风格热力图、区间数据图表，和音乐、图书、播客、影视正文嵌入卡片。

## GitHub 风格热力图（Notion JSON）

热力图直接读取由 Notion 同步生成的 JSON 数据（默认 `/embeds/activity.json`，也支持通过 `src` 指定任意自定义 JSON）。在写年终总结时，可以直接用 `year: 2026` 固定展示全年，或用 `from` / `to` 划定任意起止日期区间，开启 `controls: true` 后还支持在页面上切换年份、自选日期或在格子上直接拖拽划区间。

### 2026 全年综合活跃热力图（支持划区间与年份切换）

```heatmap
title: 2026 全年综合记录热力图
subtitle: 聚合阅读、运动、时间记录、听歌、播客与观影数据
metric: all
year: 2026
theme: github
controls: true
caption: 数据来源 /embeds/activity.json · 支持快捷切换年份、自选起止日期或拖拽格子划选子区间
```

### 2026 微信读书阅读热力图（固定年度区间）

```heatmap
title: 2026 微信读书阅读热力图
metric: reading
year: 2026
theme: spring
```

### 自定义起止区间：2026 下半年跑步热力图

```heatmap
title: 2026 下半年跑步热力图
subtitle: 通过 from / to 写死起止日期，并隐藏顶部控件与统计卡片
metric: running
from: 2026-07-01
to: 2026-12-31
showStats: false
theme: shire
```

## 数据图表（支持区间筛选）

图表直接读取 `/embeds/charts.json`（同样支持自定义 `src` JSON），提供柱状图 `bar`、折线图 `line`、面积图 `area`、横向排行 `hbar` 和环形图 `donut`，并支持按 `year`、`from`、`to`、`range` 划定统计区间。

### 柱状图：2026 月度跑步里程

```chart
type: bar
title: 2026 月度跑步里程
dataset: workout
metric: km
kind: running
year: 2026
groupBy: month
color: spring
controls: true
```

### 面积折线图：2026 体重变化趋势

```chart
type: area
title: 2026 体重变化趋势
dataset: weight
year: 2026
showStats: false
color: shire
```

### 折线图：2026 月均睡眠时长

```chart
type: line
title: 2026 月均睡眠时长
dataset: sleep
metric: hours
year: 2026
groupBy: month
color: blue
```

### 横向条形图：2026 Toggl 时间投入分类 Top 8

```chart
type: hbar
title: 2026 时间投入分类 Top 8
dataset: toggl
year: 2026
limit: 8
color: autumn
```

### 环形图：2026 影音书记录构成

```chart
type: donut
title: 2026 影音书记录构成
dataset: media
year: 2026
```

## 音乐、图书、播客与影视嵌入

文章正文支持直接用 `music`、`book`、`podcast`、`movie`、`tv`、`media` 代码块嵌入 Notion 同步的影音书内容。音乐与播客默认在正文中直接渲染行内 APlayer 播放器，点击即可在文章内直接播放与拖动进度条。

### 嵌入单曲（行内 APlayer 直接播放）

```music
query: 漫步人生路
note: 2026 年通勤路上循环最多的一首老歌，旋律一响整个人就松弛下来。
```

### 嵌入年度歌单（多曲目行内 APlayer 播放列表）

```music
title: 2026 年末循环歌单
year: 2026
limit: 3
```

### 嵌入图书（含阅读时长与进度条）

```book
query: 只是为了好玩
note: 重读 Linus 的自传，开源世界最动人的依然是单纯的好奇心与创造欲。
```

### 嵌入播客单集（行内 APlayer 直接播放）

```podcast
query: 年度亏损复盘
note: 年末复盘投资纪律时听完的一期节目，提醒自己保持耐心、远离追高。
```

### 嵌入电影（含豆瓣评分与短评）

```movie
query: 给阿嬷的情书
note: 2026 年看过最温柔也最催泪的一部电影，平淡日常里藏着沉甸甸的爱。
```

### 2026 年度高分电影网格（自动按年份与评分筛选）

```media
heading: 2026 年度高分电影精选
category: movie
year: 2026
sort: rating
limit: 4
layout: grid
```

### 年度跨品类精选（动态读取 `/embeds/media/all.json`）

```media
heading: 2026 年度书影音播客四选
client: true
layout: grid
items:
  - category: music
    query: 红玫瑰
  - category: book
    query: 猫鱼
  - category: podcast
    query: 东北往事
  - category: tv
    query: 爱情公寓2
```

## 基础文字样式

普通文字可以包含[行内链接](https://thirdshire.com/)、[站内文章](/notion-token/)、自动链接 <https://example.com>、`行内 code`、_斜体_、**加粗**、_**粗斜体**_、~~删除线~~ 和 ~~**带强调的删除线**~~。

也可以使用参考式链接，跳转到[第三夏尔][thirdshire]，或者查看[项目仓库][repo]。

[thirdshire]: https://thirdshire.com/
[repo]: https://github.com/malinkang/blog

## 标题层级

### 三级标题

标题会出现在右侧目录中，点击目录项可以跳转到对应章节。

#### 四级标题

四级标题用于正文内部的进一步分组。当前目录只展示到三级标题。

## 引用

> 这是一级引用，用来测试左侧彩色边框、背景和行距。
>
> 引用可以包含多段文字，也可以继续嵌套。
>
> > 这是嵌套引用。

## 列表

无序列表：

- 第一项，包含一个[链接](https://example.com)。
- 第二项，包含 `inline code`。
  - 二级列表项目。
  - 另一个二级列表项目。
- 第三项。

有序列表：

1. 先确认标题和摘要。
2. 再检查代码块和表格。
3. 最后检查图片、脚注和底部评论。

任务列表：

- [x] 检查页面标题
- [x] 检查目录跳转
- [x] 检查热力图与图表区间筛选
- [x] 检查音乐、图书、播客、影视正文嵌入
- [ ] 检查移动端折叠目录

## 代码

行内代码适合展示 `npm run build`、`const answer = 42` 和 `https://example.com`。

JavaScript：

```js
const posts = [
  { title: '第一篇文章', published: true },
  { title: '第二篇文章', published: false },
]

const publishedPosts = posts.filter((post) => post.published)
console.log(publishedPosts)
```

CSS：

```css
.article-content strong {
  color: var(--sb-strong);
  font-weight: 600;
}
```

JSON：

```json
{
  "title": "Markdown 全样式测试",
  "tags": ["Markdown", "Astro", "Shirebook"],
  "published": true
}
```

Shell：

```bash
pnpm run check
pnpm run build
```

## 表格

| 写法     |             示例              |           用途 |
| :------- | :---------------------------: | -------------: |
| 链接     | `[文字](https://example.com)` |       跳转页面 |
| 加粗     |          `**文字**`           |       强调重点 |
| 行内代码 |         `` `code` ``          |     展示短代码 |
| 删除线   |          `~~文字~~`           | 标记已移除内容 |

## 图片

下面这张图片使用站点自带资源，测试图片宽度、圆角和上下间距。

![Shirebook 印章](/shirebook/seal-ink.webp '站点印章')

### 多图图库

连续的图片会自动排成响应式图库，点击任意图片后可以在大图查看器中切换上一张和下一张。

![Keep 权限设置](/posts/keep2notion/images/permissions1.jpg)
![Keep 自动化操作](/posts/keep2notion/images/action2.jpg)
![Keep 数据库设置](/posts/keep2notion/images/database.jpg)

## 分隔线与脚注

上面是一张图片，下面使用分隔线分开内容。

---

这句话带有脚注[^note]，脚注内容会出现在文章末尾。

[^note]: 这是脚注内容，用来检查脚注链接和底部排版。

## 折叠内容

<details>
<summary>点击展开更多说明</summary>

这里是默认折叠的内容，可以放置补充说明、额外链接或较长的示例。

</details>

## Mermaid 图表

```mermaid
flowchart LR
  A[写 Markdown] --> B[Astro 渲染]
  B --> C[浏览器验收]
```

## Markmap 思维导图

Markmap 代码块会在文章中渲染为可缩放、可拖动的思维导图。

```markmap
# 2027 每周一部电影
## 第一季度：现实与关系
### 社交网络
- 技术、野心与友谊
### 完美的日子
- 日常生活的尊严
### 生之欲
- 重新理解剩余人生
## 第二季度：华语与东亚
### 站台
- 时代变化与个人漂泊
### 大象席地而坐
- 青年绝望与出口
### 分手的决心
- 爱与侦查
## 第三季度：电影史与类型
### 日落大道
- 明星、衰老与好莱坞
### 血色将至
- 资本、信仰与孤独
### 穆赫兰道
- 梦境、身份与好莱坞
## 第四季度：动画与哲学
### 辉夜姬物语
- 自由、成长与牺牲
### 潜行者
- 愿望、信仰与现实
### 困在时间里的父亲
- 衰老与主观时间
```

## 结尾

如果这篇文章中的某一种样式显示异常，就可以根据对应章节快速定位 CSS 问题。
