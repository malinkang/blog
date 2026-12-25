const NOTION_S3_HOST = 'prod-files-secure.s3.us-west-2.amazonaws.com'
const NOTION_CDN_PREFIX = 'https://app.notion.com/signed/'

export function notionPlaybackUrl(rawUrl: string, pageId: string) {
  try {
    const source = new URL(rawUrl)
    if (source.hostname !== NOTION_S3_HOST || !pageId) return rawUrl
    const [spaceId, attachmentId, ...nameParts] = source.pathname.split('/').filter(Boolean).map(decodeURIComponent)
    const name = nameParts.join('/')
    if (!spaceId || !attachmentId || !name) return rawUrl
    const encodedName = encodeURIComponent(name)
    return `${NOTION_CDN_PREFIX}attachment%3A${encodeURIComponent(attachmentId)}%3A${encodedName}?id=${encodeURIComponent(pageId)}&table=block&spaceId=${encodeURIComponent(spaceId)}&name=${encodedName}&cache=v2&imgBuildSrc=downloadUrlActions`
  } catch {
    return rawUrl
  }
}

export function isNotionPlaybackUrl(url: string) {
  return url.startsWith(NOTION_CDN_PREFIX)
}
