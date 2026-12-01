import { expect, test, type Page } from '@playwright/test';
import { demoBackup, importBackup } from './fixtures.ts';
import { open } from './helpers.ts';

declare global {
	interface Window {
		__shift: number;
	}
}

async function check(page: Page, name: string, width: number) {
	await page.waitForTimeout(450);
	const { shift, scrollWidth, innerWidth, widest } = await page.evaluate(() => {
		let widest = '';
		let right = 0;
		const scrollers = [...document.querySelectorAll<HTMLElement>('body *')].filter((el) =>
			['auto', 'scroll'].includes(getComputedStyle(el).overflowX)
		);
		for (const el of document.querySelectorAll<HTMLElement>('body *')) {
			if (el.closest('canvas, [aria-hidden="true"]')) continue;
			if (scrollers.some((sc) => sc !== el && sc.contains(el))) continue;
			const rect = el.getBoundingClientRect();
			if (rect.width === 0 || rect.height === 0) continue;
			if (rect.right > right) {
				right = rect.right;
				widest = `${el.tagName}.${el.className} ${Math.round(rect.right)}`;
			}
		}
		return {
			shift: window.__shift,
			scrollWidth: Math.max(document.documentElement.scrollWidth, Math.ceil(right - 0.5)),
			innerWidth: window.innerWidth,
			widest
		};
	});
	expect(scrollWidth, `${name} sideways overflow: ${widest}`).toBeLessThanOrEqual(innerWidth);
	expect(shift, `${name} layout shift`).toBeLessThan(0.01);
	await page.screenshot({ path: `test-results/shots/${width}-${name}.png`, fullPage: true });
}

for (const width of [360, 430]) {
	test.describe(`at ${width}px`, () => {
		test.use({ viewport: { width, height: 844 } });

		test(`every screen has no layout shift, sideways scroll or console errors`, async ({
			page
		}) => {
			const errors: string[] = [];
			page.on('pageerror', (e) => errors.push(e.message));
			page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
			await page.addInitScript(() => {
				window.__shift = 0;
				new PerformanceObserver((list) => {
					for (const entry of list.getEntries() as (PerformanceEntry & {
						value: number;
						hadRecentInput: boolean;
					})[]) {
						if (!entry.hadRecentInput) window.__shift += entry.value;
					}
				}).observe({ type: 'layout-shift', buffered: true });
			});

			await importBackup(page, demoBackup());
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

			await open(page, '/routines');
			await check(page, 'routines', width);

			await page.getByRole('link', { name: /Demo Day/ }).click();
			await expect(page).toHaveURL(/\/routine\?id=/);
			await check(page, 'builder', width);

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
			expect(errors).toEqual([]);
		});
	});
}
