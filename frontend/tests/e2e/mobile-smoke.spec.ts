import { test, expect } from '@playwright/test';

async function expectNoHorizontalOverflow(page: import('@playwright/test').Page) {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);
}

test.describe('mobile smoke', () => {
  test('home has no horizontal overflow and header controls are visible', async ({ page }) => {
    const response = await page.goto('/');
    expect(response?.status()).toBeLessThan(500);
    await expectNoHorizontalOverflow(page);

    const viewportWidth = page.viewportSize()?.width ?? 0;
    if (viewportWidth > 0 && viewportWidth < 768) {
      const moreMenu = page.getByRole('button', { name: /header_more_menu|Menu khác|More menu/i }).first();
      await expect(moreMenu).toBeVisible();
      await moreMenu.click();
      await expect(page.getByText(/English \(EN\)|Tiếng Việt \(VI\)/).first()).toBeVisible();
    }
  });

  test('login page renders form without overflow', async ({ page }) => {
    const response = await page.goto('/auth/login');
    expect(response?.status()).toBeLessThan(500);
    await expect(page.locator('#login-email')).toBeVisible();
    await expectNoHorizontalOverflow(page);
  });

  test('search page renders without overflow', async ({ page }) => {
    const response = await page.goto('/search');
    expect(response?.status()).toBeLessThan(500);
    await expectNoHorizontalOverflow(page);
  });
});
