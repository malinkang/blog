import { appendFile } from 'node:fs/promises'

const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim()
if (apiToken) {
  console.log('Using CLOUDFLARE_API_TOKEN.')
  process.exit(0)
}

const refreshToken = process.env.CLOUDFLARE_OAUTH_REFRESH_TOKEN?.trim()
if (!refreshToken) {
  throw new Error('Set CLOUDFLARE_API_TOKEN or CLOUDFLARE_OAUTH_REFRESH_TOKEN.')
}

const clientId =
  process.env.CLOUDFLARE_CLIENT_ID?.trim() ||
  '54d11594-84e4-41aa-b438-e81b8fa78ee7'
const response = await fetch('https://dash.cloudflare.com/oauth2/token', {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
    client_id: clientId,
  }),
})
const body = await response.json()
if (!response.ok || !body.access_token) {
  throw new Error(
    `Cloudflare OAuth refresh failed (${response.status}): ${body.error_description || body.error || 'no access token'}`,
  )
}

console.log(`::add-mask::${body.access_token}`)
if (process.env.GITHUB_ENV) {
  await appendFile(process.env.GITHUB_ENV, `CLOUDFLARE_API_TOKEN=${body.access_token}\n`)
} else {
  console.log('Set GITHUB_ENV to export the refreshed Cloudflare access token.')
}
console.log('Cloudflare OAuth access token refreshed for this run.')
