import type { APIRoute } from 'astro'
import { getGlobalPlaylistTracks } from '@/playlist'

export const GET: APIRoute = () => Response.json(getGlobalPlaylistTracks('podcast'))
