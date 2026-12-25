type DatedRecord = {
  dateKey: string
}

type DatedEntry = {
  date: string
}

type TimelineMoment = {
  occurredAt: string
}

type TimelineEntry = {
  date: string
  timestamp?: string
}

export type CalendarTimelineItem<MomentType, EntryType> =
  | { kind: 'moment'; value: MomentType; timestamp: string }
  | { kind: 'notion'; value: EntryType; timestamp: string }

function isDateKey(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value)
}

export function mergeCalendarDateKeys(
  momentDateKeys: readonly string[],
  notionEntries: readonly DatedEntry[],
) {
  return [...new Set([...momentDateKeys, ...notionEntries.map((entry) => entry.date)])]
    .filter(isDateKey)
    .toSorted()
}

export function getArchiveMonthKeysForDateKeys(dateKeys: readonly string[]) {
  const activeDates = [...new Set(dateKeys)].filter(isDateKey).toSorted()

  if (activeDates.length === 0) {
    return []
  }

  const [startYear, startMonth] = parseMonthKey(activeDates[0]!)
  const [endYear, endMonth] = parseMonthKey(activeDates.at(-1)!)
  const months = []
  let year = startYear
  let month = startMonth

  while (year < endYear || (year === endYear && month <= endMonth)) {
    months.push(`${year}-${String(month).padStart(2, '0')}`)
    month += 1

    if (month === 13) {
      month = 1
      year += 1
    }
  }

  return months
}

export function getArchiveMonthKeysFromRecords(records: readonly DatedRecord[]) {
  return getArchiveMonthKeysForDateKeys(records.map((record) => record.dateKey))
}

export function mergeCalendarTimeline<
  MomentType extends TimelineMoment,
  EntryType extends TimelineEntry,
>(
  moments: readonly MomentType[],
  entries: readonly EntryType[],
): Array<CalendarTimelineItem<MomentType, EntryType>> {
  return [
    ...moments.map((value) => ({
      kind: 'moment' as const,
      timestamp: value.occurredAt,
      value,
    })),
    ...entries.map((value) => ({
      kind: 'notion' as const,
      timestamp: value.timestamp || `${value.date}T00:00:00.000Z`,
      value,
    })),
  ].toSorted((first, second) => {
    const firstTime = Date.parse(first.timestamp)
    const secondTime = Date.parse(second.timestamp)
    const firstOrder = Number.isNaN(firstTime) ? 0 : firstTime
    const secondOrder = Number.isNaN(secondTime) ? 0 : secondTime

    if (firstOrder !== secondOrder) {
      return firstOrder - secondOrder
    }

    if (first.kind !== second.kind) {
      return first.kind === 'moment' ? -1 : 1
    }

    return 0
  })
}

function parseMonthKey(key: string) {
  return [Number.parseInt(key.slice(0, 4), 10), Number.parseInt(key.slice(5, 7), 10)] as const
}
