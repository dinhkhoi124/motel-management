import { expect, test, vi } from 'vitest'
import { asKind, barText, periodText, step } from './periods'

vi.useFakeTimers({ now: new Date('2027-02-10T05:00:00Z'), toFake: ['Date'] })

test('names of periods', () => {
  expect(['2027-01', '2026-Q4', '2026', '2026-12-05_2027-01-04'].map(periodText)).toEqual([
    'Tháng 1/2027',
    'Quý 4/2026',
    'Năm 2026',
    '05/12/2026 đến 04/01/2027',
  ])
  expect([barText('2026-Q4', false), barText('2026-12', true), barText('2026-12', false)]).toEqual([
    'Quý 4',
    '12',
    'T12',
  ])
})

test('steps never reach the future', () => {
  expect(step('2027-01', 1)).toBe('2027-02')
  expect(step('2027-02', 1)).toBeNull()
  expect(step('2027-Q1', -1)).toBe('2026-Q4')
  expect(step('2027-Q1', 1)).toBeNull()
  expect(step('2026', 1)).toBe('2027')
  expect(step('2026-12-05_2027-01-04', 1)).toBeNull()
})

test('changes the kind and keeps the time', () => {
  expect(asKind('2026-11', 'quarter')).toBe('2026-Q4')
  expect(asKind('2026-Q4', 'month')).toBe('2026-10')
  expect(asKind('2026-Q4', 'year')).toBe('2026')
  expect(asKind('2026', 'month')).toBe('2026-12')
  expect(asKind('2027', 'month')).toBe('2027-02')
  expect(asKind('2026', 'days')).toBe('2027-02-01_2027-02-10')
})
