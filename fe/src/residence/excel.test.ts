import read from 'read-excel-file/universal-single-thread'
import { expect, test } from 'vitest'
import { excelFile } from './excel'

test('another program reads back every text as it was', async () => {
  const rows = [
    ['Họ tên', 'Số CCCD'],
    ['Nguyễn "Thử" <b> & Mẫu', '012345678901'],
    ['=1+1', ''],
  ]
  const [sheet] = await read(excelFile('Tạm trú', rows, [20, 15]).buffer)
  expect(sheet?.sheet).toBe('Tạm trú')
  expect(sheet?.data).toEqual([rows[0], rows[1], ['=1+1', null]])
})
