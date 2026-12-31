type MarkdownNode = {
  type: string
  children?: MarkdownNode[]
  value?: string
}

type CodeNode = MarkdownNode & { lang?: string | null; meta?: string | null }

const MARKMAP_AUTOLOADER = 'https://cdn.jsdelivr.net/npm/markmap-autoloader@0.18.12/dist/index.js'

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
  includeLoader = false,
): string {
  const title = caption?.trim()
  const label = escapeHtml(title || `思维导图 ${index}`)
  const loader = includeLoader ? `<script defer src="${MARKMAP_AUTOLOADER}"></script>` : ''
  return `<figure class="sb-markmap" aria-label="${label}"><div class="markmap"><script type="text/template">${escapeScriptText(source)}</script></div>${title ? `<figcaption>${escapeHtml(title)}</figcaption>` : ''}</figure>${loader}`
}

export function remarkMarkmap() {
  return (tree: MarkdownNode) => {
    let count = 0
    let loaderAdded = false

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
            value: markmapFigure(code.value ?? '', code.meta, count, !loaderAdded),
          }
          loaderAdded = true
        } else {
          visit(child)
        }
      })
    }

    visit(tree)
  }
}
