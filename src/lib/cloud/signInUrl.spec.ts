import { describe, expect, it } from 'vitest';
import { signInUrl, signOutUrl } from './signInUrl.ts';

describe('signInUrl', () => {
	it('points at the shared sign-in page and returns to the given page', () => {
		const url = new URL(signInUrl('https://brute.hoboware.dev/app/me?tab=1'));
		expect(url.origin).toBe('https://auth.hoboware.dev');
		expect(url.searchParams.get('return_to')).toBe('https://brute.hoboware.dev/app/me?tab=1');
	});
});

describe('signOutUrl', () => {
	it('points at the shared sign-out page and returns to the given page', () => {
		const url = new URL(signOutUrl('https://brute.hoboware.dev/app/me?tab=1'));
		expect(url.origin).toBe('https://auth.hoboware.dev');
		expect(url.pathname).toBe('/sign-out');
		expect(url.searchParams.get('return_to')).toBe('https://brute.hoboware.dev/app/me?tab=1');
	});
});
