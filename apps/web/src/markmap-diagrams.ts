type MarkdownNode = {
  type: string
  children?: MarkdownNode[]
  value?: string
}

type CodeNode = MarkdownNode & { lang?: string | null; meta?: string | null }

function escapeHtml(text: string): string {
  return text.replace(
    /[&<>"]/g,
    (character) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[character] ?? character,
  )
}

function escapeScriptText(text: string): string {
  return text.replace(/<\/script/gi, '<\\/script')
}

export function markmapFigure(
  source: string,
  caption: string | null | undefined,
  index: number,
): string {
  const title = caption?.trim()
  const label = escapeHtml(title || `思维导图 ${index}`)
  const fallback = `<pre class="sb-markmap__fallback" aria-label="思维导图源码">${escapeHtml(source)}</pre>`
  return `<figure class="sb-markmap" aria-label="${label}" data-markmap><div class="markmap"><script type="text/template">${escapeScriptText(source)}</script></div>${fallback}${title ? `<figcaption>${escapeHtml(title)}</figcaption>` : ''}</figure>`
}

export function remarkMarkmap() {
  return (tree: MarkdownNode) => {
    let count = 0

    const visit = (node: MarkdownNode) => {
      node.children?.forEach((child, childIndex) => {
        const code = child as CodeNode
        if (
          code.type === 'code' &&
          ['markmap', 'mindmap'].includes(code.lang ?? '') &&
          node.children
        ) {
          count += 1
          node.children[childIndex] = {
            type: 'html',
            value: markmapFigure(code.value ?? '', code.meta, count),
          }
        } else {
          visit(child)
        }
      })
    }

    visit(tree)
  }
}
