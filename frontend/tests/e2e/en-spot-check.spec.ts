import { test, expect, type Page } from '@playwright/test';

async function gotoAsEn(page: Page, path: string) {
  await page.goto('/');
  await page.context().addCookies([
    {
      name: 'lightstory-language',
      value: 'EN',
      url: new URL(page.url()).origin,
    },
  ]);
  await page.goto(path);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  const bodyText = await page.locator('body').innerText();
  expect(bodyText).not.toContain('TRANG CHỦ');
}

test.describe('EN locale spot-check', () => {
  test('home renders EN chrome', async ({ page }) => {
    await gotoAsEn(page, '/');
    await expect(page.getByText('HOME').first()).toBeVisible();
  });

  test('search renders EN chrome', async ({ page }) => {
    await gotoAsEn(page, '/search');
    await expect(page.getByText('HOME').first()).toBeVisible();
  });

  test('fanpage renders EN content', async ({ page }) => {
    await gotoAsEn(page, '/fanpage');
    await expect(page.getByText(/official fanpage/)).toBeVisible();
  });

  test('group renders EN content', async ({ page }) => {
    await gotoAsEn(page, '/group');
    await expect(page.getByText(/reader community/)).toBeVisible();
  });

  test('login renders EN chrome', async ({ page }) => {
    await gotoAsEn(page, '/auth/login');
    await expect(page.getByText('HOME').first()).toBeVisible();
  });
});
