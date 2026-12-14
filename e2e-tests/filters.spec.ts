import { test, expect } from '@playwright/test';

test.describe('Game filters', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('filters by a single category', async ({ page }) => {
    const total = await page.getByTestId('game-card').count();
    await page.getByRole('checkbox', { name: 'Strategy' }).check();

    const visible = page.getByTestId('game-card').filter({ visible: true });
    expect(await visible.count()).toBeGreaterThan(0);
    expect(await visible.count()).toBeLessThan(total);
    for (const category of await visible.getByTestId('game-category').allTextContents()) {
      expect(category.trim()).toBe('Strategy');
    }
  });

  test('supports multiple categories', async ({ page }) => {
    await page.getByRole('checkbox', { name: 'Strategy' }).check();
    const strategyOnly = await page.getByTestId('game-card').filter({ visible: true }).count();
    await page.getByRole('checkbox', { name: 'Puzzle' }).check();
    const both = await page.getByTestId('game-card').filter({ visible: true }).count();
    expect(both).toBeGreaterThan(strategyOnly);
  });

  test('filters by publisher', async ({ page }) => {
    await page.getByTestId('filter-publisher').selectOption({ label: 'CodeForge Studios' });

    const visible = page.getByTestId('game-card').filter({ visible: true });
    expect(await visible.count()).toBeGreaterThan(0);
    for (const publisher of await visible.getByTestId('game-publisher').allTextContents()) {
      expect(publisher.trim()).toBe('CodeForge Studios');
    }
  });

  test('combines category and publisher filters', async ({ page }) => {
    await page.getByRole('checkbox', { name: 'Strategy' }).check();
    await page.getByTestId('filter-publisher').selectOption({ label: 'CodeForge Studios' });

    const visible = page.getByTestId('game-card').filter({ visible: true });
    await expect(visible).toHaveCount(1);
    await expect(visible.getByTestId('game-title')).toHaveText('DevOps Dominion');
  });

  test('clears all filters', async ({ page }) => {
    const total = await page.getByTestId('game-card').count();
    await page.getByRole('checkbox', { name: 'Puzzle' }).check();
    await page.getByTestId('filter-publisher').selectOption({ label: 'GitHub Games' });
    await expect(page.getByTestId('game-card').filter({ visible: true })).toHaveCount(1);

    await page.getByTestId('filter-clear').click();
    await expect(page.getByTestId('game-card').filter({ visible: true })).toHaveCount(total);
    await expect(page.getByTestId('filter-no-results')).toBeHidden();
  });

  test('is keyboard accessible with a live result count', async ({ page }) => {
    const checkbox = page.getByRole('checkbox', { name: 'Strategy' });
    await checkbox.focus();
    await page.keyboard.press('Space');
    await expect(checkbox).toBeChecked();
    await expect(page.getByTestId('filter-count')).toHaveAttribute('aria-live', 'polite');
    await expect(page.getByTestId('filter-count')).toContainText('Showing');
  });
});
