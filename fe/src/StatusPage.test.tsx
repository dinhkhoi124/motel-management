import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { StatusPage } from './StatusPage'

afterEach(cleanup)

const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

test('shows each part as working, and the AI as not set up', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => answer({ version: 'abc123', database: 'up', ai: 'off' })),
  )
  render(<StatusPage />)
  expect(await screen.findByText('Phiên bản abc123')).toBeTruthy()
  expect(screen.getAllByText('Hoạt động')).toHaveLength(2)
  expect(screen.getByText('Chưa bật')).toBeTruthy()
})

test('tells a dead database apart from a dead server', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => answer({ version: 'abc123', database: 'down', ai: 'on' }, 503)),
  )
  render(<StatusPage />)
  expect(await screen.findByText('Không kết nối được')).toBeTruthy()
  expect(screen.getAllByText('Hoạt động')).toHaveLength(2)
})

test('can try again after the server did not answer', async () => {
  const fetch = vi.fn().mockRejectedValueOnce(new TypeError('offline'))
  fetch.mockResolvedValueOnce(answer({ version: 'abc123', database: 'up', ai: 'on' }))
  vi.stubGlobal('fetch', fetch)
  render(<StatusPage />)
  expect(await screen.findAllByText('Không kết nối được')).toHaveLength(2)
  expect(screen.getByText('Chưa rõ')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra lại' }))
  expect(await screen.findAllByText('Hoạt động')).toHaveLength(3)
})
