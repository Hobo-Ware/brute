import { describe, expect, it } from 'vitest';
import { ACCENTS, INK, contrast } from './colors.ts';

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
