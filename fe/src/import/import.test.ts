import { expect, test } from 'vitest'
import { findHeader } from './columns'
import { missingFields, readDate, readDrafts, readIdNumber, readNumber, readPhone, toRow } from './drafts'
import { type Cell, readTables, tableOfLines } from './read-file'

test.each([
  [2500000, '2500000'],
  ['2.500.000', '2500000'],
  ['2,500,000 đ', '2500000'],
  ['2500000đ', '2500000'],
  ['2,5 triệu', '2500000'],
  ['2tr5', '2500000'],
  ['2tr350', '2350000'],
  ['2500k', '2500000'],
  ['0', '0'],
  ['1.250', '1250'],
  // Not clear enough to guess.
  ['khoảng 2tr', ''],
  [1250.5, ''],
  ['12,5', ''],
  [-3, ''],
])('reads the amount %s', (cell, expected) => {
  expect(readNumber(cell)).toBe(expected)
})

test.each([
  ['5/1/2027', '2027-01-05'],
  ['05-01-27', '2027-01-05'],
  ['ngày 5 tháng 1 năm 2027', '2027-01-05'],
  ['2027-01-05', '2027-01-05'],
  [new Date('2027-01-05T00:00:00Z'), '2027-01-05'],
  [46392, '2027-01-05'],
  ['31/02/2027', ''],
  ['13/13/2027', ''],
  ['tháng 3', ''],
  [12, ''],
])('reads the date %s', (cell, expected) => {
  expect(readDate(cell)).toBe(expected)
})

test('reads numbers that Excel has cut, and refuses wrong ones', () => {
  expect(readPhone(900000111)).toBe('0900000111')
  expect(readPhone('0900.000.111')).toBe('0900000111')
  expect(readPhone('+84 900 000 111')).toBe('0900000111')
  expect(readPhone('0900 000 11')).toBe('')
  expect(readPhone('0900000111 / 0900000222')).toBe('0900000111')
  expect(readIdNumber(79000123456)).toBe('079000123456')
  expect(readIdNumber('12345')).toBe('')
})

test('finds the headings below a title, and the new of two readings', () => {
  const rows: Cell[][] = [
    ['DANH SÁCH PHÒNG TRỌ', null, null],
    [null],
    ['STT', 'Phòng', 'Họ và tên', 'SĐT', 'Điện', null, 'Nước', null, 'Giá phòng', 'Tiền điện'],
    [null, null, null, null, 'Cũ', 'Mới', 'Cũ', 'Mới', null, null],
    [1, 101, 'Nguyễn Văn Thử', 900000111, 1200, 1250, 80, 87, 2500000, 175000],
  ]
  const header = findHeader(rows)
  expect(header?.row).toBe(3)
  expect(header?.columns).toEqual({ code: 1, name: 2, phone: 3, electricity: 5, water: 7, rent: 8 })
})

test('no heading gives nothing, instead of a guess', () => {
  expect(
    findHeader([
      ['Thu', 'Chi'],
      [1, 2],
    ]),
  ).toBeNull()
})

test('rows keep what was not understood, and count a second person in a room', () => {
  const columns = { code: 0, name: 1, rent: 2, startedOn: 3 }
  const [first, second, ...others] = readDrafts(
    [
      ['Phòng 101', 'Nguyễn Văn Thử', '2tr5', 'đầu năm'],
      [null, 'Trần Thị Mẫu', null, null],
      [102, null, 2500000, null],
      ['Tổng cộng', null, 5000000, null],
      [null, null, null, null],
    ],
    columns,
  )
  expect(others).toEqual([])
  expect(first?.values).toMatchObject({ code: '101', rent: '2500000', occupants: '2', address: 'em' })
  expect(first?.unread).toEqual({ startedOn: 'đầu năm' })
  expect(first && missingFields(first)).toEqual([
    'electricity',
    'water',
    'phone',
    'startedOn',
    'endsOn',
    'deposit',
    'readOn',
  ])
  // An empty room needs no tenant.
  expect(second && missingFields(second)).toEqual(['electricity', 'water'])
  expect(second && toRow(second, true)).toEqual({ code: '102', rent: 2500000 })
})

test('the ID number is sent only with consent', () => {
  const [draft] = readDrafts([['1', 'A B', '079000123456']], { code: 0, name: 1, idNumber: 2 })
  expect(JSON.stringify(draft && toRow(draft, false))).not.toContain('079000123456')
  expect(JSON.stringify(draft && toRow(draft, true))).toContain('079000123456')
})

test('a contract without a table is read line by line', () => {
  const [table] = tableOfLines([
    'HỢP ĐỒNG THUÊ PHÒNG',
    '- Họ tên: Nguyễn Văn Thử',
    'Điện thoại: 0900 000 111',
    'Phòng số: 101',
  ])
  expect(table && findHeader(table.rows)?.columns).toEqual({ name: 0, phone: 1, code: 2 })
})

test('says why a file cannot be read', async () => {
  const problem = (name: string, text = 'x') => readTables(new File([text], name))
  await expect(problem('phong.xls')).rejects.toThrow('old_type')
  await expect(problem('phong.jpg')).rejects.toThrow('type')
  await expect(problem('phong.xlsx')).rejects.toThrow('unreadable')
  await expect(problem('phong.docx')).rejects.toThrow('unreadable')
})
