import { defineConfig, devices } from '@playwright/test'

// Runs against the development environment: npm run dev, then npm run e2e.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:5370',
    locale: 'vi-VN',
    timezoneId: 'Asia/Ho_Chi_Minh',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'iphone', use: devices['iPhone 15'] },
    { name: 'computer', use: devices['Desktop Chrome'] },
  ],
})
