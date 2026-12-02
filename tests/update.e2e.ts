import { cp, mkdtemp, readFile, rm, appendFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

const TYPES: Record<string, string> = {
	'.html': 'text/html',
	'.js': 'text/javascript',
	'.css': 'text/css',
	'.json': 'application/json',
	'.webmanifest': 'application/manifest+json',
	'.svg': 'image/svg+xml',
	'.png': 'image/png',
	'.woff2': 'font/woff2'
};

async function serve(root: string): Promise<{ server: Server; url: string }> {
	const server = createServer((request, response) => {
		void (async () => {
			const path = normalize(decodeURIComponent(new URL(request.url ?? '/', 'http://x').pathname));
			const candidates = [path, `${path}.html`, join(path, 'index.html'), '/index.html'];
			for (const candidate of candidates) {
				try {
					const body = await readFile(join(root, candidate));
					response.writeHead(200, {
						'content-type': TYPES[extname(candidate)] ?? 'application/octet-stream',
						'cache-control': 'no-cache'
					});
					response.end(body);
					return;
				} catch {
					continue;
				}
			}
			response.writeHead(404).end();
		})();
	});
	await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
	const address = server.address();
	if (!address || typeof address === 'string') throw new Error('no port');
	return { server, url: `http://127.0.0.1:${address.port}` };
}

async function controlled(page: Page) {
	await page.evaluate(() => navigator.serviceWorker.ready);
	await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
}

test('an open app switches to a new version by itself', async ({ page }) => {
	const root = await mkdtemp(join(tmpdir(), 'brute-update-'));
	await cp('build', root, { recursive: true });
	const { server, url } = await serve(root);
	try {
		await page.goto(`${url}/app/`);
		await expect(page.locator('html[data-ready="true"]')).toHaveCount(1);
		await controlled(page);
		await page.reload();
		await controlled(page);
		await page.evaluate(() => ((window as unknown as { stale: boolean }).stale = true));

		const reloaded = page.waitForEvent('load', { timeout: 15_000 });
		await appendFile(join(root, 'app', 'service-worker.js'), '\nconst next = 1;\n');
		await page.evaluate(() => {
			void navigator.serviceWorker.ready.then((registration) => registration.update());
		});

		await reloaded;
		expect(
			await page.evaluate(() => (window as unknown as { stale?: boolean }).stale ?? false)
		).toBe(false);
		await expect(page.locator('html[data-ready="true"]')).toHaveCount(1);
	} finally {
		await new Promise((done) => server.close(done));
		await rm(root, { recursive: true, force: true });
	}
});
