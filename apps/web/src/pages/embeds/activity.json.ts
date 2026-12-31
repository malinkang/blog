import type { APIRoute } from 'astro'
import { buildActivityEmbedData } from '@/embeds/embed-data'

export const GET: APIRoute = () => Response.json(buildActivityEmbedData())
