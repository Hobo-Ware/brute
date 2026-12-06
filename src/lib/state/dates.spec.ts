import { describe, expect, it } from 'vitest';
import { firstOfMonth, localDay, weekOffset } from './dates.ts';

describe('week and month steps', () => {
	it('counts whole weeks between two days, across a clock change', () => {
		const sun = new Date(2026, 2, 29, 12);
		expect(weekOffset(sun, new Date(2026, 2, 30, 8))).toBe(1);
		expect(weekOffset(sun, new Date(2026, 2, 23))).toBe(0);
		expect(weekOffset(sun, new Date(2026, 1, 25))).toBe(-4);
	});

	it('steps to the first day of another month, across a year', () => {
		const day = new Date(2026, 11, 31);
		expect(localDay(firstOfMonth(day))).toBe('2026-12-01');
		expect(localDay(firstOfMonth(day, 1))).toBe('2027-01-01');
		expect(localDay(firstOfMonth(day, -12))).toBe('2025-12-01');
	});
});
