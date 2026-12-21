import { expect, test } from '@playwright/test';

const ROUTES = ['/', '/live', '/gestures', '/history', '/admin', '/about'];

test.describe('AI GestureTalk Real Browser Responsive, Camera, PWA & Offline Verification', () => {
  test('renders all routes cleanly with zero horizontal overflow', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    for (const route of ROUTES) {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('#main-content')).toBeVisible();

      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(
        overflow.scrollWidth,
        `Route ${route} had horizontal overflow (${overflow.scrollWidth} > ${overflow.clientWidth})`,
      ).toBeLessThanOrEqual(overflow.clientWidth + 1);
    }

    expect(pageErrors).toEqual([]);
  });

  test('navigates between pages via mobile bottom tabs or desktop navbar and checks Gesture Library & Practice Mode', async ({
    page,
  }) => {
    await page.goto('/', { waitUntil: 'networkidle' });

    const mobileTabs = page.getByRole('navigation', { name: 'Mobile quick tabs' });
    if (await mobileTabs.isVisible()) {
      await mobileTabs.getByRole('link', { name: 'Gestures' }).click();
    } else {
      await page
        .getByRole('navigation', { name: 'Main navigation' })
        .getByRole('link', { name: 'Gesture Library' })
        .click();
    }

    await expect(page).toHaveURL(/\/gestures$/);
    await expect(page.getByRole('heading', { name: 'Gesture Library' })).toBeVisible();
    await expect(page.getByText('All Active (28)')).toBeVisible();

    // Filter to thumbs up and open Practice Mode
    await page.getByLabel(/Search gestures/i).fill('everything is okay');
    await expect(page.getByText('THUMBS UP')).toBeVisible();
    await page.getByRole('button', { name: /Practice/i }).first().click();

    await expect(
      page.getByRole('heading', { name: /Practice Mode: THUMBS UP/i }),
    ).toBeVisible();
    const speakSwitch = page.getByRole('switch', {
      name: /Speak practice result automatically/i,
    });
    await expect(speakSwitch).toHaveAttribute('aria-checked', 'false');
    await page.getByRole('button', { name: 'Done Practicing' }).click();
  });

  test('activates live camera with fake stream, switches Fit/Full Frame, pauses, and stops camera', async ({
    page,
  }) => {
    await page.goto('/live', { waitUntil: 'domcontentloaded' });

    // Wait for fake camera stream + MediaPipe readiness
    await expect(page.getByText('LIVE CAMERA ON')).toBeVisible({ timeout: 25_000 });
    await expect(page.getByText('MediaPipe Ready')).toBeVisible({ timeout: 35_000 });
    await expect(page.getByText('CAMERA ACTIVE • LOCAL ONLY')).toBeVisible();

    // Toggle landmarks & fit mode
    const fitBtn = page.getByRole('button', { name: /Fit Fill|Full Frame/i });
    await fitBtn.click();
    await expect(page.getByRole('button', { name: 'Full Frame' })).toBeVisible();

    // Pause & resume recognition
    await page.getByRole('button', { name: 'Pause Recognition' }).click();
    await expect(page.getByText('Recognition Paused').first()).toBeVisible();
    await page.getByRole('button', { name: 'Resume Recognition' }).click();

    // Toggle fullscreen / expanded view safely
    await page.getByRole('button', { name: 'Fullscreen' }).click();
    const exitBtn = page.getByRole('button', { name: /Exit Fullscreen|Exit Expanded/i });
    await expect(exitBtn).toBeVisible();
    await exitBtn.click();

    // Stop camera cleanly
    await page.getByRole('button', { name: 'Stop Camera' }).click();
    await expect(page.getByText('CAMERA OFF', { exact: true })).toBeVisible();
  });

  test('handles camera permission denial gracefully with recovery tip', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: {
          getUserMedia: () =>
            Promise.reject(new DOMException('Permission denied', 'NotAllowedError')),
          enumerateDevices: () => Promise.resolve([]),
          addEventListener: () => {},
          removeEventListener: () => {},
        },
      });
    });

    await page.goto('/live', { waitUntil: 'domcontentloaded' });
    await expect(page.getByText(/Camera permission was denied/i)).toBeVisible();
    await expect(
      page.getByRole('button', { name: /Allow & Start Camera/i }),
    ).toBeVisible();
  });

  test('serves valid PWA manifest, icons, service worker, and handles offline status banner', async ({
    page,
    context,
  }) => {
    const manifestRes = await page.request.get('/manifest.webmanifest');
    expect(manifestRes.status()).toBe(200);
    const manifest = await manifestRes.json();
    expect(manifest.display).toBe('standalone');
    expect(manifest.icons.length).toBeGreaterThanOrEqual(3);

    const icon192 = await page.request.get('/icons/icon-192.png');
    expect(icon192.status()).toBe(200);
    expect(icon192.headers()['content-type']).toContain('image/png');

    const swRes = await page.request.get('/sw.js');
    expect(swRes.status()).toBe(200);

    await page.goto('/about', { waitUntil: 'networkidle' });
    await expect(
      page.getByRole('heading', { name: /Current Browser & Device Capabilities/i }),
    ).toBeVisible();

    // Verify service worker registration
    const swRegistered = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return false;
      const reg = await navigator.serviceWorker.getRegistration('/');
      return Boolean(reg);
    });
    expect(swRegistered).toBe(true);

    // Simulate network drop -> offline banner appears
    await context.setOffline(true);
    await expect(page.getByText(/Internet offline/i).first()).toBeVisible();
    await context.setOffline(false);
  });

  test('supports front/back camera switching when multiple cameras are available and toggles accessibility modes', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      let currentFacing = 'user';
      const makeFakeStream = (facing: string) => {
        const canvas = document.createElement('canvas');
        canvas.width = 480;
        canvas.height = 640;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        const stream = canvas.captureStream(15);
        const track = stream.getVideoTracks()[0];
        if (track) {
          track.getSettings = () => ({
            width: 480,
            height: 640,
            facingMode: facing,
          });
        }
        return stream;
      };

      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: {
          getUserMedia: async (constraints?: MediaStreamConstraints) => {
            const videoReq =
              typeof constraints?.video === 'object' ? constraints.video : undefined;
            const facing =
              typeof videoReq?.facingMode === 'object' && 'ideal' in videoReq.facingMode
                ? String(videoReq.facingMode.ideal)
                : 'user';
            currentFacing = facing === 'environment' ? 'environment' : 'user';
            return makeFakeStream(currentFacing);
          },
          enumerateDevices: async () => [
            { deviceId: 'cam-front', kind: 'videoinput', label: 'Front Camera', groupId: '1' },
            { deviceId: 'cam-back', kind: 'videoinput', label: 'Back Camera', groupId: '2' },
          ],
          addEventListener: () => {},
          removeEventListener: () => {},
        },
      });
    });

    await page.goto('/live', { waitUntil: 'domcontentloaded' });

    await expect(page.getByText('Front Cam')).toBeVisible({ timeout: 15_000 });
    const switchBtn = page.getByRole('button', { name: 'Switch Camera' });
    await expect(switchBtn).toBeVisible();
    await switchBtn.click();
    await expect(page.getByText('Back Cam')).toBeVisible();

    // Test Accessibility toggles
    await page.getByRole('button', { name: /Accessibility display options/i }).click();
    const switches = page.getByRole('dialog', { name: 'Accessibility Settings' }).getByRole('switch');
    await switches.nth(0).click();
    const hasHighContrast = await page.evaluate(() =>
      document.documentElement.classList.contains('a11y-high-contrast'),
    );
    expect(hasHighContrast).toBe(true);
  });
});
