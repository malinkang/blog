import { describe, expect, test } from 'vite-plus/test'
import {
  getArchiveMonthKeysForDateKeys,
  mergeCalendarDateKeys,
  mergeCalendarTimeline,
} from './calendar-dates.ts'

describe('calendar dates', () => {
  test('merges and orders Moment dates with synced Notion entry dates', () => {
    expect(
      mergeCalendarDateKeys(
        ['2026-11-16', '2026-11-15'],
        [{ date: '2026-11-15' }, { date: '2026-11-17' }],
      ),
    ).toEqual(['2026-11-15', '2026-11-16', '2026-11-17'])
  })

  test('keeps the calendar months continuous between its first and last dates', () => {
    expect(getArchiveMonthKeysForDateKeys(['2025-12-20', '2026-02-01'])).toEqual([
      '2025-12',
      '2026-01',
      '2026-02',
    ])
  })

  test('merges a day timeline in chronological order', () => {
    const timeline = mergeCalendarTimeline(
      [{ id: 'moment', occurredAt: '2026-11-16T12:00:00+08:00' }],
      [
        { id: 'reading', date: '2026-11-16', timestamp: '2026-11-16T23:00:00+08:00' },
        { id: 'workout', date: '2026-11-16', timestamp: '2026-11-16T07:30:00+08:00' },
      ],
    )

    expect(timeline.map((item) => `${item.kind}:${item.value.id}`)).toEqual([
      'notion:workout',
      'moment:moment',
      'notion:reading',
    ])
  })
})
