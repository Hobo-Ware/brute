import { describe, expect, it } from 'vitest';
import { signInUrl } from './signInUrl.ts';

describe('signInUrl', () => {
	it('points at the shared sign-in page and returns to the given page', () => {
		const url = new URL(signInUrl('https://brute.hoboware.dev/app/me?tab=1'));
		expect(url.origin).toBe('https://auth.hoboware.dev');
		expect(url.searchParams.get('return_to')).toBe('https://brute.hoboware.dev/app/me?tab=1');
	});
});
