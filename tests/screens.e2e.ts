import { expect, test, type Page } from '@playwright/test';
import { demoBackup, importBackup, withDiary } from './fixtures.ts';
import { open } from './helpers.ts';
import { cloudMenuStates } from './cloudMenu.ts';
import { check, trackLayoutShift } from './layout.ts';
import { meScreens } from './meScreens.ts';

for (const width of [360, 430]) {
	test.describe(`at ${width}px`, () => {
		test.use({ viewport: { width, height: 844 } });

		test('the cloud backup menu fits in every state', async ({ page }) => {
			const errors: string[] = [];
			page.on('pageerror', (e) => errors.push(e.message));
			await trackLayoutShift(page);
			await cloudMenuStates(page, width, {
				menu: 'Menu',
				title: 'Cloud backup',
				backUpNow: 'Back up now',
				working: 'Working...',
				failed: "That didn't work. Check the connection and try again.",
				tooBig: 'This backup is too big for the cloud. Save a backup file from the menu instead.',
				unsupported: "This browser can't use passkeys."
			});
			expect(errors).toEqual([]);
		});

		test(`every screen has no layout shift, sideways scroll or console errors`, async ({
			page
		}) => {
			const errors: string[] = [];
			page.on('pageerror', (e) => errors.push(e.message));
			page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
			await trackLayoutShift(page);

			await open(page, '/me');
			await check(page, 'me-empty', width);

			await importBackup(page, withDiary(demoBackup()));
			await open(page, '/');
			await page.getByRole('button', { name: 'Pick a routine' }).click();
			await page
				.getByRole('dialog', { name: /^Plan / })
				.getByRole('button', { name: 'Demo Day' })
				.click();
			await expect(page.locator('dialog[open]')).toHaveCount(0);
			await check(page, 'home', width);

			await page.getByRole('button', { name: 'Menu' }).click();
			await check(page, 'menu', width);
			await page
				.getByRole('dialog', { name: 'Menu' })
				.getByRole('button', { name: 'Close' })
				.click();

			await meScreens(page, width, {
				changePhase: 'Change phase',
				addMeasurements: '+ Add measurements',
				closeButton: 'Close',
				cutCard: /^Open Calorie deficit/
			});

			await open(page, '/routines');
			await check(page, 'routines', width);

			await page.getByRole('link', { name: /Demo Day/ }).click();
			await expect(page).toHaveURL(/\/routine\?id=/);
			await check(page, 'builder', width);
			await page.screenshot({ path: `test-results/shots/${width}-builder-view.png` });
			await page.getByRole('button', { name: /^Color: / }).click();
			await check(page, 'colors', width);
			await page.screenshot({ path: `test-results/shots/${width}-colors-view.png` });
			await page.getByRole('radio', { name: 'Lilac' }).click();
			await expect(page.getByRole('button', { name: 'Color: Lilac. Change' })).toBeVisible();
			await expect(page.locator('dialog[open]')).toHaveCount(0);

			await page.getByRole('button', { name: '+ Add exercise' }).click();
			await check(page, 'library', width);
			await page.keyboard.press('Escape');

			await open(page, '/');
			await page.getByRole('button', { name: 'Start workout' }).click();
			await expect(page).toHaveURL(/\/workout$/);
			await check(page, 'workout', width);

			const bench = page.locator('article[aria-label="Bench Press"]');
			const row = page.locator('article[aria-label="Barbell Row"]');
			for (const c of [bench, row]) await c.getByRole('button', { name: /^Set 1:/ }).click();
			for (const c of [bench, row]) await c.getByRole('button', { name: /^Set 2:/ }).click();
			await page.waitForTimeout(700);
			await page.evaluate(() => window.scrollTo(0, 0));
			await page.screenshot({ path: `test-results/shots/${width}-rating.png` });

			await bench.getByRole('slider').focus();
			await page.keyboard.press('ArrowRight');
			await page.keyboard.press('Enter');
			await row.getByRole('button', { name: 'DONE!' }).click();
			await page.waitForTimeout(900);
			await check(page, 'strips-full', width, false);
			await page.evaluate(() => window.scrollTo(0, 0));
			await page.screenshot({ path: `test-results/shots/${width}-strips.png` });

			const split = page.locator('article[aria-label="Bulgarian Split Squat"]');
			await page.getByRole('timer').getByRole('button', { name: 'Skip' }).click();
			await split.getByRole('button', { name: /^Set 1 left/ }).click();
			await split.getByRole('button', { name: 'Edit set 2' }).click();
			await split.evaluate((el) => el.scrollIntoView({ block: 'start' }));
			await page.waitForTimeout(300);
			await page.screenshot({ path: `test-results/shots/${width}-split.png` });

			await page.getByRole('button', { name: 'Finish', exact: true }).click();
			await page.getByRole('button', { name: 'Finish and see summary' }).click();
			await expect(page).toHaveURL(/\/summary/);
			await page.waitForTimeout(1500);
			await check(page, 'summary', width);

			await open(page, '/');
			await check(page, 'home-done', width);
			await page.getByRole('button', { name: 'Next week' }).click();
			await expect(page.getByRole('heading', { level: 1 })).toHaveText('Next week');
			await check(page, 'home-next-week', width);
			await page.getByRole('button', { name: 'Month', exact: true }).click();
			await check(page, 'home-month', width);
			expect(errors).toEqual([]);
		});
	});
}

test('tab pages do not scroll into blank space when the content fits', async ({ page }) => {
	await page.setViewportSize({ width: 360, height: 640 });
	await importBackup(page, withDiary(demoBackup()));
	for (const path of ['/', '/routines', '/me']) await expectNoBlankScroll(page, path);
});

async function expectNoBlankScroll(page: Page, path: string) {
	await open(page, path);
	const gap = await page.evaluate(() => {
		const bar = document.querySelector('nav .bar')!.getBoundingClientRect();
		const shell = document.querySelector('.shell')!;
		const last = [...shell.querySelectorAll('*')].reduce(
			(max, el) => Math.max(max, el.getBoundingClientRect().bottom),
			0
		);
		return {
			overflow: document.scrollingElement!.scrollHeight - innerHeight,
			room: bar.top - last
		};
	});
	expect(gap.room > 0 ? gap.overflow : 0, path).toBeLessThanOrEqual(0);
}
