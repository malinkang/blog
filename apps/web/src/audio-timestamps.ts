type TimestampLrc = {
  current?: Array<[number, string]>
  update?: (...args: unknown[]) => unknown
  switch?: (index: number) => unknown
}

type TimestampPlayer = {
  container?: HTMLElement
  audio?: HTMLAudioElement
  lrc?: TimestampLrc
}

function formatTimestamp(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  const remainder = Math.floor(seconds % 60)
  return `${minutes}:${String(remainder).padStart(2, '0')}`
}

export function bindAudioTimestampSeeking(player: TimestampPlayer) {
  const lrc = player.lrc
  const container = player.container
  if (!lrc || !container) return

  const bindLines = () => {
    const lines = [...container.querySelectorAll<HTMLParagraphElement>('.aplayer-lrc p')]
    lines.forEach((line, index) => {
      if (line.dataset.timestampBound === 'true') return
      const timestamp = lrc.current?.[index]?.[0]
      if (typeof timestamp !== 'number' || !Number.isFinite(timestamp)) return

      line.dataset.timestampBound = 'true'
      line.tabIndex = 0
      line.setAttribute('role', 'button')
      line.setAttribute('aria-label', `跳转到 ${formatTimestamp(timestamp)}`)
      const seek = () => {
        if (player.audio) player.audio.currentTime = timestamp
      }
      line.addEventListener('click', seek)
      line.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return
        event.preventDefault()
        seek()
      })
    })
  }

  if (lrc.update) {
    const originalUpdate = lrc.update.bind(lrc)
    lrc.update = (...args) => {
      const result = originalUpdate(...args)
      bindLines()
      return result
    }
  }
  if (lrc.switch) {
    const originalSwitch = lrc.switch.bind(lrc)
    lrc.switch = (index) => {
      const result = originalSwitch(index)
      queueMicrotask(bindLines)
      return result
    }
  }
  bindLines()
}
