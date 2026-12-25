import assert from 'node:assert/strict'
import { test } from 'vite-plus/test'

import {
  classifyWorkoutKind,
  normalizeHealthSnapshot,
  normalizeSleep,
  normalizeWorkout,
  normalizeWeight,
  parseRoute,
} from './notion-health.mjs'

const workoutPage = {
  id: 'workout-1',
  url: 'https://www.notion.so/workout-1',
  properties: {
    标题: { type: 'title', title: [{ plain_text: '室内跑步' }] },
    开始时间: { type: 'date', date: { start: '2026-12-10T00:08:00.000+00:00' } },
    结束时间: { type: 'date', date: { start: '2026-12-10T00:51:00.000+00:00' } },
    运动时长: { type: 'formula', formula: { type: 'number', number: 2580 } },
    距离: { type: 'number', number: 5384 },
    平均配速: { type: 'number', number: 469 },
    平均心率: { type: 'number', number: 139 },
    最大心率: { type: 'number', number: 148 },
    消耗热量: { type: 'number', number: 359 },
    运动类型: {
      type: 'relation',
      relation: [{ id: 'specific' }, { id: 'running' }],
    },
  },
}

const sleepPage = {
  id: 'sleep-1',
  url: 'https://www.notion.so/sleep-1',
  properties: {
    名称: { type: 'title', title: [{ plain_text: '2026-12-17' }] },
    日期: { type: 'date', date: { start: '2026-12-17' } },
    睡眠时间: {
      type: 'date',
      date: {
        start: '2026-12-16T23:38:00.000+08:00',
        end: '2026-12-17T06:45:00.000+08:00',
      },
    },
    睡眠时长: { type: 'number', number: 346 },
    '睡眠时长（分钟）': { type: 'number', number: 346 },
    '卧床时长（分钟）': { type: 'number', number: 427 },
    浅睡比例: { type: 'formula', formula: { type: 'number', number: 0.6009 } },
    深睡比例: { type: 'formula', formula: { type: 'number', number: 0.1103 } },
    快速眼动睡眠比例: { type: 'formula', formula: { type: 'number', number: 0.1033 } },
    清醒次数: { type: 'formula', formula: { type: 'number', number: 13 } },
  },
}

test('classifies running, walking, cycling and remaining workouts', () => {
  assert.equal(classifyWorkoutKind(['室内跑步', '跑步']), 'running')
  assert.equal(classifyWorkoutKind(['跑后拉伸']), 'running')
  assert.equal(classifyWorkoutKind(['户外行走', '步行']), 'walking')
  assert.equal(classifyWorkoutKind(['爬楼梯']), 'walking')
  assert.equal(classifyWorkoutKind(['户外单车', '骑行']), 'cycling')
  assert.equal(classifyWorkoutKind(['椭圆机']), 'other')
})

test('normalizes a workout in Asia/Shanghai time', () => {
  const workout = normalizeWorkout(
    workoutPage,
    new Map([
      ['specific', '室内跑步'],
      ['running', '跑步'],
    ]),
    'Asia/Shanghai',
  )

  assert.deepEqual(workout, {
    id: 'workout-1',
    date: '2026-12-10',
    start: '2026-12-10T00:08:00.000+00:00',
    end: '2026-12-10T00:51:00.000+00:00',
    title: '室内跑步',
    type: '室内跑步',
    category: '跑步',
    kind: 'running',
    durationSeconds: 2580,
    distanceMeters: 5384,
    averagePaceSeconds: 469,
    averageHeartRate: 139,
    maxHeartRate: 148,
    calories: 359,
    notionUrl: 'https://www.notion.so/workout-1',
  })
})

test('derives awake sleep ratio and sorts snapshots newest first', () => {
  const night = normalizeSleep(sleepPage, 'Asia/Shanghai')
  assert.equal(night.lightRatio, 0.6009)
  assert.equal(night.deepRatio, 0.1103)
  assert.equal(night.remRatio, 0.1033)
  assert.equal(night.awakeRatio, 0.1855)
  assert.equal(night.sleepMinutes, 346)

  const snapshot = normalizeHealthSnapshot({
    workouts: [
      { ...workoutPage, id: 'older', date: '2026-12-09', start: '2026-12-09T00:00:00Z' },
      { ...workoutPage, id: 'newer', date: '2026-12-10', start: '2026-12-10T00:00:00Z' },
    ],
    sleep: [night],
    timezone: 'Asia/Shanghai',
  })
  assert.deepEqual(
    snapshot.workouts.map((workout) => workout.id),
    ['newer', 'older'],
  )
  assert.equal(snapshot.sleep.length, 1)
})

test('preserves the local measurement day and unit', () => {
  const record = normalizeWeight(
    {
      id: 'sample',
      properties: {
        时间: { type: 'date', date: { start: '2026-01-02T18:30:00Z' } },
        重量: { type: 'number', number: 62.5 },
        单位: { type: 'rich_text', rich_text: [{ plain_text: '公斤' }] },
      },
    },
    'Asia/Shanghai',
  )
  assert.equal(record.date, '2026-01-03')
  assert.equal(record.value, 62.5)
  assert.equal(record.unit, '公斤')
})

test('keeps GPX segments separate and ignores isolated points', () => {
  const segment = '<trkseg><trkpt lat="32" lon="110"/><trkpt lon="111" lat="31"/></trkseg>'
  const routes = parseRoute(segment + '<trkseg><trkpt lat="32" lon="110"/></trkseg>' + segment)
  assert.deepEqual(routes, [
    [
      [110, 32],
      [111, 31],
    ],
    [
      [110, 32],
      [111, 31],
    ],
  ])
})
