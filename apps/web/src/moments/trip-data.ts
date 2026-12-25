import { createHash } from 'node:crypto'
import {
  createYearPalette,
  getRideSummary,
  getTripSummary,
  getWeatherKey,
  shapeTripData,
  type DayWeather,
  type RideSummary,
  type TripData,
} from '@hyoban/trip-map'
import { tripVideoMusic } from '@/data/music'
import { readNotionHealth, type WorkoutKind } from '@/data/notion-health'
import tripWeather from '@/data/trip-weather.json'
import healthRoutesData from '../../../../data/notion-health-routes.json'
import {
  getMapYears,
  getMomentPath,
  getMapMoments,
  getLooseRideTrips,
  getMomentTripOdometer,
  getTripCheckinPlaces,
  getTrips,
  isLived,
  type MomentTrip,
} from '@/moments'
import { takeBilibiliVideo } from '@/moments/bilibili'
import { getTripCovers, getTripImages } from '@/moments/trip-images'
import { tripMapMessages } from '@/trip-map'

// What the trip player needs for one trip. The map page inlines it for the trip it
// opens on and fetches /trip/<id>/data.json for the others.

export { getTripSummary }

let tripSummaries: Promise<{ json: string; path: string }> | undefined

const HEALTH_ROUTE_COLORS: Record<WorkoutKind, string> = {
  running: '#f97316',
  walking: '#22c55e',
  cycling: '#3b82f6',
  other: '#8b5cf6',
}

type HealthRouteRecord = {
  key?: string
  pointCount?: number
  segments?: unknown
}

const healthRoutes =
  (healthRoutesData as { routes?: Record<string, HealthRouteRecord> }).routes ?? {}

function isCoordinate(value: unknown): value is [number, number] {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    typeof value[0] === 'number' &&
    typeof value[1] === 'number' &&
    Number.isFinite(value[0]) &&
    Number.isFinite(value[1]) &&
    value[0] >= -180 &&
    value[0] <= 180 &&
    value[1] >= -90 &&
    value[1] <= 90
  )
}

function healthRideSegments(record: HealthRouteRecord | undefined): RideSummary['segments'] {
  if (!Array.isArray(record?.segments)) return []

  return record.segments.flatMap((segment) => {
    if (!Array.isArray(segment) || segment.length < 2 || !segment.every(isCoordinate)) return []
    return [
      {
        line: segment.map(([longitude, latitude]) => [longitude, latitude] as [number, number]),
        straight: false,
      },
    ]
  })
}

export function getHealthRideSummaries(): RideSummary[] {
  const workouts = new Map(readNotionHealth().workouts.map((workout) => [workout.id, workout]))

  return Object.entries(healthRoutes)
    .flatMap(([workoutId, record]) => {
      const workout = workouts.get(workoutId)
      const segments = healthRideSegments(record)
      if (!workout || segments.length === 0) return []

      return [
        {
          id: `health:${workoutId}`,
          start: workout.date,
          end: workout.date,
          color: HEALTH_ROUTE_COLORS[workout.kind] ?? HEALTH_ROUTE_COLORS.other,
          segments,
        },
      ]
    })
    .sort(
      (first, second) =>
        second.start.localeCompare(first.start) || first.id.localeCompare(second.id),
    )
}

/**
 * Every trip's route and title, newest first, and the rides no trip draws, for the map's
 * overview: one file the map and trip pages share, named by its content so it's cached for
 * good (public/_headers).
 */
export function getTripSummaries() {
  tripSummaries ??= getMapMoments().then((moments) => {
    const trips = getTrips(moments).toSorted((first, second) =>
      second.start.localeCompare(first.start),
    )
    // Each route in its year's colour, as the legend and the places have it.
    const yearColor = createYearPalette(getMapYears(moments))
    const rides = [
      ...getLooseRideTrips(moments)
        .toReversed()
        .map((ride) => ({
          ...getRideSummary(ride),
          color: yearColor(Number.parseInt(ride.end.slice(0, 4), 10)),
        })),
      ...getHealthRideSummaries(),
    ].toSorted(
      (first, second) =>
        second.start.localeCompare(first.start) || first.id.localeCompare(second.id),
    )
    const json = JSON.stringify({
      // Each in the year it arrived in.
      rides,
      trips: trips.map((trip) => {
        const summary = getTripSummary(trip)
        // The places kept beside its route while it's open: its Moments', and its check-ins'
        // too, as the app keeps them.
        return {
          ...summary,
          color: yearColor(Number.parseInt(trip.start.slice(0, 4), 10)),
          places: [...new Set([...(summary.places ?? []), ...getTripCheckinPlaces(trip)])],
        }
      }),
    })
    const hash = createHash('sha256').update(json).digest('hex').slice(0, 12)

    return { json, path: `/trip/summaries/${hash}.json` }
  })

  return tripSummaries
}

export function getTripData(trip: MomentTrip): TripData {
  const odometer = getMomentTripOdometer(trip)

  return shapeTripData(trip, {
    covers: getTripCovers(trip),
    describeStop: (stop) => ({
      ...getStopWords(stop.text),
      anchor: getStopAnchor(stop.id),
      // Its day in the calendar; a planned one has none there.
      href: isLived(stop) ? getMomentPath(stop.dateKey) : undefined,
      images: getTripImages(stop.media),
      time: stop.occurredLabel,
    }),
    messages: tripMapMessages,
    music: getTripMusic(trip),
    ...(odometer
      ? {
          charging: (dateKey: string) => {
            const charges = odometer.charges.filter((charge) =>
              charge.startedAt.startsWith(dateKey),
            )
            return charges.length > 0
              ? {
                  count: charges.length,
                  energyKwh: charges.reduce((total, charge) => total + charge.energyWh, 0) / 1000,
                }
              : undefined
          },
          driving: (dateKey: string) => {
            const day = odometer.days.get(dateKey)
            return (
              day && {
                distanceKm: day.distanceMeters / 1000,
                hours: (day.durationSeconds ?? 0) / 3600,
              }
            )
          },
        }
      : {}),
    weather: (dateKey, place) =>
      (tripWeather as Record<string, DayWeather>)[getWeatherKey(dateKey, place)],
  })
}

type MomentTripLink = Readonly<{ anchor: string; id: string; title: string }>

let momentTrips: Promise<Map<string, MomentTripLink>> | undefined

/** Each Moment that's a stop of a trip, by its id: the trip's id and title, and its card's anchor. */
export function getMomentTrips() {
  momentTrips ??= getMapMoments().then(
    (moments) =>
      new Map(
        getTrips(moments).flatMap((trip) =>
          trip.stops.map((stop) => [
            stop.id,
            { anchor: getStopAnchor(stop.id), id: trip.id, title: trip.title },
          ]),
        ),
      ),
  )
  return momentTrips
}

/** What opens a trip on this Moment's card, in its address: the Moment's id, its uid. */
export function getStopAnchor(momentId: string) {
  return momentId
}

function getTripMusic(trip: { id: string; music?: string }) {
  if (!trip.music) {
    return undefined
  }

  const track = tripVideoMusic.find((item) => item.id === trip.music)

  if (!track) {
    throw new Error(`Unknown music "${trip.music}" in trip "${trip.id}".`)
  }

  return track.src
}

/** A stop's words, with a Bilibili video it links to taken out to play on its card. */
function getStopWords(text: string) {
  const words = takeBilibiliVideo(text, { autoplay: true })
  return { text: getPlainText(words.text), ...(words.video ? { video: words.video } : {}) }
}

function getPlainText(text: string) {
  return text
    .split('\n')
    .map((line) =>
      line
        .replaceAll(/\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replaceAll(/^[#>\s-]+|[*_`]/g, '')
        .trim(),
    )
    .filter(Boolean)
    .join('\n')
}
