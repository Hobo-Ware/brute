import { expect, test } from '@playwright/test';

test('shows the two tabs and moves between them', async ({ page }) => {
	await page.goto('/app/');
	await expect(page.getByRole('heading', { name: 'This week' })).toBeVisible();
	await page.getByRole('link', { name: 'Routines' }).click();
	await expect(page.getByRole('heading', { name: 'Routines' })).toBeVisible();
	await expect(page).toHaveURL(/\/routines$/);
});
