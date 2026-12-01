import { describe, expect, it } from 'vitest';
import { ACCENTS, DEFAULT_ACCENT, INK, contrast, normalizeColor } from './colors.ts';

describe('accent colors', () => {
	it('offers at least 8 colors including coral, mint and lilac', () => {
		expect(ACCENTS.length).toBeGreaterThanOrEqual(8);
		const ids = ACCENTS.map((a) => a.id);
		expect(ids).toEqual(expect.arrayContaining(['coral', 'mint', 'lilac']));
	});

	it.each(ACCENTS)('$name keeps ink text at WCAG AA contrast', ({ hex }) => {
		expect(contrast(INK, hex)).toBeGreaterThanOrEqual(4.5);
	});
});

describe('normalizeColor', () => {
	it('keeps a hex color', () => {
		expect(normalizeColor('#5fd3a8')).toBe('#5FD3A8');
	});

	it('maps a palette name to its color', () => {
		expect(normalizeColor('Mint')).toBe('#5FD3A8');
		expect(normalizeColor('lilac')).toBe('#B79CFF');
	});

	it('falls back to coral for anything else', () => {
		expect(normalizeColor('chartreuse')).toBe(DEFAULT_ACCENT);
		expect(normalizeColor('#12345')).toBe(DEFAULT_ACCENT);
	});
});
