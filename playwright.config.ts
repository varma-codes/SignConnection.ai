import fs from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

// Ensure local preview server & Playwright HTTP probes bypass outbound proxy env vars
delete process.env.http_proxy;
delete process.env.https_proxy;
delete process.env.HTTP_PROXY;
delete process.env.HTTPS_PROXY;
process.env.NO_PROXY = '127.0.0.1,localhost';

const chromeExe = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const edgeExe = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const hasChrome = fs.existsSync(chromeExe);
const hasEdge = fs.existsSync(edgeExe);

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  workers: 1,
  expect: {
    timeout: 15_000,
  },
  fullyParallel: false,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4179',
    trace: 'off',
  },
  webServer: {
    command: 'node ./node_modules/vite/bin/vite.js preview --port 4179 --host 127.0.0.1 --strictPort',
    url: 'http://127.0.0.1:4179',
    reuseExistingServer: false,
    timeout: 30_000,
  },
  projects: [
    ...(hasChrome
      ? [
          {
            name: 'desktop-chrome',
            use: {
              ...devices['Desktop Chrome'],
              channel: 'chrome',
              viewport: { width: 1280, height: 800 },
              launchOptions: {
                args: [
                  '--use-fake-ui-for-media-stream',
                  '--use-fake-device-for-media-stream',
                ],
              },
            },
          },
          {
            name: 'mobile-android-chrome',
            use: {
              ...devices['Pixel 7'],
              channel: 'chrome',
              viewport: { width: 390, height: 844 },
              launchOptions: {
                args: [
                  '--use-fake-ui-for-media-stream',
                  '--use-fake-device-for-media-stream',
                ],
              },
            },
          },
          {
            name: 'mobile-small-portrait',
            use: {
              ...devices['Pixel 5'],
              channel: 'chrome',
              viewport: { width: 360, height: 800 },
              launchOptions: {
                args: [
                  '--use-fake-ui-for-media-stream',
                  '--use-fake-device-for-media-stream',
                ],
              },
            },
          },
          {
            name: 'mobile-landscape',
            use: {
              ...devices['Pixel 7'],
              channel: 'chrome',
              viewport: { width: 800, height: 360 },
              launchOptions: {
                args: [
                  '--use-fake-ui-for-media-stream',
                  '--use-fake-device-for-media-stream',
                ],
              },
            },
          },
          {
            name: 'tablet-portrait',
            use: {
              ...devices['Desktop Chrome'],
              channel: 'chrome',
              viewport: { width: 768, height: 1024 },
              hasTouch: true,
              launchOptions: {
                args: [
                  '--use-fake-ui-for-media-stream',
                  '--use-fake-device-for-media-stream',
                ],
              },
            },
          },
        ]
      : []),
    ...(hasEdge
      ? [
          {
            name: 'desktop-edge',
            use: {
              ...devices['Desktop Edge'],
              channel: 'msedge',
              viewport: { width: 1280, height: 800 },
              launchOptions: {
                args: [
                  '--use-fake-ui-for-media-stream',
                  '--use-fake-device-for-media-stream',
                ],
              },
            },
          },
        ]
      : []),
  ],
});
