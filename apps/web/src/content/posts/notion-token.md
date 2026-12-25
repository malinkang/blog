---
title: "Notion动态图标使用"
link: notion-token
description: "用动态链接为 Notion 页面生成会自动变化的日期、倒计时和文字图标。"
pubDate: "2025-03-24T09:08:00+08:00"
---

之前为了满足自己的需求做了一个 Notion 的动态图标，最近有朋友刚好有类似的需求，就分享给他了。想着其他人可能有类似的需求，不如写一篇教程。

所谓动态图标，就是在我们设置完成之后，不用修改图标链接，它会自动发生变化。比如将 Notion 图标设置为 `https://notion-icon.malinkang.com/`，每天打开都会自动显示当日日期。

![](https://images.malinkang.com/2025/03/62833609c8c9af5f649a7d31a5b496a1.png)

## 设置日期

`https://notion-icon.malinkang.com/` 默认显示当日日期。也可以在链接后面添加 `?date=2026-01-01` 来设置指定日期，比如：

```text
https://notion-icon.malinkang.com/?date=2026-01-01
```

日期可以按照 `YYYY-MM-DD` 格式填写。

![](https://images.malinkang.com/2025/03/d1b3a59dda64f21a0106582891c996ea.png)

## 设置类型

动态图片支持多种类型，使用方法是在链接后面加上 `?type=类型`。

| 类型 | 示例 |
| --- | --- |
| 天 | `https://notion-icon.malinkang.com/?type=day` |
| 周 | `https://notion-icon.malinkang.com/?type=week` |
| 月 | `https://notion-icon.malinkang.com/?type=month` |
| 年 | `https://notion-icon.malinkang.com/?type=year` |
| 文字 | `https://notion-icon.malinkang.com/?type=text&content=好` |
| 倒计时 | `https://notion-icon.malinkang.com/?type=pass&date=2026-01-01` |

![](https://notion-icon.malinkang.com/?type=day)
![](https://notion-icon.malinkang.com/?type=week)
![](https://notion-icon.malinkang.com/?type=month)
![](https://notion-icon.malinkang.com/?type=year)
![](https://notion-icon.malinkang.com/?type=text&content=%E5%A5%BD)
![](https://notion-icon.malinkang.com/?type=pass&date=2026-01-01)

## 设置颜色

动态图标还支持多种颜色，默认是红色。使用方法是在链接后面添加 `?color=pink`。

![](https://notion-icon.malinkang.com/?type=pass&date=2026-01-01&color=green)
![](https://notion-icon.malinkang.com/?type=pass&date=2026-01-01&color=pink)
![](https://notion-icon.malinkang.com/?type=pass&date=2026-01-01&color=yellow)
![](https://notion-icon.malinkang.com/?type=pass&date=2026-01-01&color=blue)

这个动态图标不仅可以用在 icon 上，也可以用在封面上。下面是我设置成封面的效果：

https://malinkang.notion.site/d34e3250832a4b5fb44054a8b364df2a?v=4b77a5dbe8034da0b99d81d3162e2af7&pvs=74

![](https://images.malinkang.com/2025/03/7e7747862cb9f7bb43d39209450a2777.png)

以上就是教程的全部内容，使用中有什么问题或者建议欢迎留言。
