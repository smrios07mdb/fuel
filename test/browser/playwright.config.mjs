import { defineConfig, devices } from '@playwright/test';

// The app is used in Safari on a phone, so it is tested in WebKit at phone size.
export default defineConfig({
  testDir: '.',
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  projects: [{ name: 'phone', use: { ...devices['iPhone 14'], serviceWorkers: 'block' } }],
});
