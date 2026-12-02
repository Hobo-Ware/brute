import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { demoBackup, importBackup, startRoutine } from './fixtures.ts';
import { app, open } from './helpers.ts';

async function finishQuickPull(page: Page) {
	await startRoutine(page, 'Quick Pull');
	const pull = page.locator('article[aria-label="Lat Pulldown"]');
	await pull.getByRole('button', { name: /^Set 1:/ }).click();
	await pull.getByRole('button', { name: /^Set 2:/ }).click();
	await pull.getByRole('button', { name: 'DONE!' }).click();
	await expect(page).toHaveURL(/\/summary/);
}

function withoutStamp(text: string) {
	const data = JSON.parse(text) as { exportedAt?: string };
	delete data.exportedAt;
	return data;
}

test('export, clear all data, import, and get the same data back', async ({ page }) => {
	await importBackup(page, demoBackup());
	await finishQuickPull(page);
	await open(page, '/');

	await page.getByRole('button', { name: 'Menu' }).click();
	const menu = page.getByRole('dialog', { name: 'Menu' });
	const [download] = await Promise.all([
		page.waitForEvent('download'),
		menu.getByRole('button', { name: 'Export backup' }).click()
	]);
	expect(download.suggestedFilename()).toMatch(/^brute-backup-\d{4}-\d{2}-\d{2}\.json$/);
	const exported = await readFile(await download.path(), 'utf8');
	const before = withoutStamp(exported);
	expect(before).toMatchObject({ app: 'brute', version: 2 });

	await menu.getByRole('button', { name: 'Clear all data' }).click();
	await menu.getByRole('button', { name: 'Yes, clear all' }).click();
	await expect(menu.getByText('All data cleared.')).toBeVisible();
	await menu.getByRole('button', { name: 'Close' }).click();
	await open(page, '/routines');
	await expect(page.getByRole('link', { name: /Demo Day/ })).toHaveCount(0);

	await open(page, '/');
	await page.getByRole('button', { name: 'Menu' }).click();
	await page.getByLabel('Backup file').setInputFiles({
		name: 'back.json',
		mimeType: 'application/json',
		buffer: Buffer.from(exported)
	});
	await menu.getByRole('button', { name: 'Replace' }).click();
	await menu.getByRole('button', { name: 'Yes, replace all' }).click();
	await expect(menu.getByText('Replaced everything with the backup.')).toBeVisible();

	const [again] = await Promise.all([
		page.waitForEvent('download'),
		menu.getByRole('button', { name: 'Export backup' }).click()
	]);
	const after = withoutStamp(await readFile(await again.path(), 'utf8'));
	expect(after).toEqual(before);
});

test('a bad backup file changes nothing', async ({ page }) => {
	await importBackup(page, demoBackup());
	await open(page, '/');
	await page.getByRole('button', { name: 'Menu' }).click();
	const broken = demoBackup();
	broken.routines[0].blocks[0].cards[0].target!.exerciseId = 'no-such-exercise';
	await page.getByLabel('Backup file').setInputFiles({
		name: 'bad.json',
		mimeType: 'application/json',
		buffer: Buffer.from(JSON.stringify(broken))
	});
	await expect(page.getByText("That file can't be imported. Nothing was changed.")).toBeVisible();
	await expect(page.getByRole('button', { name: 'Merge' })).toHaveCount(0);
});

test('the app loads and runs with the network off', async ({ page, context }) => {
	await importBackup(page, demoBackup());
	await page.evaluate(async () => {
		await navigator.serviceWorker.ready;
	});
	await page.reload();
	await expect(page.locator('html[data-ready="true"]')).toHaveCount(1);
	await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

	await context.setOffline(true);
	for (const path of ['/', '/routines', '/workout']) {
		await page.goto(app(path));
		await expect(page.locator('html[data-ready="true"]')).toHaveCount(1);
	}
	await page.goto(app());
	await expect(page.locator('html[data-ready="true"]')).toHaveCount(1);
	await finishQuickPull(page);
	await expect(page.getByRole('heading', { name: 'Quick Pull' })).toBeVisible();
	const fonts = await page.evaluate(() => document.fonts.check('800 16px Rubik'));
	expect(fonts).toBe(true);
	await context.setOffline(false);
});

test('it can be installed to the home screen', async ({ page, browserName }) => {
	test.skip(browserName !== 'chromium', 'installability is a Chromium check');
	await open(page, '/');
	await page.evaluate(async () => {
		await navigator.serviceWorker.ready;
	});
	const cdp = await page.context().newCDPSession(page);
	const { installabilityErrors } = (await cdp.send('Page.getInstallabilityErrors')) as {
		installabilityErrors: unknown[];
	};
	expect(installabilityErrors).toEqual([]);
	const manifest = (await (await page.request.get('/app/manifest.webmanifest')).json()) as {
		name: string;
		display: string;
		icons: { sizes: string; purpose?: string }[];
	};
	expect(manifest.name).toBe('BRUTE');
	expect(manifest.display).toBe('standalone');
	expect(manifest.icons.map((i) => i.sizes)).toEqual(
		expect.arrayContaining(['192x192', '512x512'])
	);
	expect(manifest.icons.some((i) => i.purpose === 'maskable')).toBe(true);
});

for (const reduce of [false, true]) {
	test(`reduce motion ${reduce ? 'removes' : 'keeps'} confetti and the POW burst`, async ({
		page
	}) => {
		await page.emulateMedia({ reducedMotion: reduce ? 'reduce' : 'no-preference' });
		await importBackup(page, demoBackup());
		await startRoutine(page, 'Quick Pull');
		const pull = page.locator('article[aria-label="Lat Pulldown"]');
		await pull.getByRole('button', { name: /^Set 1:/ }).click();
		await pull.getByRole('button', { name: /^Set 2:/ }).click();
		await pull.getByRole('button', { name: 'DONE!' }).click();
		await page.waitForTimeout(80);
		const effects = await page.evaluate(() => ({
			canvas: document.querySelectorAll('body > canvas').length,
			pow: [...document.querySelectorAll('body > div[aria-hidden="true"] svg text')].some(
				(t) => t.textContent === 'POW!'
			)
		}));
		if (reduce) expect(effects).toEqual({ canvas: 0, pow: false });
		else expect(effects).toEqual({ canvas: 1, pow: true });
	});
}
