import { expect, type Page, type Route } from '@playwright/test';
import { open } from './helpers.ts';
import { check } from './layout.ts';

export interface CloudWords {
	menu: string;
	title: string;
	backUpNow: string;
	working: string;
	failed: string;
	tooBig: string;
	unsupported: string;
}

async function seedCloud(page: Page, encrypted: boolean): Promise<void> {
	await page.evaluate(async (isEncrypted) => {
		const key = isEncrypted
			? await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, [
					'encrypt',
					'decrypt'
				])
			: null;
		const db = await new Promise<IDBDatabase>((resolve, reject) => {
			const req = indexedDB.open('brute');
			req.onsuccess = () => resolve(req.result);
			req.onerror = () => reject(new Error('could not open the database'));
		});
		await new Promise<void>((resolve, reject) => {
			const tx = db.transaction('meta', 'readwrite');
			tx.objectStore('meta').put({
				key: 'cloud',
				value: {
					enabled: true,
					encrypted: isEncrypted,
					hobopass: true,
					lastBackupAt: new Date(Date.now() - 2 * 3_600_000).toISOString(),
					key
				}
			});
			tx.oncomplete = () => resolve();
			tx.onerror = () => reject(new Error('could not write the cloud row'));
		});
		db.close();
	}, encrypted);
}

async function showGroup(page: Page, words: CloudWords): Promise<void> {
	await page.getByRole('button', { name: words.menu }).click();
	await page.getByText(words.title, { exact: true }).scrollIntoViewIfNeeded();
}

async function reopen(page: Page, words: CloudWords): Promise<void> {
	await open(page, '/');
	await showGroup(page, words);
}

export async function cloudMenuStates(
	page: Page,
	width: number,
	words: CloudWords,
	prefix = ''
): Promise<void> {
	const shot = (name: string) => check(page, name, width, true, prefix);

	await open(page, '/');
	await showGroup(page, words);
	await shot('cloud-off');

	await seedCloud(page, true);
	await reopen(page, words);
	await shot('cloud-on');

	let held: Route | undefined;
	await page.route('**/api/backup', (route) => {
		held = route;
	});
	await page.getByRole('button', { name: words.backUpNow }).click();
	await expect(page.getByRole('button', { name: words.working })).toBeDisabled();
	await shot('cloud-busy');

	await held?.abort();
	await expect(page.getByText(words.failed)).toBeVisible();
	await shot('cloud-error');
	await page.unroute('**/api/backup');

	await page.route('**/api/backup', (route) => route.fulfill({ status: 413, body: '{}' }));
	await page.getByRole('button', { name: words.backUpNow }).click();
	await expect(page.getByText(words.tooBig)).toBeVisible();
	await shot('cloud-too-big');
	await page.unroute('**/api/backup');

	await seedCloud(page, false);
	await reopen(page, words);
	await shot('cloud-on-plain');

	await page.addInitScript(() => {
		Object.defineProperty(window, 'PublicKeyCredential', { value: undefined });
	});
	await reopen(page, words);
	await expect(page.getByText(words.unsupported)).toBeVisible();
	await shot('cloud-unsupported');
}
