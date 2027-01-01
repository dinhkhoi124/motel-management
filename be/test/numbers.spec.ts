import { hasUnknownNumber } from '../src/modules/ai/numbers'

const facts = ['Phòng 203', '3.450.000đ', '05/01/2027', '86 kWh']

test.each([
  'Phòng 203 còn 3.450.000đ, hạn 05/01/2027.',
  'Phòng 203 còn 3,450,000đ.',
  'Phòng 203 dùng 86 kWh.',
  'Nhờ bạn đóng tiền trọ giúp nhé.',
])('accepts: %s', (text) => expect(hasUnknownNumber(text, facts)).toBe(false))

test.each([
  'Phòng 203 còn 3.540.000đ.',
  'Phòng 203 còn 3.450.00đ.',
  'Phòng 203 còn 3 triệu rưỡi.',
  'Phòng 203 còn ba triệu.',
  'Phòng 203 dùng hết 86k.',
  'Phòng 203 còn 203tr86.',
])('refuses: %s', (text) => expect(hasUnknownNumber(text, facts)).toBe(true))
