---
title: "Markdown 全样式测试"
link: markdown-showcase
description: "用于检查文章页面的 Markdown 排版、链接、代码、列表、表格和图片样式。"
pubDate: "2026-12-24T11:00:00+08:00"
ogImage: "https://images.unsplash.com/photo-1773398348702-500c3d26a6c1?q=80&w=2071&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D"
---

这是一篇用于验收排版的测试文章，下面覆盖常见的 Markdown 和 GFM 写法。

## 基础文字样式

普通文字可以包含[行内链接](https://thirdshire.com/)、[站内文章](/notion-token/)、自动链接 <https://example.com>、`行内 code`、*斜体*、**加粗**、***粗斜体***、~~删除线~~ 和 ~~**带强调的删除线**~~。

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

| 写法 | 示例 | 用途 |
| :--- | :---: | ---: |
| 链接 | `[文字](https://example.com)` | 跳转页面 |
| 加粗 | `**文字**` | 强调重点 |
| 行内代码 | `` `code` `` | 展示短代码 |
| 删除线 | `~~文字~~` | 标记已移除内容 |

## 图片

下面这张图片使用站点自带资源，测试图片宽度、圆角和上下间距。

![Shirebook 印章](/shirebook/seal-ink.webp "站点印章")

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

## 结尾

如果这篇文章中的某一种样式显示异常，就可以根据对应章节快速定位 CSS 问题。
