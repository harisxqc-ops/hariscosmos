import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './tests', timeout: 120000, expect: { timeout: 20000 }, workers: 1,
  use: { baseURL: 'http://127.0.0.1:4173', channel: 'msedge', launchOptions: { args: ['--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }, viewport: { width: 1440, height: 960 }, screenshot: 'only-on-failure' },
  webServer: { command: 'npm run preview -- --port 4173', url: 'http://127.0.0.1:4173', reuseExistingServer: false },
})
