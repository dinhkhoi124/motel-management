import {
  type BillInput,
  calculateBill,
  line,
  livedIn,
  totalUp,
  type Usage,
} from '../src/modules/billing/bill'

// The expected amounts were calculated by hand.

const usage = (change: Partial<Usage> = {}): Usage => ({
  prices: { electricity: 3500, water: 15_000, trash: 30_000, internet: 50_000 },
  charges: [],
  from: { electricity: 1240, water: 80 },
  to: { electricity: 1326, water: 87, electricityUsed: null, waterUsed: null },
  ...change,
})
const input = (change: Partial<BillInput> = {}): BillInput => ({
  month: '2026-12',
  startedOn: '2026-01-10',
  endedOn: null,
  terms: [{ startsOn: '2026-01-10', rent: 2_500_000 }],
  usage: usage(),
  rentBefore: 2_500_000,
  credit: 0,
  ...change,
})
const amounts = (change: Partial<BillInput> = {}) => {
  const { lines, total } = calculateBill(input(change))
  expect(lines.reduce((sum, { amount }) => sum + amount, 0)).toBe(total)
  return [...lines.map(({ kind, amount }) => `${kind} ${amount}`), `total ${total}`]
}

test('a full month', () => {
  expect(calculateBill(input())).toEqual({
    total: 2_986_000,
    lines: [
      line({ kind: 'rent', amount: 2_500_000 }),
      line({ kind: 'electricity', from: 1240, to: 1326, quantity: 86, unitPrice: 3500, amount: 301_000 }),
      line({ kind: 'water', from: 80, to: 87, quantity: 7, unitPrice: 15_000, amount: 105_000 }),
      line({ kind: 'trash', amount: 30_000 }),
      line({ kind: 'internet', amount: 50_000 }),
    ],
  })
})

test('what only this tenant pays is added like the other monthly amounts', () => {
  const charges = [
    { label: 'Gửi xe', amount: 100_000 },
    { label: 'Máy giặt', amount: 50_000 },
  ]
  const { lines, total } = calculateBill(input({ usage: usage({ charges }) }))
  expect(lines.slice(5)).toMatchObject(charges.map((charge) => ({ kind: 'service', ...charge })))
  expect(total).toBe(2_986_000 + 150_000)
})

test('the first bill holds the rent by the day, the day of arrival included, and nothing else', () => {
  expect(amounts({ startedOn: '2026-12-16', usage: null, rentBefore: 0 })).toEqual([
    'rent 1290323',
    'rounding -323',
    'total 1290000',
  ])
})

test('the last bill holds what was used, and the rent for the days after the tenant left', () => {
  const left = { month: '2027-01', endedOn: '2026-12-10' }
  expect(amounts(left)).toEqual([
    'electricity 301000',
    'water 105000',
    'trash 30000',
    'internet 50000',
    'refund -1693548',
    'rounding -452',
    'total -1208000',
  ])
  const { lines } = calculateBill(input(left))
  expect(lines[4]).toMatchObject({ quantity: 21, outOf: 31, unitPrice: 2_500_000 })
  // The whole month was lived in, or its bill knew already that the tenant would leave.
  expect(amounts({ ...left, endedOn: '2026-12-31' }).at(-1)).toBe('total 486000')
  expect(amounts({ ...left, rentBefore: 806_452 }).at(-1)).toBe('total 486000')
  expect(amounts({ ...left, rentBefore: 0 }).at(-1)).toBe('total 486000')
  // Arrived and left in one month: paid from the 5th on, and lived there until the 10th.
  const short = { ...left, startedOn: '2026-12-05', rentBefore: 2_177_419 }
  expect(amounts(short)).toContain('refund -1693548')
})

test.each([
  ['the last day only', { startedOn: '2026-12-31' }, 80_645],
  ['the first day is a full month', { startedOn: '2026-12-01' }, 2_500_000],
  ['leaving on the 10th', { endedOn: '2026-12-10' }, 806_452],
  ['leaving on the last day', { endedOn: '2026-12-31' }, 2_500_000],
  ['leaving in the next month', { endedOn: '2027-01-03' }, 2_500_000],
  ['arriving and leaving in one month', { startedOn: '2026-12-05', endedOn: '2026-12-14' }, 806_452],
  ['February', { month: '2027-02', endedOn: '2027-02-14' }, 1_250_000],
  ['February of a leap year', { month: '2028-02', endedOn: '2028-02-14' }, 1_206_897],
])('rent for %s', (_, change, rent) => {
  expect(amounts(change)[0]).toBe(`rent ${rent}`)
})

test('a new rent counts from the first full month of the new term', () => {
  const terms = [
    { startsOn: '2026-01-10', rent: 2_500_000 },
    { startsOn: '2026-12-15', rent: 2_700_000 },
  ]
  expect(amounts({ terms })[0]).toBe('rent 2500000')
  expect(amounts({ terms, month: '2027-01' })[0]).toBe('rent 2700000')
  const onTheFirst = [terms[0], { startsOn: '2026-12-01', rent: 2_700_000 }] as typeof terms
  expect(amounts({ terms: onTheFirst })[0]).toBe('rent 2700000')
})

test('a replaced meter is billed by what was used', () => {
  const to = { electricity: 12, water: 87, electricityUsed: 90, waterUsed: null }
  const { lines } = calculateBill(input({ usage: usage({ to }) }))
  expect(lines[1]).toEqual(line({ kind: 'electricity', quantity: 90, unitPrice: 3500, amount: 315_000 }))
  expect(lines[2]?.amount).toBe(105_000)
})

test('nothing used and no fee leaves no line', () => {
  const same = { electricity: 1240, water: 80 }
  const prices = { electricity: 3500, water: 15_000, trash: 30_000, internet: 0 }
  expect(
    amounts({ usage: usage({ to: { ...same, electricityUsed: null, waterUsed: null }, prices }) }),
  ).toEqual(['rent 2500000', 'trash 30000', 'total 2530000'])
})

test('rounds to the nearest thousand, halves up, and only once', () => {
  const total = (amount: number) => totalUp([line({ kind: 'rent', amount })], 0).total
  expect([1499, 1500, 2000, 499].map(total)).toEqual([1000, 2000, 2000, 0])
  const once = totalUp([line({ kind: 'rent', amount: 1_290_323 })], 0)
  const discount = line({ kind: 'other', label: 'Giảm', amount: -100_500 })
  expect(totalUp([...once.lines, discount], 0)).toEqual({
    total: 1_190_000,
    lines: [once.lines[0], discount, line({ kind: 'rounding', amount: 177 })],
  })
})

test('takes off what was paid too much, never more than the bill', () => {
  expect(amounts({ credit: 50_500 }).slice(-2)).toEqual(['credit -50500', 'total 2935500'])
  expect(amounts({ credit: 9_000_000 }).slice(-2)).toEqual(['credit -2986000', 'total 0'])
})

test('refuses what it cannot calculate', () => {
  const to = { electricity: 1239, water: 87, electricityUsed: null, waterUsed: null }
  expect(() => amounts({ usage: usage({ to }) })).toThrow()
  expect(() => amounts({ terms: [] })).toThrow()
  expect(livedIn('2026-12', '2026-01-01', '2026-11-30')).toBe(false)
  expect(livedIn('2026-12', '2026-01-01', '2026-12-01')).toBe(true)
})
