import { expect, test, type Locator, type Page } from '@playwright/test';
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
	await page.getByRole('button', { name: 'Every week' }).click();
	await page.getByRole('button', { name: 'Legs' }).click();
	await expect(page.getByRole('option', { name: 'Wed 4, Legs' })).toBeVisible();

	await page.getByRole('option', { name: /^Fri 6/ }).click();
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
	await page.getByRole('button', { name: 'Month', exact: true }).click();
	await expect(page.getByRole('button', { name: 'Mon 2, Legs, missed' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Mon 9, rest' })).toBeVisible();
	await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0);
	await page.screenshot({ path: 'test-results/shots/week-month-missed.png' });
	await page.getByRole('button', { name: 'Week', exact: true }).click();
	await page.getByRole('option', { name: /^Mon 2/ }).click();
	await page.getByRole('button', { name: 'Move day' }).click();
	const sheet = page.getByRole('dialog', { name: 'Move to' });
	await expect(sheet.getByRole('button', { name: 'Tuesday' })).toHaveCount(0);
	await sheet.getByRole('button', { name: 'Wednesday' }).click();
	await expect(page.getByRole('option', { name: 'Wed 4, Legs' })).toBeVisible();
	await page.screenshot({ path: 'test-results/shots/week-moved.png' });
});

test('a planned workout can be removed from its day, also once it is missed', async ({ page }) => {
	await page.clock.setFixedTime(new Date('2026-03-02T09:00:00+02:00'));
	await newRoutine(page, 'Legs', ['Back Squat']);
	await open(page, '/');
	await page.getByRole('button', { name: 'Pick a routine' }).click();
	await page.getByRole('button', { name: 'Legs' }).click();
	await expect(page.getByRole('option', { name: 'Mon 2, Legs' })).toBeVisible();
	await sheetsClosed(page);

	await page.clock.setFixedTime(new Date('2026-03-04T09:00:00+02:00'));
	await page.reload();
	await page.getByRole('option', { name: /^Mon 2/ }).click();
	await expect(page.getByRole('option', { name: 'Mon 2, Legs, missed' })).toBeVisible();
	await page.getByRole('button', { name: 'Remove from this day' }).click();
	await expect(page.getByRole('option', { name: 'Mon 2, rest' })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Rest day' })).toBeVisible();
});

test('a rest time set in the menu goes on new exercises and, on request, on all routines', async ({
	page
}) => {
	await newRoutine(page, 'Legs', ['Back Squat', 'Leg Press']);
	await expect(page.getByRole('button', { name: 'Rest 2:30, change' }).first()).toBeVisible();
	await open(page, '/');
	await page.getByRole('button', { name: 'Menu' }).click();
	const menu = page.getByRole('dialog', { name: 'Menu' });
	await menu.getByRole('button', { name: 'Less rest after card' }).click({ clickCount: 2 });
	await expect(menu.getByRole('group', { name: 'rest after card' })).toContainText('2:00');
	await menu.getByRole('button', { name: 'Use for all routines' }).click();
	await menu.getByRole('button', { name: 'Set everywhere' }).click();
	await expect(menu.getByRole('button', { name: 'Set on all routines' })).toBeDisabled();

	await menu.getByRole('button', { name: 'Close' }).click();
	await page.getByRole('link', { name: 'Routines' }).click();
	await page.getByRole('link', { name: /Legs/ }).click();
	await expect(page.getByRole('button', { name: 'Rest 2:00, change' }).first()).toBeVisible();
	await expect(page.getByRole('button', { name: 'Rest 2:30, change' })).toHaveCount(0);
});

async function swipe(page: Page, area: Locator, dx: number): Promise<void> {
	const box = await area.boundingBox();
	if (!box) throw new Error('no box');
	const x = dx < 0 ? 290 : 100;
	const y = box.y + 40;
	await page.mouse.move(x, y);
	await page.mouse.down();
	for (let i = 1; i <= 6; i++) await page.mouse.move(x + (dx * i) / 6, y);
	await page.mouse.up();
}

test('swipe to other weeks, plan ahead, and see the whole month', async ({ page }) => {
	await page.clock.setFixedTime(new Date('2026-03-03T09:00:00+02:00'));
	await newRoutine(page, 'Legs', ['Back Squat']);
	await open(page, '/');
	await page.getByRole('option', { name: /^Wed 4/ }).click();
	await page.getByRole('button', { name: 'Every week' }).click();
	await page.getByRole('button', { name: 'Legs' }).click();
	await sheetsClosed(page);
	const title = page.getByRole('heading', { level: 1 });
	await expect(title).toHaveText('This week');

	await page.getByRole('button', { name: 'Next week' }).click();
	await expect(title).toHaveText('Next week');
	await expect(page.getByRole('option', { name: 'Wed 11, Legs' })).toBeVisible();
	await page.getByRole('option', { name: /^Fri 13/ }).click();
	await page.getByRole('button', { name: 'Legs' }).click();
	await expect(page.getByRole('option', { name: 'Fri 13, Legs' })).toBeVisible();
	await sheetsClosed(page);

	await page.getByRole('button', { name: 'Today' }).click();
	await expect(title).toHaveText('This week');
	await expect(page.getByRole('option', { name: 'Fri 6, rest' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Today' })).toHaveCount(0);

	const strip = page.getByRole('listbox');
	await swipe(page, strip, -160);
	await expect(title).toHaveText('Next week');
	await expect(page.getByRole('dialog', { name: 'Plan Saturday' })).toHaveCount(0);
	await swipe(page, strip, 160);
	await swipe(page, strip, 160);
	await expect(title).toHaveText('Last week');
	await expect(page.getByRole('option', { name: 'Wed 25, rest' })).toBeVisible();

	await page.getByRole('button', { name: 'Month', exact: true }).click();
	await expect(title).toHaveText('February');
	await page.getByRole('button', { name: 'Next month' }).click();
	await expect(title).toHaveText('March');
	await expect(page).toHaveURL(/view=month/);
	await expect(page.getByRole('button', { name: 'Wed 4, Legs' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Fri 13, Legs' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Fri 20, rest' })).toBeVisible();
	await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0);
	await page.screenshot({ path: 'test-results/shots/week-month.png' });

	await page.reload();
	await expect(title).toHaveText('March');
	await page.getByRole('button', { name: 'Fri 13, Legs' }).click();
	await expect(title).toHaveText('Next week');
	await expect(page.getByRole('option', { name: 'Fri 13, Legs' })).toHaveAttribute(
		'aria-selected',
		'true'
	);
	await expect(page).not.toHaveURL(/view=month/);
});
