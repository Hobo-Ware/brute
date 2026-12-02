import { expect, test, type Page } from '@playwright/test';
import { demoBackup, importBackup, startRoutine } from './fixtures.ts';
import { open } from './helpers.ts';

async function addAuthenticator(page: Page, hasPrf: boolean): Promise<void> {
	const cdp = await page.context().newCDPSession(page);
	await cdp.send('WebAuthn.enable');
	const options = {
		protocol: 'ctap2',
		ctap2Version: 'ctap2_1',
		transport: 'internal',
		hasResidentKey: true,
		hasUserVerification: true,
		isUserVerified: true,
		hasPrf,
		automaticPresenceSimulation: true
	} as const;
	await cdp.send('WebAuthn.addVirtualAuthenticator', { options });
}

const menu = (page: Page) => page.getByRole('dialog', { name: 'Menu' });

async function openMenu(page: Page): Promise<void> {
	await open(page, '/');
	await page.getByRole('button', { name: 'Menu' }).click();
	await expect(menu(page)).toBeVisible();
}

async function closeMenu(page: Page): Promise<void> {
	await menu(page).getByRole('button', { name: 'Close' }).click();
	await expect(page.locator('dialog[open]')).toHaveCount(0);
}

const isUpload = (r: { url(): string; request(): { method(): string } }) =>
	new URL(r.url()).pathname === '/api/backup' && r.request().method() === 'PUT';

async function finishQuickPull(page: Page): Promise<void> {
	await startRoutine(page, 'Quick Pull');
	await page
		.locator('article.wcard')
		.getByRole('button', { name: /^Set 1:/ })
		.click();
	await page.getByRole('button', { name: 'Finish workout' }).click();
	await page.getByRole('button', { name: 'Finish and see summary' }).click();
	await expect(page).toHaveURL(/\/summary/);
}

async function storedBackup(page: Page): Promise<{ encrypted: boolean; text: string }> {
	const text = await page.evaluate(async () => (await fetch('/api/backup')).text());
	const parsed = JSON.parse(text) as { encrypted: boolean };
	return { encrypted: parsed.encrypted, text };
}

async function wipeAndRestore(page: Page): Promise<void> {
	await openMenu(page);
	await menu(page).getByRole('button', { name: 'Clear all data' }).click();
	await menu(page).getByRole('button', { name: 'Yes, clear all' }).click();
	await expect(menu(page).getByText('All data cleared.')).toBeVisible();
	await expect(menu(page).getByRole('button', { name: 'Turn on backup' })).toBeVisible();
	await menu(page).getByRole('button', { name: 'Restore from backup' }).click();
	await expect(menu(page).getByText('This backup holds')).toBeVisible();
	await expect(menu(page).getByText('2 routines')).toBeVisible();
	await expect(menu(page).getByText('1 workout', { exact: true })).toBeVisible();
	await menu(page).getByRole('button', { name: 'Merge' }).click();
	await expect(menu(page).getByText('Merged the backup in.')).toBeVisible();
	await expect(menu(page).getByText(/^Last backup:/)).toBeVisible();
	await closeMenu(page);
	await open(page, '/routines');
	await expect(page.getByRole('link', { name: /Demo Day/ })).toBeVisible();
	await expect(page.getByRole('link', { name: /Quick Pull/ })).toBeVisible();
}

test('encrypted backup: turn on, upload after a workout, wipe, restore', async ({ page }) => {
	await addAuthenticator(page, true);
	await importBackup(page, demoBackup());

	await openMenu(page);
	await menu(page).getByRole('button', { name: 'Turn on backup' }).click();
	await expect(menu(page).getByText('Encrypted on this phone')).toBeVisible();
	await expect(menu(page).getByText(/^Last backup:/)).toBeVisible();
	await closeMenu(page);

	const upload = page.waitForResponse(isUpload);
	await finishQuickPull(page);
	expect((await upload).status()).toBe(200);

	const stored = await storedBackup(page);
	expect(stored.encrypted).toBe(true);
	expect(stored.text).not.toContain('Demo Day');
	expect(stored.text).not.toContain('Quick Pull');

	await wipeAndRestore(page);

	await page.reload();
	await openMenu(page);
	await expect(menu(page).getByText('Encrypted on this phone')).toBeVisible();
	const again = page.waitForResponse(isUpload);
	await menu(page).getByRole('button', { name: 'Back up now' }).click();
	expect((await again).status()).toBe(200);
	await expect(menu(page).getByRole('button', { name: 'Back up now' })).toBeEnabled();
	expect((await storedBackup(page)).encrypted).toBe(true);
});

test('without PRF the backup is plain, protected by the passkey, and still restores', async ({
	page
}) => {
	await addAuthenticator(page, false);
	await importBackup(page, demoBackup());

	await openMenu(page);
	await menu(page).getByRole('button', { name: 'Turn on backup' }).click();
	await expect(
		menu(page).getByText(
			"Your phone can't encrypt the backup. It's protected by your passkey only."
		)
	).toBeVisible();
	await closeMenu(page);

	const upload = page.waitForResponse(isUpload);
	await finishQuickPull(page);
	expect((await upload).status()).toBe(200);
	const stored = await storedBackup(page);
	expect(stored.encrypted).toBe(false);

	await wipeAndRestore(page);
});

test('turning backup off deletes the server copy and signs the phone out', async ({ page }) => {
	await addAuthenticator(page, true);
	await importBackup(page, demoBackup());
	await openMenu(page);
	await menu(page).getByRole('button', { name: 'Turn on backup' }).click();
	await expect(menu(page).getByText('Encrypted on this phone')).toBeVisible();

	await menu(page).getByRole('button', { name: 'Turn off backup' }).click();
	await expect(menu(page).getByText('This deletes the backup from the server.')).toBeVisible();
	await menu(page).getByRole('button', { name: 'Yes, delete it' }).click();
	await expect(menu(page).getByRole('button', { name: 'Turn on backup' })).toBeVisible();

	const status = await page.evaluate(async () => (await fetch('/api/backup')).status);
	expect(status).toBe(401);
});

test('restore with a passkey that has no backup says so', async ({ page }) => {
	await addAuthenticator(page, true);
	await page.route('**/api/backup', (route) =>
		route.request().method() === 'PUT' ? route.abort() : route.fallback()
	);
	await openMenu(page);
	await menu(page).getByRole('button', { name: 'Turn on backup' }).click();
	await expect(menu(page).getByText('Not backed up yet')).toBeVisible();
	await expect(
		menu(page).getByText("That didn't work. Check the connection and try again.")
	).toBeVisible();

	await menu(page).getByRole('button', { name: 'Clear all data' }).click();
	await menu(page).getByRole('button', { name: 'Yes, clear all' }).click();
	await menu(page).getByRole('button', { name: 'Restore from backup' }).click();
	await expect(menu(page).getByText('No backup found for this passkey.')).toBeVisible();
	await expect(menu(page).getByText('This backup holds')).toHaveCount(0);
});

test('the API answers without a session and the app still loads from the same origin', async ({
	request
}) => {
	for (const method of ['GET', 'PUT', 'DELETE'] as const) {
		const res = await request.fetch('/api/backup', { method });
		expect(res.status()).toBe(401);
		expect(res.headers()['content-type']).toContain('application/json');
	}
	const home = await request.get('/app/');
	expect(home.status()).toBe(200);
	expect(home.headers()['content-type']).toContain('text/html');
	const old = await request.get('/me', { maxRedirects: 0 });
	expect(old.status()).toBe(301);
	expect(old.headers()['location']).toBe('/app/me');
});

test('the service worker never caches /api requests', async ({ page }) => {
	await open(page, '/');
	await page.evaluate(() => navigator.serviceWorker.ready);
	await page.reload();
	await expect(page.locator('html[data-ready="true"]')).toHaveCount(1);
	expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

	const cached = await page.evaluate(async () => {
		await (await fetch('/api/backup')).text();
		const urls: string[] = [];
		for (const name of await caches.keys()) {
			for (const req of await (await caches.open(name)).keys()) urls.push(req.url);
		}
		return urls.filter((u) => u.includes('/api/'));
	});
	expect(cached).toEqual([]);
});

test('the old offline worker at the root removes itself and its cache', async ({ page }) => {
	await open(page, '/');
	await page.evaluate(() => navigator.serviceWorker.ready);
	const left = await page.evaluate(async () => {
		await (await caches.open('brute-1700000000000')).put('/old', new Response('old'));
		await navigator.serviceWorker.register('/service-worker.js', { scope: '/' });
		for (let i = 0; i < 50; i++) {
			const scopes = (await navigator.serviceWorker.getRegistrations()).map((r) => r.scope);
			const names = await caches.keys();
			if (
				!scopes.some((s) => new URL(s).pathname === '/') &&
				!names.includes('brute-1700000000000')
			) {
				return { scopes, names };
			}
			await new Promise((done) => setTimeout(done, 100));
		}
		return null;
	});
	expect(left).not.toBeNull();
	expect(left!.scopes.map((s) => new URL(s).pathname)).toEqual(['/app/']);
	expect(left!.names.some((n) => n.startsWith('brute-app-'))).toBe(true);
});
