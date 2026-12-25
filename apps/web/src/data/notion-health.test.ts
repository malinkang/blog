import assert from 'node:assert/strict'
import { test } from 'vite-plus/test'

import {
  averageClock,
  formatClock,
  formatDistance,
  formatHealthDate,
  formatPace,
  formatSleepDuration,
  formatWorkoutDuration,
  groupByMonth,
  readNotionHealth,
  summarizeSleep,
  summarizeWorkouts,
} from './notion-health'

test('reads the generated health snapshot', () => {
  const snapshot = readNotionHealth()
  assert.equal(snapshot.schemaVersion, 1)
  assert.ok(snapshot.workouts.length > 0)
  assert.ok(snapshot.sleep.length > 0)
})

test('formats workout and sleep metrics for Chinese readers', () => {
  assert.equal(formatWorkoutDuration(2580), '43 分钟')
  assert.equal(formatWorkoutDuration(3720), '1 小时 2 分')
  assert.equal(formatSleepDuration(346), '5 小时 46 分')
  assert.equal(formatDistance(5384), '5.38 公里')
  assert.equal(formatDistance(1020600, true), '1,020.6 公里')
  assert.equal(formatPace(469), '7′49″')
  assert.equal(formatClock('2026-12-10T00:08:00.000+00:00'), '08:08')
  assert.deepEqual(formatHealthDate('2026-12-10'), { day: '10', meta: '12 月 · 周四' })
})

test('averages clocks across midnight', () => {
  assert.equal(
    averageClock(['2026-12-16T23:38:00.000+08:00', '2026-12-17T00:22:00.000+08:00']),
    '00:00',
  )
})

test('summarizes workouts and sleep for the page', () => {
  const snapshot = readNotionHealth()
  const workoutSummary = summarizeWorkouts(snapshot.workouts)
  assert.equal(workoutSummary.count, snapshot.workouts.length)
  assert.equal(
    Object.values(workoutSummary.kinds).reduce((total, count) => total + count, 0),
    snapshot.workouts.length,
  )

  const sleepSummary = summarizeSleep(snapshot.sleep)
  assert.equal(sleepSummary.nights, snapshot.sleep.length)
  assert.ok(sleepSummary.averageSleepMinutes > 0)
  assert.ok(sleepSummary.averageEfficiency !== undefined)
})

test('groups records by month in source order', () => {
  const groups = groupByMonth([
    { date: '2026-12-17' },
    { date: '2026-12-10' },
    { date: '2026-11-30' },
  ])
  assert.deepEqual(
    groups.map((group) => [group.key, group.entries.length]),
    [
      ['2026-12', 2],
      ['2026-11', 1],
    ],
  )
})
