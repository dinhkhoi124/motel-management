import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from '../App'

const json = (status: number, body: unknown, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } })

const signIn = vi.fn()

beforeEach(async () => {
  signIn.mockReset()
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) =>
      url === '/api/auth/sign-in' ? signIn() : json(401, { code: 'signed_out' }),
    ),
  )
  render(<App />)
  fireEvent.change(await screen.findByLabelText('Số điện thoại'), { target: { value: '0900000001' } })
  fireEvent.change(screen.getByLabelText('Mật khẩu'), { target: { value: 'sai-roi' } })
})
afterEach(cleanup)

const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }))

test('a wrong password keeps the phone number, and warns near the limit', async () => {
  signIn.mockResolvedValueOnce(json(401, { code: 'wrong_credentials', attemptsLeft: 4 }))
  submit()
  expect(await screen.findByText('Sai số điện thoại hoặc mật khẩu')).toBeTruthy()
  expect(screen.getByLabelText<HTMLInputElement>('Số điện thoại').value).toBe('0900000001')
  expect(screen.getByLabelText<HTMLInputElement>('Mật khẩu').value).toBe('')

  signIn.mockResolvedValueOnce(json(401, { code: 'wrong_credentials', attemptsLeft: 2 }))
  submit()
  expect(await screen.findByText('Sai số điện thoại hoặc mật khẩu. Còn 2 lần')).toBeTruthy()
})

test('shows which fields are empty', async () => {
  signIn.mockResolvedValueOnce(
    json(400, { code: 'invalid', fields: { phone: 'phone', password: 'required' } }),
  )
  submit()
  expect(await screen.findByText('Số điện thoại gồm 10 số, bắt đầu bằng 0')).toBeTruthy()
  expect(screen.getByText('Nhập mật khẩu')).toBeTruthy()
  expect(document.activeElement).toBe(screen.getByLabelText('Số điện thoại'))
})

test('counts down while sign-in is locked', async () => {
  signIn.mockResolvedValueOnce(json(429, { code: 'locked', retryAfterSeconds: 872 }))
  submit()
  expect(await screen.findByRole('heading', { name: 'Tạm khóa đăng nhập' })).toBeTruthy()
  expect(screen.getByText(/^14:3[12]$/)).toBeTruthy()
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Về đăng nhập' }).disabled).toBe(true)
})

test('tells a lost connection apart from a broken server', async () => {
  signIn.mockRejectedValueOnce(new TypeError('offline'))
  submit()
  expect(await screen.findByText('Không có mạng. Kiểm tra Wi-Fi rồi thử lại.')).toBeTruthy()

  signIn.mockResolvedValueOnce(json(500, {}, { 'X-Request-Id': 'ab12cd34' }))
  submit()
  expect(await screen.findByText(/Mã lỗi ab12cd34/)).toBeTruthy()
})
