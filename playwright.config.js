import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests',
  testMatch: '*.spec.js',
  timeout: 90000,
  workers: 1,
  use: {
    baseURL: process.env.TEST_SITE || 'http://localhost:5173',
    headless: true,
    launchOptions: process.env.CHROME_PATH
      ? { executablePath: process.env.CHROME_PATH, args: ['--no-sandbox'] }
      : {},
  },
  webServer: process.env.TEST_SITE
    ? undefined
    : [
        {
          command: 'npm start',
          url: 'http://localhost:3001/health',
          reuseExistingServer: true,
          env: {
            DATA_DIR: 'memory://',
            CLIENT_ORIGIN: 'http://localhost:5173,http://localhost:5183',
            PORT: '3001',
          },
        },
        {
          command: 'npm run build && npx --no-install vite preview --port 5183',
          url: 'http://localhost:5183',
          reuseExistingServer: true,
        },
        {
          command: 'npm run dev -- --port 5173',
          url: 'http://localhost:5173',
          reuseExistingServer: true,
        },
      ],
})
