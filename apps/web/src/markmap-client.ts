const MARKMAP_AUTOLOADER = 'https://cdn.jsdelivr.net/npm/markmap-autoloader@0.18.12/dist/index.js'

type MarkmapAutoLoader = {
  renderAllUnder: (container: ParentNode) => Promise<void>
}

declare global {
  interface Window {
    markmap?: { autoLoader?: MarkmapAutoLoader }
  }
}

let loaderPromise: Promise<MarkmapAutoLoader> | undefined

function loadMarkmap(): Promise<MarkmapAutoLoader> {
  if (window.markmap?.autoLoader?.renderAllUnder) {
    return Promise.resolve(window.markmap.autoLoader)
  }

  if (loaderPromise) return loaderPromise

  loaderPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-markmap-loader]')
    const script = existing ?? document.createElement('script')
    script.dataset.markmapLoader = 'true'
    script.src = MARKMAP_AUTOLOADER
    script.async = true
    script.addEventListener(
      'load',
      () => {
        const autoLoader = window.markmap?.autoLoader
        if (autoLoader?.renderAllUnder) resolve(autoLoader)
        else reject(new Error('Markmap 加载器未初始化'))
      },
      { once: true },
    )
    script.addEventListener('error', () => reject(new Error('Markmap 脚本加载失败')), {
      once: true,
    })
    if (!existing) document.head.append(script)
  })

  return loaderPromise
}

async function renderMarkmaps() {
  const figures = [...document.querySelectorAll<HTMLElement>('[data-markmap]')]
  if (figures.length === 0) return

  try {
    const autoLoader = await loadMarkmap()
    await autoLoader.renderAllUnder(document)
    figures.forEach((figure) => figure.classList.add('is-rendered'))
  } catch (error) {
    console.warn('[shirebook] Markmap unavailable', error)
  }
}

document.addEventListener('astro:page-load', renderMarkmaps)
renderMarkmaps()

export {}
