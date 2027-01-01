import { readEnv } from '../src/config/env'

const DATABASE_URL = 'postgresql://user:secret@db/motel'
const ID_NUMBER_KEY = Buffer.alloc(32, 7).toString('base64')

test('fills in defaults and treats empty values as unset', () => {
  expect(readEnv({ DATABASE_URL, ID_NUMBER_KEY, OPENAI_API_KEY: '', OPENAI_MODEL: '' })).toMatchObject({
    PORT: 8370,
    TRUSTED_PROXIES: 0,
    OPENAI_API_KEY: undefined,
  })
})

test('a key without a model is refused, and the key is not shown', () => {
  const read = () => readEnv({ DATABASE_URL, ID_NUMBER_KEY, OPENAI_API_KEY: 'sk-hidden' })
  expect(read).toThrow('OPENAI_MODEL')
  expect(read).not.toThrow('sk-hidden')
})

test('a wrong database address is refused, and the address is not shown', () => {
  const read = () => readEnv({ DATABASE_URL: 'mysql://user:secret@db/motel', ID_NUMBER_KEY })
  expect(read).toThrow('DATABASE_URL')
  expect(read).not.toThrow('secret')
})

test('a short or missing key for ID numbers is refused, and the key is not shown', () => {
  expect(() => readEnv({ DATABASE_URL })).toThrow('ID_NUMBER_KEY')
  const read = () => readEnv({ DATABASE_URL, ID_NUMBER_KEY: 'c2hvcnQ=' })
  expect(read).toThrow('openssl rand -base64 32')
  expect(read).not.toThrow('c2hvcnQ=')
})
