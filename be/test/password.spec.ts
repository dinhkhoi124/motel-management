import { deviceOf } from '../src/modules/auth/device'
import { networkOf } from '../src/modules/auth/network'
import { hashPassword, temporaryPassword, verifyPassword } from '../src/modules/users/password'

test('a password matches its own hash only', async () => {
  const hash = await hashPassword('mật khẩu')
  expect(hash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/)
  expect(await hashPassword('mật khẩu')).not.toBe(hash)
  expect(await verifyPassword('mật khẩu'.normalize('NFD'), hash)).toBe(true)
  expect(await verifyPassword('mat khau', hash)).toBe(false)
  await expect(verifyPassword('mật khẩu', 'plain')).rejects.toThrow('Unknown password format')
})

// From the reference implementation: echo -n password | argon2 somesalt -id -t 2 -m 16 -p 1
test('reads the standard format', async () => {
  const hash = '$argon2id$v=19$m=65536,t=2,p=1$c29tZXNhbHQ$CTFhFdXPJO1aFaMaO6Mm5c8y7cJHAph8ArZWb2GRPPc'
  expect(await verifyPassword('password', hash)).toBe(true)
})

test('a temporary password is easy to read out', () => {
  expect(temporaryPassword()).toMatch(/^[a-z3-9]{5}-[a-z3-9]{5}$/)
  expect(temporaryPassword()).not.toBe(temporaryPassword())
})

test.each([
  ['203.0.113.9', '203.0.113.9'],
  ['::ffff:203.0.113.9', '203.0.113.9'],
  ['2001:db8:1:2:aaaa:bbbb:cccc:dddd', '2001:db8:1:2'],
  ['2001:db8:1:2::1', '2001:db8:1:2'],
  ['2001:db8::1', '2001:db8:0:0'],
  ['::1', '0:0:0:0'],
])('the network of %s is %s', (address, network) => expect(networkOf(address)).toBe(network))

test('names the device, or nothing when it is unknown', () => {
  expect(deviceOf('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)')).toBe('iPhone')
  expect(deviceOf(undefined)).toBe('')
})
