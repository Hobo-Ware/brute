import { expect, test, type Page } from '@playwright/test';
import { open } from './helpers.ts';

async function offerPrompt(page: Page, outcome: 'accepted' | 'dismissed') {
	await page.evaluate((outcome) => {
		const event = new Event('beforeinstallprompt', { cancelable: true }) as Event & {
			prompt: () => Promise<void>;
			userChoice: Promise<{ outcome: string }>;
		};
		event.prompt = () => {
			(window as unknown as { prompted: boolean }).prompted = true;
			return Promise.resolve();
		};
		event.userChoice = Promise.resolve({ outcome });
		dispatchEvent(event);
	}, outcome);
}

function installHidden(page: Page): Promise<boolean> {
	return page.evaluate(
		() =>
			new Promise<boolean>((done, fail) => {
				const request = indexedDB.open('brute');
				request.onerror = () => fail(new Error(String(request.error)));
				request.onsuccess = () => {
					const read = request.result.transaction('meta').objectStore('meta').get('settings');
					read.onerror = () => fail(new Error(String(read.error)));
					read.onsuccess = () => {
						const row = read.result as { value?: { installHidden?: boolean } } | undefined;
						done(row?.value?.installHidden === true);
					};
				};
			})
	);
}

test('nothing shows until the browser offers an install', async ({ page }) => {
	await open(page, '/');
	await expect(page.getByRole('region', { name: 'Install BRUTE' })).toHaveCount(0);
	await page.getByRole('button', { name: 'Menu' }).click();
	await expect(page.getByRole('button', { name: 'Install on this phone' })).toHaveCount(0);
});

test('the card opens the browser prompt and hides once installed', async ({ page }) => {
	await open(page, '/');
	await offerPrompt(page, 'accepted');
	const card = page.getByRole('region', { name: 'Install BRUTE' });
	await expect(card).toBeVisible();
	await card.getByRole('button', { name: 'Install' }).click();
	await expect
		.poll(() => page.evaluate(() => (window as unknown as { prompted?: boolean }).prompted))
		.toBe(true);
	await expect(card).toHaveCount(0);
});

test('closing the card keeps the Menu row', async ({ page }) => {
	await open(page, '/');
	await offerPrompt(page, 'dismissed');
	const card = page.getByRole('region', { name: 'Install BRUTE' });
	await card.getByRole('button', { name: 'Not now' }).click();
	await expect(card).toHaveCount(0);
	await expect.poll(() => installHidden(page)).toBe(true);
	await page.reload();
	await expect(page.locator('html[data-ready="true"]')).toHaveCount(1);
	await offerPrompt(page, 'dismissed');
	await expect(page.getByRole('region', { name: 'Install BRUTE' })).toHaveCount(0);
	await page.getByRole('button', { name: 'Menu' }).click();
	await expect(page.getByRole('button', { name: 'Install on this phone' })).toBeVisible();
});

test.describe('on an iPhone', () => {
	test.use({
		userAgent:
			'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
	});

	test('the card opens the how-to sheet', async ({ page }) => {
		await open(page, '/');
		await page
			.getByRole('region', { name: 'Install BRUTE' })
			.getByRole('button', { name: 'Install' })
			.click();
		const sheet = page.getByRole('dialog', { name: 'Install BRUTE' });
		await expect(sheet.getByText('Pick Add to Home Screen.')).toBeVisible();
		await sheet.getByRole('button', { name: 'Got it' }).click();
		await expect(sheet).toBeHidden();
	});
});
