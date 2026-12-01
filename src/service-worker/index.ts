import { self } from '$app/service-worker';
import { immutable, assets, prerendered } from '$app/manifest';
import { version } from '$app/env';

const CACHE = `brute-${version}`;
const scope = () => self.registration.scope;
const toUrl = (path: string) => new URL(path, scope()).href;

self.addEventListener('install', (event) => {
	const files = [...immutable, ...assets, ...prerendered].map((file) => toUrl(file.path));
	event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll([...new Set(files)])));
});

self.addEventListener('activate', (event) => {
	event.waitUntil(
		(async () => {
			for (const key of await caches.keys()) {
				if (key !== CACHE) await caches.delete(key);
			}
			await self.clients.claim();
		})()
	);
});

self.addEventListener('message', (event) => {
	if (event.data === 'skip-waiting') void self.skipWaiting();
});

async function respond(request: Request): Promise<Response> {
	const cache = await caches.open(CACHE);
	const url = new URL(request.url);
	url.search = '';
	url.hash = '';

	const cached = await cache.match(url.href);
	if (cached) return cached;

	if (request.mode === 'navigate') {
		const page = (await cache.match(`${url.href}.html`)) ?? (await cache.match(toUrl('')));
		if (page) return page;
	}

	return fetch(request);
}

self.addEventListener('fetch', (event) => {
	const request = event.request;
	if (request.method !== 'GET') return;
	const url = new URL(request.url);
	if (url.origin !== self.location.origin) return;
	if (url.pathname.startsWith('/api/')) return;
	event.respondWith(respond(request));
});
