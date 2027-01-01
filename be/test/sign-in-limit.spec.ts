import request from 'supertest'
import { PASSWORD, signedIn, startApp } from './support'

test('correct passwords do not use up the limit of a shared network, and wrong ones do', async () => {
  const { app, stop } = await startApp()
  try {
    await signedIn(app, '0900000001')
    const signIn = (phone: string, password: string) =>
      request(app.getHttpServer())
        .post('/api/auth/sign-in')
        .set('X-Forwarded-For', '203.0.113.50')
        .send({ phone, password })
    for (let i = 0; i < 31; i++) await signIn('0900000001', PASSWORD).expect(204)
    // Each on a number of its own, so that only the limit of the network can stop them.
    for (let i = 0; i < 30; i++) await signIn(`09111111${10 + i}`, 'sai-roi').expect(401)
    await signIn('0911111199', 'sai-roi').expect(429)
  } finally {
    await stop()
  }
})
