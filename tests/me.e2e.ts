import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { dayAgo, demoBackup, importBackup, withDiary } from './fixtures.ts';
import { open } from './helpers.ts';

function stepper(page: Page, label: string) {
	return page.getByRole('group', { name: label, exact: true });
}

async function bump(page: Page, label: string, times: number, dir = 'More') {
	const button = page.getByRole('button', { name: `${dir} ${label}`, exact: true });
	const output = stepper(page, label).locator('output');
	for (let i = 0; i < times; i++) {
		const before = await output.innerText();
		await button.click();
		await expect(output).not.toHaveText(before);
	}
}

async function expectValue(page: Page, label: string, value: string) {
	await expect(stepper(page, label).locator('output')).toHaveText(value);
}

async function savedKcals(page: Page): Promise<number[]> {
	return page.evaluate(
		() =>
			new Promise<number[]>((done, fail) => {
				const request = indexedDB.open('brute');
				request.onerror = () => fail(new Error(String(request.error)));
				request.onsuccess = () => {
					const db = request.result;
					const all = db.transaction('bodyLog').objectStore('bodyLog').getAll();
					all.onsuccess = () => {
						done((all.result as { kcal: number | null }[]).map((d) => d.kcal ?? 0).sort());
						db.close();
					};
					all.onerror = () => fail(new Error(String(all.error)));
				};
			})
	);
}

function cutDiary() {
	const kcals = [1800, 1900, 1700, 1800, 1800, 1800, 1800, 1800, 1800];
	return {
		...demoBackup(),
		version: 2,
		bodyLog: kcals.map((kcal, i) => ({
			date: dayAgo(9 - i),
			weightG: i === 0 ? 70_000 : i === 8 ? 68_400 : null,
			kcal,
			waistMm: null,
			hipsMm: null,
			chestMm: null,
			thighMm: null,
			armMm: null
		})),
		phases: [{ id: 'cut', kind: 'deficit', startDate: dayAgo(10), endDate: null }],
		phaseTargets: { deficit: 2000, gain: null, recomp: null, maintenance: null, recovery: null }
	};
}

test('pick a phase, set a target, log today and a past day, and keep it all after a reload', async ({
	page
}) => {
	await open(page, '/me');
	await expect(page.getByText('No phase yet')).toBeVisible();
	await expect(page.getByText('Nothing logged yet')).toBeVisible();

	await page.getByRole('button', { name: 'Pick your phase' }).click();
	await page
		.getByRole('dialog')
		.getByRole('button', { name: 'Calorie deficit', exact: true })
		.click();
	await expect(page.locator('dialog[open]')).toHaveCount(0);
	await expect(page.getByText('Since', { exact: false })).toBeVisible();

	await bump(page, 'Target for Calorie deficit', 21);
	await expectValue(page, 'Target for Calorie deficit', '1,800');

	await expectValue(page, 'Weight', '60.0');
	await expectValue(page, 'Calories', '1,800');
	await expect(page.getByText('✓ Saved')).toHaveCount(0);
	await bump(page, 'Weight', 3);
	await expect(page.getByText('✓ Saved')).toBeVisible();
	await bump(page, 'Calories', 1, 'Less');
	await expectValue(page, 'Weight', '60.3');
	await expectValue(page, 'Calories', '1,750');

	await expect(page.getByRole('button', { name: 'Next day' })).toBeDisabled();
	await page.getByRole('button', { name: 'Previous day' }).click();
	await expect(page.getByRole('heading', { name: 'Today' })).toHaveCount(0);
	await expect(page.getByRole('button', { name: 'Next day' })).toBeEnabled();
	await expectValue(page, 'Weight', '60.3');
	await bump(page, 'Weight', 2, 'Less');
	await bump(page, 'Calories', 2);
	await expectValue(page, 'Weight', '60.1');
	await expectValue(page, 'Calories', '1,900');
	await expect.poll(() => savedKcals(page)).toEqual([1750, 1900]);

	await page.reload();
	await expect(page.locator('html[data-ready="true"]')).toHaveCount(1);
	await expectValue(page, 'Target for Calorie deficit', '1,800');
	await expectValue(page, 'Weight', '60.3');
	await expectValue(page, 'Calories', '1,750');
	await page.getByRole('button', { name: 'Previous day' }).click();
	await expectValue(page, 'Weight', '60.1');
	await expectValue(page, 'Calories', '1,900');
	await page.getByRole('button', { name: 'Next day' }).click();
	await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible();
});

test('a prefilled weight is not saved until it changes', async ({ page }) => {
	await open(page, '/me');
	await expectValue(page, 'Weight', '60.0');
	await page.reload();
	await expect(page.locator('html[data-ready="true"]')).toHaveCount(1);
	const saved = await page.evaluate(async () => {
		const req = indexedDB.open('brute');
		const db: IDBDatabase = await new Promise((r) => (req.onsuccess = () => r(req.result)));
		const count = await new Promise<number>((r) => {
			const q = db.transaction('bodyLog').objectStore('bodyLog').count();
			q.onsuccess = () => r(q.result);
		});
		db.close();
		return count;
	});
	expect(saved).toBe(0);
});

test('measurements save on a day and show when they were last taken', async ({ page }) => {
	await open(page, '/me');
	await expect(page.getByText('Not measured yet')).toBeVisible();
	await page.getByRole('button', { name: '+ Add measurements' }).click();
	await expectValue(page, 'Waist, cm', '70.0');
	await bump(page, 'Waist, cm', 3);
	await expectValue(page, 'Waist, cm', '71.5');
	await expect(page.getByText('✓ Saved')).toBeVisible();
	await page.getByRole('button', { name: 'Hide measurements' }).click();
	await expect(page.getByText(/^Last measured /)).toBeVisible();
	await page.reload();
	await page.getByRole('button', { name: '+ Add measurements' }).click();
	await expectValue(page, 'Waist, cm', '71.5');
});

test('changing phase moves the old one to the timeline with its averages and verdict', async ({
	page
}) => {
	await importBackup(page, cutDiary());
	await open(page, '/me');
	await expect(page.getByText('Calorie deficit', { exact: true }).first()).toBeVisible();

	await page.getByRole('button', { name: 'Change phase' }).click();
	await page.getByRole('dialog').getByRole('button', { name: 'Maintenance', exact: true }).click();
	await expect(page.locator('dialog[open]')).toHaveCount(0);

	const cards = page.locator('.phase-card');
	await expect(cards).toHaveCount(2);
	await expect(cards.nth(0)).toContainText('Maintenance');
	await expect(cards.nth(0)).toContainText('Nothing logged in this phase yet.');
	const cut = cards.nth(1);
	await expect(cut).toContainText('Calorie deficit');
	await expect(cut).toContainText('2,000 kcal');
	await expect(cut).toContainText('1,800 kcal');
	await expect(cut).toContainText('70.0 → 68.4 kg');
	await expect(cut).toContainText('Ate 10% under target. Weight down 1.6 kg.');

	await cut.click();
	const sheet = page.getByRole('dialog', { name: 'Calorie deficit' });
	const week = sheet.locator('button[aria-expanded]').first();
	await expect(week).toHaveAttribute('aria-expanded', 'false');
	await week.click();
	await expect(week).toHaveAttribute('aria-expanded', 'true');
	await expect(sheet.locator('.day').first()).toContainText('kcal');
	await sheet.getByRole('button', { name: 'Close' }).click();

	await page.reload();
	await expect(page.locator('.phase-card')).toHaveCount(2);
	await expect(page.locator('.phase-card').nth(1)).toContainText('Ate 10% under target.');
});

test('choosing the same phase again changes nothing', async ({ page }) => {
	await importBackup(page, cutDiary());
	await open(page, '/me');
	await page.getByRole('button', { name: 'Change phase' }).click();
	await page
		.getByRole('dialog')
		.getByRole('button', { name: /^Calorie deficit/ })
		.click();
	await expect(page.locator('.phase-card')).toHaveCount(1);
});

test('Routines shows one focus button with the phase and it opens Me', async ({ page }) => {
	await importBackup(page, withDiary(demoBackup()));
	await open(page, '/routines');
	const focus = page.getByRole('link', { name: 'Current phase: Maintenance' });
	await expect(focus).toBeVisible();
	await expect(focus).toContainText('Current focus');
	await expect(page.getByText('Current focus')).toHaveCount(1);
	await expect(page.getByText('Demo focus: clean reps')).toHaveCount(0);
	await focus.click();
	await expect(page).toHaveURL(/\/me$/);
	await expect(page.getByRole('link', { name: 'Me', exact: true })).toHaveAttribute(
		'aria-current',
		'page'
	);
});

test('Routines has no focus button before a phase is chosen', async ({ page }) => {
	await importBackup(page, demoBackup());
	await open(page, '/routines');
	await expect(page.getByRole('heading', { name: 'Routines' })).toBeVisible();
	await expect(page.getByRole('link', { name: /^Current phase/ })).toHaveCount(0);
});

test('the exported backup carries the diary', async ({ page }) => {
	await importBackup(page, withDiary(demoBackup()));
	await open(page, '/me');
	await open(page, '/');
	await page.getByRole('button', { name: 'Menu' }).click();
	const [download] = await Promise.all([
		page.waitForEvent('download'),
		page
			.getByRole('dialog', { name: 'Menu' })
			.getByRole('button', { name: 'Export backup' })
			.click()
	]);
	const exported = JSON.parse(await readFile(await download.path(), 'utf8')) as {
		version: number;
		bodyLog: unknown[];
		phases: { kind: string }[];
		phaseTargets: Record<string, number | null>;
	};
	expect(exported.version).toBe(2);
	expect(exported.bodyLog.length).toBeGreaterThan(30);
	expect(exported.phases.map((p) => p.kind)).toEqual(['deficit', 'maintenance']);
	expect(exported.phaseTargets).toMatchObject({ deficit: 1800, maintenance: 2100 });
});

test.describe('in Russian', () => {
	test.use({ locale: 'ru-RU' });

	test('the tab and the phase names read in Russian', async ({ page }) => {
		await open(page, '/me');
		await expect(page.getByRole('link', { name: 'Я', exact: true })).toHaveAttribute(
			'aria-current',
			'page'
		);
		await expect(page.getByRole('heading', { name: 'Я', exact: true })).toBeVisible();
		await page.getByRole('button', { name: 'Выбрать фазу' }).click();
		const sheet = page.getByRole('dialog', { name: 'Выбери фазу' });
		for (const name of [
			'Дефицит калорий',
			'Набор массы',
			'Рекомпозиция',
			'Поддержание',
			'Восстановление'
		]) {
			await expect(sheet.getByRole('button', { name, exact: true })).toBeVisible();
		}
		await sheet.getByRole('button', { name: 'Поддержание', exact: true }).click();
		await expect(page.locator('dialog[open]')).toHaveCount(0);
		await expect(page.getByText('Поддержание', { exact: true }).first()).toBeVisible();
		await bump(page, 'Цель: Поддержание', 7, 'Больше:');
		await expectValue(page, 'Цель: Поддержание', '1 100');
	});
});
