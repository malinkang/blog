import type { APIRoute, GetStaticPaths } from 'astro'
import { buildMediaCategoryPayload } from '@/embeds/embed-data'

const CATEGORIES = ['music', 'book', 'podcast', 'video', 'all'] as const
type RouteCategory = (typeof CATEGORIES)[number]

export const getStaticPaths: GetStaticPaths = () =>
  CATEGORIES.map((category) => ({ params: { category } }))

export const GET: APIRoute = ({ params }) => {
  const category = (params.category ?? 'all') as RouteCategory
  return Response.json(buildMediaCategoryPayload(category))
}
