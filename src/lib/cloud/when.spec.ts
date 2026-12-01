import { describe, expect, it } from 'vitest';
import { agoText } from './when.ts';

const now = new Date('2026-03-10T12:00:00.000Z');
const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();

describe('agoText', () => {
	it('says now for the last minute', () => {
		expect(agoText(ago(20_000), now, 'en')).toBe('now');
	});

	it('counts minutes, hours and days', () => {
		expect(agoText(ago(5 * 60_000), now, 'en')).toBe('5 minutes ago');
		expect(agoText(ago(3 * 3_600_000), now, 'en')).toBe('3 hours ago');
		expect(agoText(ago(2 * 86_400_000), now, 'en')).toBe('2 days ago');
	});

	it('switches to a date after a week', () => {
		expect(agoText(ago(20 * 86_400_000), now, 'en')).toBe('Feb 18, 2026');
	});

	it('follows the language', () => {
		expect(agoText(ago(5 * 60_000), now, 'ru')).toBe('5 минут назад');
	});
});
