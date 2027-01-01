import { execFileSync } from 'node:child_process'
import { randomInt } from 'node:crypto'
import { expect, type Page } from '@playwright/test'

export const PASSWORD = 'mat-khau-thu'

/** A new property of its own for each test, so that tests do not see each other's data. */
export function createAccount(name = 'Người thử') {
  const phone = `09${randomInt(1e8).toString().padStart(8, '0')}`
  const compose = ['compose', '-f', '../infra/compose.yaml', 'exec', '-T', 'be']
  const output = execFileSync(
    'docker',
    [...compose, 'node', 'dist/create-property.js', 'Nhà thử', name, phone],
    {
      encoding: 'utf8',
    },
  )
  const password = /password: (\S+)/.exec(output)?.[1]
  if (!password) throw new Error('No temporary password')
  return { phone, password }
}

export async function signIn(page: Page, phone: string, password: string) {
  await page.getByLabel('Số điện thoại').fill(phone)
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
}

/** Opens a page as a new support person who has already chosen a password. */
export async function openSignedIn(page: Page, path: string) {
  const { phone, password } = createAccount()
  for (const [url, data] of [
    ['/api/auth/sign-in', { phone, password }],
    ['/api/auth/password', { password: PASSWORD }],
  ] as const)
    expect((await page.request.post(url, { data })).status()).toBe(204)
  await page.goto(path)
  return { phone }
}
