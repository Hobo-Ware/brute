import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { demoBackup, withDiary } from './fixtures.ts';
import { open } from './helpers.ts';
import { cloudMenuStates } from './cloudMenu.ts';
import { check, trackLayoutShift } from './layout.ts';
import { meScreens } from './meScreens.ts';

test.use({ locale: 'ru-RU' });

async function importDemo(page: Page): Promise<void> {
	await open(page, '/');
	await page.getByRole('button', { name: 'Меню' }).click();
	await page.getByLabel('Файл копии').setInputFiles({
		name: 'demo-backup.json',
		mimeType: 'application/json',
		buffer: Buffer.from(JSON.stringify(withDiary(demoBackup())))
	});
	await page.getByRole('button', { name: 'Слить' }).click();
	await expect(page.getByText('Копия добавлена к данным.')).toBeVisible();
	await page.getByRole('dialog', { name: 'Меню' }).getByRole('button', { name: 'Закрыть' }).click();
	await expect(page.locator('dialog[open]')).toHaveCount(0);
}

async function planDemoDay(page: Page): Promise<void> {
	await page.getByRole('button', { name: 'Выбрать программу' }).click();
	await page
		.getByRole('dialog', { name: /: план$/ })
		.getByRole('button', { name: 'Demo Day' })
		.click();
	await expect(page.locator('dialog[open]')).toHaveCount(0);
}

test('the app reads in Russian from This week to the summary', async ({ page }) => {
	await importDemo(page);
	await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
	await expect(page.getByRole('heading', { name: 'Эта неделя' })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Программы' })).toBeVisible();
	await planDemoDay(page);
	await expect(page.getByText('Жим лёжа', { exact: true })).toBeVisible();
	await expect(page.getByText('2 × 8-10 · 40 кг').first()).toBeVisible();
	await expect(page.getByRole('button', { name: 'Начать тренировку' })).toBeEnabled();

	await page.getByRole('link', { name: 'Программы' }).click();
	await expect(page.getByRole('heading', { name: 'Программы' })).toBeVisible();
	await expect(page.getByText('7 упражнений · 1 суперсет').first()).toBeVisible();
	await page.getByRole('link', { name: /Demo Day/ }).click();
	await expect(page.locator('[data-unit="card"] .name').first()).toHaveText('Жим лёжа');
	await expect(page.getByText('СУПЕРСЕТ', { exact: true })).toBeVisible();

	await page.getByRole('button', { name: '+ Упражнение', exact: true }).click();
	const library = page.getByRole('dialog', { name: 'Добавить упражнения' });
	await library.getByLabel('Поиск упражнений').fill('румын');
	await expect(library.getByRole('button', { name: /Румынская тяга со штангой/ })).toBeVisible();
	await library.getByLabel('Поиск упражнений').fill('Bulgarian');
	await expect(library.getByRole('button', { name: /Болгарские выпады/ })).toBeVisible();
	await page.keyboard.press('Escape');

	await open(page, '/');
	await page.getByRole('button', { name: 'Начать тренировку' }).click();
	await expect(page).toHaveURL(/\/workout$/);
	const bench = page.locator('article[aria-label="Жим лёжа"]');
	const row = page.locator('article[aria-label="Тяга штанги в наклоне"]');
	for (const c of [bench, row]) await c.getByRole('button', { name: /^Подход 1:/ }).click();
	for (const c of [bench, row]) await c.getByRole('button', { name: /^Подход 2:/ }).click();
	await expect(bench.getByText('Насколько тяжело?')).toBeVisible();
	await bench.getByRole('slider').focus();
	await page.keyboard.press('ArrowRight');
	await page.keyboard.press('ArrowLeft');
	await expect(bench.getByText('в запасе 1-2 повтора')).toBeVisible();
	await page.keyboard.press('Enter');
	await expect(bench.getByRole('button', { name: /^Открыть снова: Жим лёжа/ })).toContainText(
		'Норм'
	);
	await row.getByRole('button', { name: 'DONE!' }).click();
	await expect(page.getByRole('timer', { name: 'Таймер отдыха' })).toBeVisible();

	await page.getByRole('button', { name: 'Финиш', exact: true }).click();
	await page.getByRole('button', { name: 'Закончить и показать итоги' }).click();
	await expect(page).toHaveURL(/\/summary/);
	await expect(page.getByText('Тренировка готова')).toBeVisible();
	await expect(page.getByText('Открыто на следующий раз')).toBeVisible();
	await expect(page.getByText('2/2 подх. · Норм')).toBeVisible();
	await expect(page.getByText('Жим лёжа').first()).toBeVisible();
});

test('a backup exported in Russian imports in English with the same data', async ({
	page,
	browser
}) => {
	await importDemo(page);
	await page.getByRole('button', { name: 'Меню' }).click();
	const menu = page.getByRole('dialog', { name: 'Меню' });
	const [download] = await Promise.all([
		page.waitForEvent('download'),
		menu.getByRole('button', { name: 'Сохранить копию' }).click()
	]);
	const exported = await readFile(await download.path(), 'utf8');
	const before = JSON.parse(exported) as { exportedAt?: string; routines: { name: string }[] };
	delete before.exportedAt;
	expect(JSON.stringify(before)).not.toMatch(/Жим лёжа/);

	const english = await browser.newContext({
		baseURL: 'http://localhost:4173',
		locale: 'en-US',
		viewport: { width: 390, height: 844 }
	});
	const other = await english.newPage();
	try {
		await open(other, '/');
		await expect(other.locator('html')).toHaveAttribute('lang', 'en');
		await other.getByRole('button', { name: 'Menu' }).click();
		await other.getByLabel('Backup file').setInputFiles({
			name: 'ru-backup.json',
			mimeType: 'application/json',
			buffer: Buffer.from(exported)
		});
		await other.getByRole('button', { name: 'Merge' }).click();
		await expect(other.getByText('Merged the backup in.')).toBeVisible();

		const [again] = await Promise.all([
			other.waitForEvent('download'),
			other
				.getByRole('dialog', { name: 'Menu' })
				.getByRole('button', { name: 'Export backup' })
				.click()
		]);
		const after = JSON.parse(await readFile(await again.path(), 'utf8')) as {
			exportedAt?: string;
		};
		delete after.exportedAt;
		expect(after).toEqual(before);

		await other
			.getByRole('dialog', { name: 'Menu' })
			.getByRole('button', { name: 'Close' })
			.click();
		await open(other, '/routines');
		await other.getByRole('link', { name: /Demo Day/ }).click();
		await expect(other.locator('[data-unit="card"] .name').first()).toHaveText('Bench Press');
	} finally {
		await english.close();
	}
});

for (const width of [360, 430]) {
	test.describe(`in Russian at ${width}px`, () => {
		test.use({ viewport: { width, height: 844 } });

		test('the cloud backup menu fits in every state', async ({ page }) => {
			const errors: string[] = [];
			page.on('pageerror', (e) => errors.push(e.message));
			await trackLayoutShift(page);
			await cloudMenuStates(
				page,
				width,
				{
					menu: 'Меню',
					title: 'Облачная копия',
					backUpNow: 'Сохранить сейчас',
					working: 'Подождите...',
					failed: 'Не получилось. Проверь соединение и попробуй ещё раз.',
					tooBig: 'Копия слишком большая для облака. Сохрани файл копии в меню.',
					unsupported: 'Этот браузер не поддерживает ключи доступа.'
				},
				'ru-'
			);
			expect(errors).toEqual([]);
		});

		test('every screen has no layout shift, sideways scroll or console errors', async ({
			page
		}) => {
			const errors: string[] = [];
			page.on('pageerror', (e) => errors.push(e.message));
			page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
			await trackLayoutShift(page);
			const shot = (name: string, measureShift = true) =>
				check(page, name, width, measureShift, 'ru-');

			await importDemo(page);
			await open(page, '/');
			await planDemoDay(page);
			await shot('home');

			await page.getByRole('button', { name: 'Меню' }).click();
			await shot('menu');
			await page
				.getByRole('dialog', { name: 'Меню' })
				.getByRole('button', { name: 'Закрыть' })
				.click();

			await meScreens(
				page,
				width,
				{
					changePhase: 'Сменить фазу',
					addMeasurements: '+ Добавить замеры',
					closeButton: 'Закрыть',
					cutCard: /^Открыть: Дефицит калорий/
				},
				'ru-'
			);

			await open(page, '/routines');
			await shot('routines');

			await page.getByRole('link', { name: /Demo Day/ }).click();
			await expect(page).toHaveURL(/\/routine\?id=/);
			await shot('builder');
			await page.getByRole('button', { name: /^Цвет: / }).click();
			await shot('colors');
			await page.getByRole('radio', { name: 'Сиреневый' }).click();
			await expect(page.getByRole('button', { name: 'Цвет: Сиреневый. Изменить' })).toBeVisible();

			await page.locator('[data-unit="card"] .main').first().click();
			await shot('editor');
			await page.keyboard.press('Escape');

			await page.getByRole('button', { name: '+ Упражнение', exact: true }).click();
			await shot('library');
			await page.keyboard.press('Escape');

			await open(page, '/');
			await page.getByRole('button', { name: 'Начать тренировку' }).click();
			await expect(page).toHaveURL(/\/workout$/);
			await shot('workout');

			const bench = page.locator('article[aria-label="Жим лёжа"]');
			const row = page.locator('article[aria-label="Тяга штанги в наклоне"]');
			for (const c of [bench, row]) await c.getByRole('button', { name: /^Подход 1:/ }).click();
			for (const c of [bench, row]) await c.getByRole('button', { name: /^Подход 2:/ }).click();
			await page.waitForTimeout(700);
			await page.evaluate(() => window.scrollTo(0, 0));
			await page.screenshot({ path: `test-results/shots/ru-${width}-rating.png` });

			await bench.getByRole('slider').focus();
			await page.keyboard.press('ArrowRight');
			await page.keyboard.press('Enter');
			await row.getByRole('button', { name: 'DONE!' }).click();
			await page.waitForTimeout(900);
			await shot('strips-full', false);
			await page.evaluate(() => window.scrollTo(0, 0));
			await page.screenshot({ path: `test-results/shots/ru-${width}-strips.png` });

			const split = page.locator('article[aria-label="Болгарские выпады"]');
			await page.getByRole('timer').getByRole('button', { name: 'Далее' }).click();
			await split.getByRole('button', { name: /^Подход 1 слева/ }).click();
			await split.getByRole('button', { name: 'Изменить подход 2' }).click();
			await split.evaluate((el) => el.scrollIntoView({ block: 'start' }));
			await page.waitForTimeout(300);
			await page.screenshot({ path: `test-results/shots/ru-${width}-split.png` });

			await page.getByRole('button', { name: 'Финиш', exact: true }).click();
			await page.getByRole('button', { name: 'Закончить и показать итоги' }).click();
			await expect(page).toHaveURL(/\/summary/);
			await page.waitForTimeout(1500);
			await shot('summary');

			await open(page, '/');
			await shot('home-done');
			await page.getByRole('button', { name: 'Следующая неделя' }).click();
			await expect(page.getByRole('heading', { level: 1 })).toHaveText('Через неделю');
			await shot('home-next-week');
			await page.getByRole('button', { name: 'Месяц', exact: true }).click();
			await shot('home-month');
			expect(errors).toEqual([]);
		});
	});
}

function savedLanguage(page: Page): Promise<string | null> {
	return page.evaluate(async () => {
		const req = indexedDB.open('brute');
		const db: IDBDatabase = await new Promise((r) => (req.onsuccess = () => r(req.result)));
		const row = await new Promise<{ value?: { language?: string | null } } | undefined>((r) => {
			const q = db.transaction('meta').objectStore('meta').get('settings');
			q.onsuccess = () => r(q.result as { value?: { language?: string | null } } | undefined);
		});
		db.close();
		return row?.value?.language ?? null;
	});
}

test.describe('on an English phone', () => {
	test.use({ locale: 'en-US' });

	test('the menu switches the language and the choice survives a reload', async ({ page }) => {
		await open(page, '/');
		await expect(page.getByRole('heading', { name: 'This week' })).toBeVisible();
		await page.getByRole('button', { name: 'Menu' }).click();
		await page.getByRole('button', { name: 'Русский' }).click();
		await expect(page.getByRole('heading', { name: 'Эта неделя' })).toBeVisible();
		await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
		await expect.poll(() => savedLanguage(page)).toBe('ru');

		await page.reload();
		await expect(page.locator('html[data-ready="true"]')).toHaveCount(1);
		await expect(page.getByRole('heading', { name: 'Эта неделя' })).toBeVisible();

		await page.getByRole('button', { name: 'Меню' }).click();
		await page.getByRole('button', { name: 'English' }).click();
		await expect(page.getByRole('heading', { name: 'This week' })).toBeVisible();
	});
});
