import { expect, test } from '@playwright/test';
import { open } from './helpers.ts';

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
