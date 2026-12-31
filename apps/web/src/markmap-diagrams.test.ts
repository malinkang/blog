import { describe, expect, it } from 'vite-plus/test'

import { markmapFigure, remarkMarkmap } from './markmap-diagrams.ts'

describe('markmap diagrams', () => {
  it('renders a markmap container with a visible fallback source', () => {
    const first = markmapFigure('# Root\n## Child', '思维导图', 1)
    const second = markmapFigure('# Another', null, 2)
    expect(first).toContain('class="markmap"')
    expect(first).toContain('type="text/template"')
    expect(first).toContain('data-markmap')
    expect(first).toContain('sb-markmap__fallback')
    expect(second).not.toContain('markmap-autoloader@0.18.12')
  })

  it('replaces markmap and mindmap fences while preserving other code', () => {
    const tree = {
      type: 'root',
      children: [
        { type: 'code', lang: 'markmap', value: '# Root' },
        { type: 'code', lang: 'ts', value: 'const value = 1' },
        { type: 'code', lang: 'mindmap', value: '# Another' },
      ],
    }
    remarkMarkmap()(tree)
    expect(tree.children.map((node) => node.type)).toEqual(['html', 'code', 'html'])
    expect(tree.children[0]?.value).toContain('class="markmap"')
    expect(tree.children[1]?.value).toBe('const value = 1')
  })
})
