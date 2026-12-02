import { describe, expect, it } from 'vitest';
import { route } from './site.ts';

const at = (path: string) => route(new URL(path, 'https://brute.hoboware.dev'));

describe('route', () => {
	it('serves the app under /app', () => {
		expect(at('/app/')).toEqual({ kind: 'app' });
		expect(at('/app/me')).toEqual({ kind: 'app' });
		expect(at('/app/_app/immutable/entry/start.js')).toEqual({ kind: 'app' });
	});

	it('adds the slash to /app so the offline worker covers it', () => {
		expect(at('/app')).toEqual({ kind: 'redirect', location: '/app/' });
	});

	it('sends old app links to /app and keeps the query', () => {
		expect(at('/me')).toEqual({ kind: 'redirect', location: '/app/me' });
		expect(at('/routine?id=abc')).toEqual({ kind: 'redirect', location: '/app/routine?id=abc' });
	});

	it('retires the old offline worker at the root', () => {
		expect(at('/service-worker.js')).toEqual({ kind: 'retire-worker' });
	});

	it('passes everything else to the presentation site', () => {
		expect(at('/')).toEqual({ kind: 'site', upstream: 'https://hobo-ware.github.io/brute/' });
		expect(at('/img/week.webp')).toEqual({
			kind: 'site',
			upstream: 'https://hobo-ware.github.io/brute/img/week.webp'
		});
	});

	it('does not treat a path that only starts with app as the app', () => {
		expect(at('/apple').kind).toBe('site');
	});
});
