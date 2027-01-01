import { readEnv } from '../src/config/env'

const DATABASE_URL = 'postgresql://user:secret@db/motel'

test('fills in defaults and treats empty values as unset', () => {
  expect(readEnv({ DATABASE_URL, OPENAI_API_KEY: '', OPENAI_MODEL: '' })).toMatchObject({
    PORT: 8370,
    TRUSTED_PROXIES: 0,
    OPENAI_API_KEY: undefined,
  })
})

test('a key without a model is refused, and the key is not shown', () => {
  const read = () => readEnv({ DATABASE_URL, OPENAI_API_KEY: 'sk-hidden' })
  expect(read).toThrow('OPENAI_MODEL')
  expect(read).not.toThrow('sk-hidden')
})

test('a wrong database address is refused, and the address is not shown', () => {
  const read = () => readEnv({ DATABASE_URL: 'mysql://user:secret@db/motel' })
  expect(read).toThrow('DATABASE_URL')
  expect(read).not.toThrow('secret')
})
