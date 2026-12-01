import { describe, expect, it } from 'vitest';
import { LIBRARY } from './library.ts';
import { EQUIPMENT_GROUPS, MUSCLES, STEPS_G } from './types.ts';

describe('premade library', () => {
	it('holds about 80 exercises with unique IDs and names', () => {
		expect(LIBRARY.length).toBeGreaterThanOrEqual(75);
		expect(LIBRARY.length).toBeLessThanOrEqual(100);
		expect(new Set(LIBRARY.map((e) => e.id)).size).toBe(LIBRARY.length);
		expect(new Set(LIBRARY.map((e) => e.name)).size).toBe(LIBRARY.length);
	});

	it.each(MUSCLES)('covers $label', ({ id }) => {
		expect(LIBRARY.some((e) => e.muscle === id)).toBe(true);
	});

	it.each(EQUIPMENT_GROUPS)('covers $label', ({ members }) => {
		expect(LIBRARY.some((e) => (members as readonly string[]).includes(e.equipment))).toBe(true);
	});

	it('uses only allowed weight steps', () => {
		for (const e of LIBRARY) expect(STEPS_G).toContain(e.stepG);
	});

	it('uses the duration mode for cardio', () => {
		for (const e of LIBRARY.filter((x) => x.muscle === 'cardio')) expect(e.mode).toBe('duration');
	});
});
