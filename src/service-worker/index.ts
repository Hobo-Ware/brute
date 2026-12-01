import { self } from '$app/service-worker';
import { immutable, assets, prerendered } from '$app/manifest';
import { version } from '$app/env';

const CACHE = `liftpop-${version}`;
const PRECACHE = [...immutable, ...assets, ...prerendered].map((file) => file.path);
const SHELL = 'index.html';

self.addEventListener('install', (event) => {
	event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)));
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
	const url = new URL(request.url);
	const cache = await caches.open(CACHE);
	const path = url.pathname.replace(/^\//, '');

	const cached = (await cache.match(path)) ?? (await cache.match(request, { ignoreSearch: true }));
	if (cached) return cached;

	if (request.mode === 'navigate') {
		const page = (await cache.match(`${path}.html`)) ?? (await cache.match(SHELL));
		if (page) return page;
	}

	return fetch(request);
}

self.addEventListener('fetch', (event) => {
	const request = event.request;
	if (request.method !== 'GET') return;
	if (new URL(request.url).origin !== self.location.origin) return;
	event.respondWith(respond(request));
});
