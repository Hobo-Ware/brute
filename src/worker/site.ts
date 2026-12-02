export const SITE_ORIGIN = 'https://hobo-ware.github.io/brute';
export const APP_BASE = '/app';

const OLD_APP_PATHS = new Set(['/me', '/routines', '/routine', '/workout', '/summary']);

const RETIRE_OLD_WORKER = `self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
	event.waitUntil(
		(async () => {
			for (const key of await caches.keys()) {
				if (!key.startsWith('brute-app-')) await caches.delete(key);
			}
			await self.registration.unregister();
			for (const client of await self.clients.matchAll({ type: 'window' })) {
				client.navigate(client.url);
			}
		})()
	);
});
`;

export type Route =
	| { kind: 'app' }
	| { kind: 'redirect'; location: string }
	| { kind: 'retire-worker' }
	| { kind: 'site'; upstream: string };

export function route(url: URL): Route {
	const path = url.pathname;
	if (path === APP_BASE) return { kind: 'redirect', location: `${APP_BASE}/${url.search}` };
	if (path.startsWith(`${APP_BASE}/`)) return { kind: 'app' };
	if (path === '/service-worker.js') return { kind: 'retire-worker' };
	if (OLD_APP_PATHS.has(path))
		return { kind: 'redirect', location: `${APP_BASE}${path}${url.search}` };
	return { kind: 'site', upstream: `${SITE_ORIGIN}${path}${url.search}` };
}

export function retireWorkerResponse(): Response {
	return new Response(RETIRE_OLD_WORKER, {
		headers: { 'content-type': 'text/javascript', 'cache-control': 'no-cache' }
	});
}

export async function appResponse(request: Request, assets: Fetcher): Promise<Response> {
	const response = await assets.fetch(request);
	if (response.status !== 404 || request.method !== 'GET') return response;
	if (!request.headers.get('accept')?.includes('text/html')) return response;
	return assets.fetch(new Request(new URL(`${APP_BASE}/`, request.url), request));
}

export async function siteResponse(request: Request, upstream: string): Promise<Response> {
	if (request.method !== 'GET' && request.method !== 'HEAD') {
		return new Response('Method not allowed', { status: 405 });
	}
	const response = await fetch(upstream, {
		method: request.method,
		redirect: 'manual',
		cf: { cacheEverything: true, cacheTtl: 300 }
	});
	const headers = new Headers(response.headers);
	const location = headers.get('location');
	if (location?.startsWith(SITE_ORIGIN)) {
		headers.set('location', location.slice(SITE_ORIGIN.length) || '/');
	}
	headers.set('x-content-type-options', 'nosniff');
	headers.set('referrer-policy', 'strict-origin-when-cross-origin');
	return new Response(response.body, { status: response.status, headers });
}
