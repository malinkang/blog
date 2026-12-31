import siteConfig from '../../../site.config.json' with { type: 'json' }
import postImages from './data/post-images.json' with { type: 'json' }

const assetConfig = siteConfig.assets

const POST_ASSET_PREFIX = `${assetConfig.origin}/posts/`
// Articles sit in a 40rem column inside the body's 1rem side padding.
const POST_IMAGE_SIZES = '(min-width: 42rem) 40rem, calc(100vw - 2rem)'
// An image this close to the top is likely the first thing a reader sees.
const ABOVE_THE_FOLD_BLOCKS = 3

/**
 * Gives the R2 images in articles the webp variants from `pnpm posts:variants`,
 * their intrinsic size, and a loading priority based on where they sit.
 */
export function rehypePostImages() {
  return (tree) => {
    const blocks = tree.children.filter((node) => node.type === 'element')
    let isFirstImage = true

    for (const [index, block] of blocks.entries()) {
      for (const image of findImages(block)) {
        const src = image.properties.src

        if (typeof src !== 'string' || !src.startsWith(POST_ASSET_PREFIX)) {
          continue
        }

        const entry = postImages[decodeURIComponent(src.slice(assetConfig.origin.length + 1))]

        if (!entry) continue

        const priority = isFirstImage && index < ABOVE_THE_FOLD_BLOCKS
        isFirstImage = false

        image.properties.width = entry.width
        image.properties.height = entry.height
        image.properties.decoding = 'async'
        image.properties.loading = priority ? 'eager' : 'lazy'

        if (priority) {
          image.properties.fetchpriority = 'high'
        }

        if (entry.variants.length > 0) {
          image.properties.src = `${assetConfig.origin}/${entry.variants.at(-1).key}`
        }

        if (entry.variants.length > 1) {
          image.properties.srcSet = entry.variants
            .map((variant) => `${assetConfig.origin}/${variant.key} ${variant.width}w`)
            .join(', ')
          image.properties.sizes = POST_IMAGE_SIZES
        }
      }
    }

    wrapImageGalleries(tree)
  }
}

function wrapImageGalleries(tree) {
  if (!Array.isArray(tree.children)) return

  const children = tree.children
  const nextChildren = []
  let index = 0
  while (index < children.length) {
    const block = children[index]
    const blockImages = getStandaloneImages(block)
    if (!blockImages) {
      nextChildren.push(block)
      index += 1
      continue
    }

    const run = []
    while (index < children.length) {
      const images = getStandaloneImages(children[index])
      if (!images) break
      run.push(...images)
      index += 1
    }

    if (run.length < 2) {
      nextChildren.push(block)
      continue
    }

    nextChildren.push({
      type: 'element',
      tagName: 'div',
      properties: { className: ['sb-image-gallery'], 'data-image-gallery': true },
      children: run.map((image) => ({
        type: 'element',
        tagName: 'figure',
        properties: { className: ['sb-image-gallery__item'] },
        children: [image],
      })),
    })
  }
  tree.children = nextChildren
}

function getStandaloneImages(node) {
  if (node?.type !== 'element' || node.tagName !== 'p' || !Array.isArray(node.children)) {
    return null
  }

  const images = node.children.filter((child) => child.type === 'element')
  if (images.length === 0 || images.some((child) => !isImageElement(child))) {
    return null
  }

  return node.children.every((child) =>
    child.type === 'text' ? /^\s*$/.test(child.value) : isImageElement(child),
  )
    ? images
    : null
}

function isImageElement(node) {
  if (node?.type !== 'element') return false
  if (node.tagName === 'img') return true
  if (node.tagName !== 'a') return false

  const meaningfulChildren = (node.children ?? []).filter(
    (child) => !(child.type === 'text' && /^\s*$/.test(child.value)),
  )
  return (
    meaningfulChildren.length === 1 &&
    meaningfulChildren[0]?.type === 'element' &&
    meaningfulChildren[0]?.tagName === 'img'
  )
}

function* findImages(node) {
  if (node.type === 'element' && node.tagName === 'img') {
    yield node
  }

  for (const child of node.children ?? []) {
    yield* findImages(child)
  }
}
