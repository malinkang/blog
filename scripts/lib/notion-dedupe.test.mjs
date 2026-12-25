import assert from 'node:assert/strict'
import { test } from 'vite-plus/test'

import {
  classifyDoubanMedia,
  doubanSubjectId,
  selectCanonicalDoubanPages,
} from './notion-dedupe.mjs'

const page = (id, created = '2025-12-01T00:00:00.000Z') => ({
  id,
  created_time: created,
})

const record = (id, overrides = {}) => ({
  page: page(id),
  category: '读书',
  title: '撒哈拉的故事',
  date: '2024-01-17',
  status: '读过',
  subjectId: 'douban:35815898',
  isbn: '9787533936503',
  hasCover: true,
  rating: 5,
  shortReview: '自由洒脱',
  description: '内容简介',
  hasRelations: true,
  ...overrides,
})

test('extracts subject IDs from book, movie and stage links', () => {
  assert.equal(doubanSubjectId('https://book.douban.com/subject/35815898/'), 'douban:35815898')
  assert.equal(doubanSubjectId('https://movie.douban.com/subject/2156528/'), 'douban:2156528')
  assert.equal(
    doubanSubjectId('https://www.douban.com/location/drama/36971153/'),
    'douban:36971153',
  )
  assert.equal(doubanSubjectId('https://app.notion.com/p/example'), undefined)
})

test('prefers the explicit Notion media type over tags', () => {
  assert.equal(
    classifyDoubanMedia({
      databaseCategory: '电影',
      mediaTypeValues: ['movie'],
      tagValues: ['第22届中国电视剧飞天奖获奖名单'],
    }),
    '电影',
  )
  assert.equal(
    classifyDoubanMedia({
      databaseCategory: '电影',
      mediaTypeValues: ['tv'],
      tagValues: ['豆瓣高分电视剧榜'],
    }),
    '电视剧',
  )
  assert.equal(
    classifyDoubanMedia({
      databaseCategory: '电影',
      mediaTypeValues: [],
      tagValues: ['高分经典美剧榜'],
    }),
    '电影',
  )
  assert.equal(
    classifyDoubanMedia({
      databaseCategory: '电影',
      mediaTypeValues: [],
      tagValues: ['电视剧'],
    }),
    '电视剧',
  )
})

test('keeps every edition with its own Douban subject and removes copies', () => {
  const records = [
    record('canonical-1'),
    record('copy-1', {
      subjectId: undefined,
      isbn: '',
      hasCover: false,
      rating: null,
      shortReview: '',
      description: '另一段简介',
      hasRelations: false,
      page: page('copy-1', '2026-11-17T00:00:00.000Z'),
    }),
    record('canonical-2', {
      date: '2022-07-05',
      status: '想读',
      subjectId: 'douban:3604517',
      isbn: '9787544253994',
    }),
    record('copy-2', {
      date: '2022-07-05',
      status: '想读',
      subjectId: undefined,
      isbn: '',
      hasCover: false,
      rating: null,
      shortReview: '',
      description: '',
      hasRelations: false,
      page: page('copy-2', '2026-11-17T00:00:00.000Z'),
    }),
  ]
  assert.deepEqual(
    selectCanonicalDoubanPages(records).map((item) => item.id),
    ['canonical-1', 'canonical-2'],
  )
})

test('keeps multiple strong editions in the same context', () => {
  const records = [
    record('edition-1', { subjectId: 'douban:3904560' }),
    record('edition-2', {
      subjectId: 'douban:4718246',
      isbn: '9787020000000',
    }),
  ]
  assert.deepEqual(
    selectCanonicalDoubanPages(records).map((item) => item.id),
    ['edition-1', 'edition-2'],
  )
})

test('collapses weak duplicates when no canonical record exists', () => {
  const records = [
    record('weak-1', {
      subjectId: undefined,
      isbn: '',
      hasCover: false,
      rating: null,
      shortReview: '',
      description: '同一段简介',
      hasRelations: false,
      page: page('weak-1', '2026-11-08T00:00:00.000Z'),
    }),
    record('weak-2', {
      subjectId: undefined,
      isbn: '',
      hasCover: false,
      rating: null,
      shortReview: '',
      description: '同一段简介',
      hasRelations: false,
      page: page('weak-2', '2026-11-09T00:00:00.000Z'),
    }),
  ]
  assert.deepEqual(
    selectCanonicalDoubanPages(records).map((item) => item.id),
    ['weak-1'],
  )
})
