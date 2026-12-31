import type { APIRoute } from 'astro'
import { buildChartsEmbedData } from '@/embeds/embed-data'

export const GET: APIRoute = () => Response.json(buildChartsEmbedData())
