import { describe, expect, it } from 'vite-plus/test'

import { rehypePostImages } from './post-images.mjs'

const image = (src: string) => ({
  type: 'element',
  tagName: 'img',
  properties: { src },
  children: [],
})

describe('article image galleries', () => {
  it('groups multiple images that Markdown emits in one paragraph', () => {
    const tree = {
      type: 'root',
      children: [
        {
          type: 'element',
          tagName: 'p',
          properties: {},
          children: [image('/one.jpg'), { type: 'text', value: '\n' }, image('/two.jpg')],
        },
      ],
    }

    rehypePostImages()(tree)

    const first = tree.children[0] as { properties?: { className?: unknown }; children?: unknown[] }
    expect(first.properties?.className).toEqual(['sb-image-gallery'])
    expect(first.children).toHaveLength(2)
  })

  it('does not turn a single image into a gallery', () => {
    const tree = {
      type: 'root',
      children: [
        {
          type: 'element',
          tagName: 'p',
          properties: {},
          children: [image('/one.jpg')],
        },
      ],
    }

    rehypePostImages()(tree)

    expect(tree.children[0]?.tagName).toBe('p')
  })
})
