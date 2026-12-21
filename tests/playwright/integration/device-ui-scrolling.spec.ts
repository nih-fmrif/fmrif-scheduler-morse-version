import { expect, test } from '../support/auth-fixture';
import { openSeededDeviceGrid } from '../utils/device-grid';
import {
  addDays,
  isMockMode,
  START_INPUT_SELECTOR,
  visibleDayColumnWidth,
  waitForAllRowsReady,
} from '../utils/device-schedule-lateral';

test.describe('Schedule UI interactions', () => {
  test.skip(!isMockMode, 'Schedule editor interactions require mock fixtures.');
  test.setTimeout(90000);

  for (const direction of [1, -1]) {
    const label = direction === 1 ? 'forward' : 'backward';
    test(`wheel navigation moves ${label} without adding history entries`, async ({ page }) => {
      await openSeededDeviceGrid(page);
      await waitForAllRowsReady(page);
      const container = page.locator('.editor #scroll-container');
      const start = page.locator(START_INPUT_SELECTOR);
      const originalDate = await start.inputValue();
      const originalUrl = new URL(page.url());
      const historyLength = await page.evaluate(() => window.history.length);

      // The editor translates wheel deltas at half speed before snapping to a day.
      const width = await visibleDayColumnWidth(page);
      expect(width).toBeGreaterThan(0);
      const prevented = await container.evaluate((node, deltaX) => {
        const event = new WheelEvent('wheel', { deltaX, bubbles: true, cancelable: true });
        node.dispatchEvent(event);
        return event.defaultPrevented;
      }, direction * 2 * width);
      expect(prevented).toBe(true);

      const expected = addDays(originalDate, direction);
      await expect(start).toHaveValue(expected);
      await waitForAllRowsReady(page);
      const url = new URL(page.url());
      expect(url.pathname).toBe(originalUrl.pathname);
      expect(url.searchParams.get('start')).toBe(expected);
      expect(url.searchParams.get('days') ?? '7').toBe(originalUrl.searchParams.get('days') ?? '7');
      expect(await page.evaluate(() => window.history.length)).toBe(historyLength);
    });
  }

  test('should scroll laterally via edge arrow buttons', async ({ page }) => {
    await page.setViewportSize({ width: 900, height: 720 });
    const { path } = await openSeededDeviceGrid(page);
    expect(path).toMatch(/^\/device\/[^/?#]+(?:\?.*)?$/);

    const container = page.locator('.editor #scroll-container');
    await expect(container).toBeVisible();

    const hasHorizontalOverflow = await container.evaluate((node) => {
      node.scrollLeft = 0;
      return node.scrollWidth > node.clientWidth + 1;
    });
    test.skip(!hasHorizontalOverflow, 'Grid has no horizontal overflow in this viewport.');

    const prev = page.locator('#scroll-prev-day');
    const next = page.locator('#scroll-next-day');
    await expect(prev).toBeVisible();
    await expect(next).toBeVisible();

    await expect(prev).toBeDisabled();
    await next.click();

    await expect
      .poll(async () => await container.evaluate((node) => node.scrollLeft), { timeout: 7000 })
      .toBeGreaterThan(0);

    await expect(prev).toBeEnabled();
  });

  test('should keep vertical wheel scrolling available for lower rows', async ({ page }) => {
    const { path } = await openSeededDeviceGrid(page);
    expect(path).toMatch(/^\/device\/[^/?#]+(?:\?.*)?$/);

    const container = page.locator('.editor #scroll-container');
    await expect(container).toBeVisible();

    const hasVerticalOverflow = await container.evaluate((node) => {
      node.scrollTop = 0;
      return node.scrollHeight > node.clientHeight + 1;
    });
    test.skip(!hasVerticalOverflow, 'Grid has no vertical overflow in this viewport.');

    await container.hover();
    await page.mouse.wheel(0, 420);

    await expect
      .poll(async () => await container.evaluate((node) => node.scrollTop), { timeout: 7000 })
      .toBeGreaterThan(0);
  });
});
