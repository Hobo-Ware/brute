import { describe, expect, it } from 'vitest';
import type { BodyDay, Phase } from '../model/types.ts';
import {
	currentPhase,
	dayCount,
	emptyDay,
	lastMeasuredDate,
	latestValue,
	lengthOf,
	phaseOn,
	phaseColor,
	phaseRows,
	rowsBeforePhases,
	smoothWeight,
	startPhase,
	summarize,
	trendShape,
	verdict,
	weeklyGroups
} from './phases.ts';

function day(date: string, patch: Partial<BodyDay> = {}): BodyDay {
	return { ...emptyDay(date), ...patch };
}

function run(start: string, kcals: (number | null)[], weights: (number | null)[] = []): BodyDay[] {
	const [y, m, d] = start.split('-').map(Number);
	return kcals.map((kcal, i) => {
		const date = new Date(Date.UTC(y, m - 1, d + i)).toISOString().slice(0, 10);
		return day(date, { kcal, weightG: weights[i] ?? null });
	});
}

describe('phase colors', () => {
	it('come from the app palette', () => {
		expect(phaseColor('deficit')).toBe('#6EC1FF');
		expect(phaseColor('gain')).toBe('#FF9F43');
		expect(phaseColor('recomp')).toBe('#B79CFF');
		expect(phaseColor('maintenance')).toBe('#5FD3A8');
		expect(phaseColor('recovery')).toBe('#E8C99B');
	});
});

describe('starting and changing phases', () => {
	it('starts the first phase today', () => {
		const out = startPhase([], 'deficit', '2026-03-10', 'a');
		expect(out).toEqual([{ id: 'a', kind: 'deficit', startDate: '2026-03-10', endDate: null }]);
	});

	it('does nothing when the same phase is chosen again', () => {
		const phases: Phase[] = [{ id: 'a', kind: 'gain', startDate: '2026-03-01', endDate: null }];
		expect(startPhase(phases, 'gain', '2026-03-10', 'b')).toEqual(phases);
	});

	it('ends the running phase yesterday and starts a new one today', () => {
		const phases: Phase[] = [{ id: 'a', kind: 'gain', startDate: '2026-03-01', endDate: null }];
		const out = startPhase(phases, 'maintenance', '2026-03-10', 'b');
		expect(out).toEqual([
			{ id: 'a', kind: 'gain', startDate: '2026-03-01', endDate: '2026-03-09' },
			{ id: 'b', kind: 'maintenance', startDate: '2026-03-10', endDate: null }
		]);
		expect(currentPhase(out)?.id).toBe('b');
	});

	it('only changes the kind when the phase started today', () => {
		const phases: Phase[] = [{ id: 'a', kind: 'gain', startDate: '2026-03-10', endDate: null }];
		expect(startPhase(phases, 'recovery', '2026-03-10', 'b')).toEqual([
			{ id: 'a', kind: 'recovery', startDate: '2026-03-10', endDate: null }
		]);
	});

	it('ends yesterday across a month and year boundary', () => {
		const phases: Phase[] = [{ id: 'a', kind: 'gain', startDate: '2025-12-01', endDate: null }];
		expect(startPhase(phases, 'deficit', '2026-01-01', 'b')[0].endDate).toBe('2025-12-31');
	});

	it('has no current phase before one is chosen', () => {
		expect(currentPhase([])).toBeNull();
	});
});

describe('which days belong to a phase', () => {
	const phases: Phase[] = [
		{ id: 'a', kind: 'deficit', startDate: '2026-03-03', endDate: '2026-03-05' },
		{ id: 'b', kind: 'maintenance', startDate: '2026-03-06', endDate: null }
	];
	const log = run('2026-03-01', [2000, 2000, 1800, 1700, 1900, 2100, 2200]);

	it('puts each day in the phase whose range holds it', () => {
		expect(phaseRows(log, phases[0]).map((d) => d.date)).toEqual([
			'2026-03-03',
			'2026-03-04',
			'2026-03-05'
		]);
		expect(phaseRows(log, phases[1]).map((d) => d.date)).toEqual(['2026-03-06', '2026-03-07']);
	});

	it('keeps earlier days in a group of their own', () => {
		expect(rowsBeforePhases(log, phases).map((d) => d.date)).toEqual(['2026-03-01', '2026-03-02']);
		expect(rowsBeforePhases(log, [])).toHaveLength(7);
		expect(rowsBeforePhases([], phases)).toEqual([]);
	});

	it('skips rows with nothing in them', () => {
		expect(phaseRows([day('2026-03-04')], phases[0])).toEqual([]);
	});
});

describe('phase on a day', () => {
	const phases: Phase[] = [
		{ id: 'a', kind: 'deficit', startDate: '2026-03-03', endDate: '2026-03-05' },
		{ id: 'b', kind: 'maintenance', startDate: '2026-03-06', endDate: null }
	];

	it('finds the phase whose range holds the day', () => {
		expect(phaseOn(phases, '2026-03-05')?.id).toBe('a');
		expect(phaseOn(phases, '2026-03-06')?.id).toBe('b');
		expect(phaseOn(phases, '2026-09-01')?.id).toBe('b');
		expect(phaseOn(phases, '2026-03-02')).toBeNull();
	});
});

describe('lengths', () => {
	it('counts both ends of a range', () => {
		expect(dayCount('2026-03-01', '2026-03-01')).toBe(1);
		expect(dayCount('2026-03-01', '2026-03-12')).toBe(12);
		expect(dayCount('2026-03-28', '2026-04-02')).toBe(6);
	});

	it('says days up to a month and months after', () => {
		expect(lengthOf(1)).toEqual({ unit: 'days', count: 1 });
		expect(lengthOf(12)).toEqual({ unit: 'days', count: 12 });
		expect(lengthOf(30)).toEqual({ unit: 'days', count: 30 });
		expect(lengthOf(31)).toEqual({ unit: 'months', count: 1 });
		expect(lengthOf(91)).toEqual({ unit: 'months', count: 3 });
		expect(lengthOf(400)).toEqual({ unit: 'months', count: 13 });
	});
});

describe('summary', () => {
	it('is empty for a phase with no logs', () => {
		expect(summarize([])).toEqual({
			loggedDays: 0,
			kcalDays: 0,
			weighedDays: 0,
			avgKcal: null,
			startWeightG: null,
			endWeightG: null,
			weightChangeG: null,
			changes: []
		});
	});

	it('handles a single day', () => {
		const s = summarize([day('2026-03-01', { kcal: 2050, weightG: 61_000 })]);
		expect(s).toMatchObject({
			loggedDays: 1,
			avgKcal: 2050,
			startWeightG: 61_000,
			endWeightG: 61_000,
			weightChangeG: 0
		});
	});

	it('averages calories over the days that have them and skips gaps', () => {
		const rows = [
			day('2026-03-01', { kcal: 2000, weightG: 61_000 }),
			day('2026-03-02', { weightG: 60_800 }),
			day('2026-03-05', { kcal: 2200 }),
			day('2026-03-09', { kcal: 1800, weightG: 60_200 })
		];
		const s = summarize(rows);
		expect(s.loggedDays).toBe(4);
		expect(s.kcalDays).toBe(3);
		expect(s.avgKcal).toBe(2000);
		expect(s.startWeightG).toBe(61_000);
		expect(s.endWeightG).toBe(60_200);
		expect(s.weightChangeG).toBe(-800);
		expect(s.weighedDays).toBe(3);
	});

	it('takes the first and last weight by date, not by input order', () => {
		const s = summarize([
			day('2026-03-09', { weightG: 60_200 }),
			day('2026-03-01', { weightG: 61_000 })
		]);
		expect(s.startWeightG).toBe(61_000);
		expect(s.endWeightG).toBe(60_200);
	});

	it('reports a measurement change only with two readings', () => {
		const s = summarize([
			day('2026-03-01', { waistMm: 800, hipsMm: 1000 }),
			day('2026-03-20', { waistMm: 780 }),
			day('2026-03-28', { waistMm: 785 })
		]);
		expect(s.changes).toEqual([{ id: 'waist', firstMm: 800, lastMm: 785, changeMm: -15 }]);
	});
});

describe('verdict', () => {
	const base = summarize(run('2026-03-01', [2000, 2000, 2000, 2000], [61_000, null, null, 61_400]));

	it('is missing without a target', () => {
		expect(verdict(base, null)).toBeNull();
	});

	it('is missing under three logged days', () => {
		expect(verdict(summarize(run('2026-03-01', [2000, 2000])), 2000)).toBeNull();
	});

	it('says on target within 5 percent, edges included', () => {
		const avg = (kcal: number) => summarize(run('2026-03-01', [kcal, kcal, kcal]));
		expect(verdict(avg(2100), 2000)?.calories).toBe('on');
		expect(verdict(avg(1900), 2000)?.calories).toBe('on');
		expect(verdict(avg(2101), 2000)?.calories).toBe('over');
		expect(verdict(avg(1899), 2000)?.calories).toBe('under');
	});

	it('reports the gap in whole percent', () => {
		const s = summarize(run('2026-03-01', [1840, 1840, 1840]));
		expect(verdict(s, 2000)).toMatchObject({ calories: 'under', caloriePct: 8 });
	});

	it('calls weight steady within 1 kg, edges included', () => {
		const weights = (a: number, b: number) =>
			summarize(run('2026-03-01', [2000, 2000, 2000], [a, null, b]));
		expect(verdict(weights(70_000, 71_000), 2000)?.weight).toBe('steady');
		expect(verdict(weights(70_000, 69_000), 2000)?.weight).toBe('steady');
		expect(verdict(weights(70_000, 71_001), 2000)?.weight).toBe('up');
		expect(verdict(weights(70_000, 68_400), 2000)).toMatchObject({ weight: 'down', weightKg: 1.6 });
	});

	it('skips the weight half with fewer than two weigh-ins', () => {
		const s = summarize(run('2026-03-01', [2000, 2000, 2000], [70_000, null, null]));
		expect(verdict(s, 2000)).toMatchObject({ calories: 'on', weight: null });
	});

	it('skips the calorie half when no day has calories', () => {
		const s = summarize(run('2026-03-01', [null, null, null], [70_000, 70_200, 70_100]));
		expect(verdict(s, 2000)).toMatchObject({ calories: null, weight: 'steady' });
	});

	it('is missing when there is nothing to judge', () => {
		const s = summarize([
			day('2026-03-01', { waistMm: 800 }),
			day('2026-03-02', { waistMm: 790 }),
			day('2026-03-03', { waistMm: 780 })
		]);
		expect(verdict(s, 2000)).toBeNull();
	});
});

describe('weeks', () => {
	it('groups by Monday week with averages and the days that were logged', () => {
		const rows = [
			day('2026-03-01', { kcal: 2000, weightG: 70_000 }),
			day('2026-03-02', { kcal: 2200, weightG: 70_400 }),
			day('2026-03-04', { kcal: 1800 }),
			day('2026-03-09', { weightG: 69_800 })
		];
		const weeks = weeklyGroups(rows);
		expect(weeks.map((w) => [w.weekStart, w.loggedDays])).toEqual([
			['2026-02-23', 1],
			['2026-03-02', 2],
			['2026-03-09', 1]
		]);
		expect(weeks[1]).toMatchObject({ avgKcal: 2000, avgWeightG: 70_400 });
		expect(weeks[2]).toMatchObject({ avgKcal: null, avgWeightG: 69_800 });
	});

	it('is empty with no rows', () => {
		expect(weeklyGroups([])).toEqual([]);
	});
});

describe('smoothed weight', () => {
	it('averages the logged weights inside the last seven days', () => {
		const rows = [
			day('2026-03-01', { weightG: 70_000 }),
			day('2026-03-02', { weightG: 71_000 }),
			day('2026-03-03'),
			day('2026-03-09', { weightG: 69_000 })
		];
		expect(smoothWeight(rows)).toEqual([
			{ date: '2026-03-01', valueG: 70_000 },
			{ date: '2026-03-02', valueG: 70_500 },
			{ date: '2026-03-09', valueG: 69_000 }
		]);
	});

	it('is empty without weights', () => {
		expect(smoothWeight([day('2026-03-01', { kcal: 2000 })])).toEqual([]);
	});

	it('draws nothing for no points, a dot for one and a curve for more', () => {
		expect(trendShape([], 200, 40, 4)).toEqual({ line: '', dots: [] });
		const one = trendShape([{ date: '2026-03-01', valueG: 70_000 }], 200, 40, 4);
		expect(one.line).toBe('');
		expect(one.dots).toEqual([{ x: 100, y: 20 }]);
		const many = trendShape(
			[
				{ date: '2026-03-01', valueG: 70_000 },
				{ date: '2026-03-08', valueG: 69_000 },
				{ date: '2026-03-15', valueG: 69_500 }
			],
			200,
			40,
			4
		);
		expect(many.line.startsWith('M4 4')).toBe(true);
		expect(many.line.match(/C/g)).toHaveLength(2);
		for (const dot of many.dots) {
			expect(dot.x).toBeGreaterThanOrEqual(4);
			expect(dot.x).toBeLessThanOrEqual(196);
			expect(dot.y).toBeGreaterThanOrEqual(4);
			expect(dot.y).toBeLessThanOrEqual(36);
		}
	});

	it('keeps a flat series in the middle', () => {
		const flat = trendShape(
			[
				{ date: '2026-03-01', valueG: 70_000 },
				{ date: '2026-03-08', valueG: 70_000 }
			],
			200,
			40,
			4
		);
		expect(flat.dots.map((d) => d.y)).toEqual([20, 20]);
	});
});

describe('lookups', () => {
	const log = [
		day('2026-03-01', { weightG: 70_000, waistMm: 800 }),
		day('2026-03-05', { weightG: 69_500 }),
		day('2026-03-09', { kcal: 2000 })
	];

	it('finds the last value on or before a day', () => {
		expect(latestValue(log, 'weightG', '2026-03-04')).toBe(70_000);
		expect(latestValue(log, 'weightG', '2026-03-31')).toBe(69_500);
		expect(latestValue(log, 'weightG', '2026-02-01')).toBeNull();
	});

	it('finds when the body was last measured', () => {
		expect(lastMeasuredDate(log)).toBe('2026-03-01');
		expect(lastMeasuredDate([day('2026-03-01', { kcal: 2000 })])).toBeNull();
	});
});
