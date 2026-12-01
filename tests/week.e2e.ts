import { expect, test } from '@playwright/test';
import { newRoutine, open, sheetsClosed } from './helpers.ts';

test.use({ timezoneId: 'Europe/Bucharest' });

test('plan the week, drag a workout to another day, and see next week unchanged', async ({
	page
}) => {
	await page.clock.setFixedTime(new Date('2026-03-03T09:00:00+02:00'));
	await newRoutine(page, 'Legs', ['Back Squat']);
	await newRoutine(page, 'Push', ['Bench Press']);
	await open(page, '/');

	await page.getByRole('option', { name: /^Wed 4/ }).click();
	await page.getByRole('button', { name: 'Pick a routine' }).click();
	await page.getByRole('button', { name: 'Every week' }).click();
	await page.getByRole('button', { name: 'Legs' }).click();
	await expect(page.getByRole('option', { name: 'Wed 4, Legs' })).toBeVisible();

	await page.getByRole('option', { name: /^Fri 6/ }).click();
	await page.getByRole('button', { name: 'Pick a routine' }).click();
	await page.getByRole('button', { name: 'Push' }).click();
	await expect(page.getByRole('option', { name: 'Fri 6, Push' })).toBeVisible();
	await sheetsClosed(page);
	await page.screenshot({ path: 'test-results/shots/week-planned.png' });

	const pill = page.locator('[data-pill="2026-03-04"]');
	const sat = page.getByRole('option', { name: /^Sat 7/ });
	const from = (await pill.boundingBox())!;
	const to = (await sat.boundingBox())!;
	await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
	await page.mouse.down();
	await page.waitForTimeout(320);
	for (let i = 1; i <= 10; i++) {
		await page.mouse.move(
			from.x + from.width / 2 + ((to.x + to.width / 2 - from.x - from.width / 2) * i) / 10,
			from.y + from.height / 2
		);
		await page.waitForTimeout(16);
	}
	await page.mouse.up();
	await expect(page.getByRole('option', { name: 'Sat 7, Legs' })).toBeVisible();
	await expect(page.getByRole('option', { name: 'Wed 4, rest' })).toBeVisible();

	await page.clock.setFixedTime(new Date('2026-03-10T09:00:00+02:00'));
	await page.reload();
	await expect(page.getByRole('option', { name: 'Wed 11, Legs' })).toBeVisible();
	await expect(page.getByRole('option', { name: 'Sat 14, rest' })).toBeVisible();
	await expect(page.getByRole('option', { name: 'Fri 13, rest' })).toBeVisible();
});

test('a missed day shows as missed and can move to today through the menu', async ({ page }) => {
	await page.clock.setFixedTime(new Date('2026-03-02T09:00:00+02:00'));
	await newRoutine(page, 'Legs', ['Back Squat']);
	await open(page, '/');
	await page.getByRole('button', { name: 'Pick a routine' }).click();
	await page.getByRole('button', { name: 'Legs' }).click();
	await expect(page.getByRole('option', { name: 'Mon 2, Legs' })).toBeVisible();
	await sheetsClosed(page);

	await page.clock.setFixedTime(new Date('2026-03-04T09:00:00+02:00'));
	await page.reload();
	await expect(page.getByRole('option', { name: 'Mon 2, Legs, missed' })).toBeVisible();
	await page.getByRole('option', { name: /^Mon 2/ }).click();
	await page.getByRole('button', { name: 'Move to…' }).click();
	const sheet = page.getByRole('dialog', { name: 'Move to' });
	await expect(sheet.getByRole('button', { name: 'Tuesday' })).toHaveCount(0);
	await sheet.getByRole('button', { name: 'Wednesday' }).click();
	await expect(page.getByRole('option', { name: 'Wed 4, Legs' })).toBeVisible();
	await page.screenshot({ path: 'test-results/shots/week-moved.png' });
});
