import { expect, test } from '@playwright/test';
import { cardNames, longPressDrag, newRoutine } from './helpers.ts';

const four = ['Back Squat', 'Bench Press', 'Barbell Row', 'Plank'];

test('build a routine from 4 picked exercises, reorder, snap a superset, unlink it', async ({
	page
}) => {
	await newRoutine(page, 'Full body', four);
	expect(await cardNames(page)).toEqual(four);
	await page.screenshot({ path: 'test-results/shots/builder-4.png' });

	const plank = page.locator('[data-unit="card"]').filter({ hasText: 'Plank' });
	const squat = page.locator('[data-unit="card"]').filter({ hasText: 'Back Squat' });
	const squatBox = (await squat.boundingBox())!;
	await longPressDrag(page, plank, () => squatBox.y + 4);
	expect(await cardNames(page)).toEqual(['Plank', 'Back Squat', 'Bench Press', 'Barbell Row']);

	const bench = page.locator('[data-unit="card"]').filter({ hasText: 'Bench Press' });
	const row = page.locator('[data-unit="card"]').filter({ hasText: 'Barbell Row' });
	await longPressDrag(
		page,
		row,
		async () => {
			const b = (await bench.boundingBox())!;
			return b.y + b.height * 0.82;
		},
		{ dwell: 500 }
	);
	await expect(page.getByText('SUPERSET', { exact: true })).toBeVisible();
	await expect(page.locator('.bracket [data-unit="card"]')).toHaveCount(2);
	await expect(page.locator('.bracket')).toContainText('Bench Press');
	await expect(page.locator('.bracket')).toContainText('Barbell Row');
	await page.screenshot({ path: 'test-results/shots/builder-superset.png' });

	await page.getByRole('button', { name: 'Superset menu' }).click();
	await page.getByRole('button', { name: 'Unlink all' }).click();
	await expect(page.getByText('SUPERSET', { exact: true })).toHaveCount(0);
	expect(await cardNames(page)).toEqual(['Plank', 'Back Squat', 'Bench Press', 'Barbell Row']);

	await page.reload();
	await expect(page.locator('[data-unit="card"]')).toHaveCount(4);
	expect(await cardNames(page)).toEqual(['Plank', 'Back Squat', 'Bench Press', 'Barbell Row']);
});

test('a plain reorder near a card never makes a superset without the snap', async ({ page }) => {
	await newRoutine(page, 'Push', ['Bench Press', 'Dip', 'Push-Up']);
	const pushUp = page.locator('[data-unit="card"]').filter({ hasText: 'Push-Up' });
	const bench = page.locator('[data-unit="card"]').filter({ hasText: 'Bench Press' });
	await longPressDrag(page, pushUp, async () => {
		const b = (await bench.boundingBox())!;
		return b.y + b.height * 0.85;
	});
	await expect(page.getByText('SUPERSET', { exact: true })).toHaveCount(0);
	expect(await cardNames(page)).toEqual(['Bench Press', 'Push-Up', 'Dip']);
});

test('every drag action also works through the card menu', async ({ page }) => {
	await newRoutine(page, 'Menu only', ['Bench Press', 'Dip', 'Push-Up']);
	const menu = (name: string) => page.getByRole('button', { name: `Card menu for ${name}` });

	await menu('Push-Up').click();
	await page.getByRole('button', { name: 'Move up' }).click();
	expect(await cardNames(page)).toEqual(['Bench Press', 'Push-Up', 'Dip']);

	await menu('Bench Press').click();
	await page.getByRole('button', { name: 'Move down' }).click();
	expect(await cardNames(page)).toEqual(['Push-Up', 'Bench Press', 'Dip']);

	await menu('Bench Press').click();
	await page.getByRole('button', { name: 'Link with next' }).click();
	await expect(page.locator('.bracket [data-unit="card"]')).toHaveCount(2);

	await menu('Dip').click();
	await page.getByRole('button', { name: 'Move up' }).click();
	expect(await cardNames(page)).toEqual(['Push-Up', 'Dip', 'Bench Press']);
	await expect(page.locator('.bracket [data-unit="card"]')).toHaveCount(2);

	await menu('Dip').click();
	await page.getByRole('button', { name: 'Unlink', exact: true }).click();
	await expect(page.getByText('SUPERSET', { exact: true })).toHaveCount(0);
	expect(await cardNames(page)).toEqual(['Push-Up', 'Bench Press', 'Dip']);

	await page.getByRole('button', { name: 'Link as superset' }).first().click();
	await expect(page.locator('.bracket [data-unit="card"]')).toHaveCount(2);

	await page.getByRole('button', { name: 'Superset menu' }).click();
	await page.getByRole('button', { name: 'Move down' }).click();
	expect(await cardNames(page)).toEqual(['Dip', 'Push-Up', 'Bench Press']);
	await expect(page.locator('.bracket')).toContainText('Push-Up');
});

test('a custom exercise with a Cyrillic name stays in the library after a reload', async ({
	page
}) => {
	await newRoutine(page, 'Ноги', ['Back Squat']);
	await page.getByRole('button', { name: '+ Add exercise' }).click();
	const sheet = page.getByRole('dialog', { name: 'Add exercises' });
	await sheet.getByRole('button', { name: 'Custom exercise' }).click();
	await sheet.getByLabel('Name').fill('Присед с паузой');
	await sheet.getByRole('button', { name: 'Quads' }).click();
	await sheet.getByRole('button', { name: 'Barbell', exact: true }).click();
	await sheet.getByRole('button', { name: 'Save exercise' }).click();
	await sheet.getByRole('button', { name: 'Add 1 exercise' }).click();
	expect(await cardNames(page)).toEqual(['Back Squat', 'Присед с паузой']);

	await page.reload();
	await page.getByRole('button', { name: '+ Add exercise' }).click();
	await sheet.getByLabel('Search exercises').fill('присед');
	await expect(sheet.getByRole('button', { name: /Присед с паузой/ })).toBeVisible();
	await expect(sheet.getByRole('button', { name: /Присед с паузой/ })).toContainText('custom');
});
