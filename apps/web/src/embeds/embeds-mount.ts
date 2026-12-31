let embedDisposers: Array<() => void> = []

function initializeEmbeds() {
  const targets = document.querySelectorAll<HTMLElement>('[data-sb-embed]:not(.is-mounted)')
  if (!targets.length) return

  import('@/embeds/embeds-client')
    .then(({ mountEmbeds }) => {
      const dispose = mountEmbeds(targets)
      embedDisposers.push(dispose)
    })
    .catch((error) => {
      console.error('Failed to mount article embeds:', error)
    })
}

document.addEventListener('astro:page-load', initializeEmbeds)
document.addEventListener('astro:before-swap', () => {
  for (const dispose of embedDisposers) dispose()
  embedDisposers = []
})
initializeEmbeds()

export {}
