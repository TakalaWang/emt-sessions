import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isDate, runs, schedule } from './schedule.ts'

const s = (start: string, end: string | null, dates: string[] | null = null) =>
  schedule({ start_date: start, end_date: end, class_dates: dates ? dates.join(',') : null })

test('schedule 從上課日算天數與班別', () => {
  // 一日：週六是假日班，週二是平日班
  assert.deepEqual([s('2027-01-09', null).days, s('2027-01-09', null).when], [1, 'weekend'])
  assert.deepEqual([s('2027-01-12', '2027-01-12').days, s('2027-01-12', '2027-01-12').when], [1, 'weekday'])
  // 三個週末共六天：假日班
  const weekend = s('2027-01-09', '2027-01-24', ['2027-01-09', '2027-01-10', '2027-01-16', '2027-01-17', '2027-01-23', '2027-01-24'])
  assert.deepEqual([weekend.days, weekend.when, weekend.multi], [6, 'weekend', true])
  // 週一到週日連續七天：集中班
  const week = ['18', '19', '20', '21', '22', '23', '24'].map((d) => `2027-01-${d}`)
  assert.deepEqual([s(week[0], week[6], week).days, s(week[0], week[6], week).when], [7, 'intensive'])
  // 不連續的平日：平日班；平日假日混著又不連續：不標
  assert.equal(s('2027-01-12', '2027-01-21', ['2027-01-12', '2027-01-14', '2027-01-21']).when, 'weekday')
  assert.equal(s('2027-01-12', '2027-01-23', ['2027-01-12', '2027-01-23']).when, null)
  // 只知道起訖日：知道是多日，其他不猜
  assert.deepEqual(s('2027-01-09', '2027-01-24'), { dates: null, days: null, when: null, dayType: null, multi: true })
  // 連續三個平日：班別是集中班，但也算開在平日（複訓只看這個）
  const three = s('2027-01-11', '2027-01-13', ['2027-01-11', '2027-01-12', '2027-01-13'])
  assert.deepEqual([three.when, three.dayType, week.length && s(week[0], week[6], week).dayType], ['intensive', 'weekday', null])
})

test('初訓只收到開始日時當成多日班，不標一日班', () => {
  assert.deepEqual(schedule({ start_date: '2027-03-06', end_date: null, class_dates: null, category: 'training' }), { dates: null, days: null, when: null, dayType: null, multi: true })
  assert.equal(schedule({ start_date: '2027-03-06', end_date: null, class_dates: null, category: 'continuing' }).days, 1)
})

test('不存在的日期不採用，也不會讓判斷丟例外', () => {
  assert.deepEqual(['2027-02-28', '2027-02-30', '2027-13-01', '1/3'].map(isDate), [true, false, false, false])
  assert.equal(s('2027-02-27', '2027-02-30', ['2027-02-27', '2027-02-30']).days, 2)
})

test('runs 把連續的日子併成一段，跨月也算連續', () => {
  assert.deepEqual(runs(['2027-01-30', '2027-01-31', '2027-02-01', '2027-02-06']), [['2027-01-30', '2027-02-01'], ['2027-02-06', '2027-02-06']])
})
