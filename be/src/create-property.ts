import { NestFactory } from '@nestjs/core'
import { AppModule } from './app.module'
import { readEnv } from './config/env'
import { phone } from './http/fields'
import { UsersService } from './modules/users/users.service'

// Creates a property and its support account. There is no sign-up page. See docs/operations.md.
async function run() {
  const [property, name, number] = process.argv.slice(2)
  const parsed = phone.safeParse(number)
  if (!property || !name || !parsed.success) {
    console.error('Usage: npm run property:create -- "<property name>" "<your name>" <phone number>')
    process.exit(1)
  }
  const app = await NestFactory.createApplicationContext(AppModule.with(readEnv()), { logger: false })
  const password = await app.get(UsersService).createProperty(property, name, parsed.data)
  console.log(`Temporary password: ${password}\nIt is shown only once. Sign in and choose your own.`)
  await app.close()
}

run().catch((error) => {
  console.error(error.code === '23505' ? 'This phone number already has an account.' : error)
  process.exit(1)
})
