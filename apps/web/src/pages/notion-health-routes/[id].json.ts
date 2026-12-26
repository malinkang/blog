import type { APIRoute } from 'astro'
import { getHealthTripData } from '@/moments/trip-data'
import { readNotionHealth } from '@/data/notion-health'
import healthRoutesData from '../../../../../data/notion-health-routes.json'

const routes = (healthRoutesData as { routes?: Record<string, unknown> }).routes ?? {}

export function getStaticPaths() {
  return Object.keys(routes)
    .filter((id) => Boolean(getHealthTripData(id)))
    .map((id) => ({ params: { id }, props: { id } }))
}

export const GET: APIRoute<{ id: string }> = ({ props }) => {
  const workout = readNotionHealth().workouts.find((item) => item.id === props.id)
  const data = getHealthTripData(props.id)
  if (!workout || !data) return new Response('Not Found', { status: 404 })
  return Response.json(data)
}
