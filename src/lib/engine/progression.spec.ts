import { describe, expect, it } from 'vitest';
import { emptySetLog } from '../model/factory.ts';
import type { Rating, SideMode, Target } from '../model/types.ts';
import { suggest, type HandEdit, type HistoryEntry, type Suggestion } from './progression.ts';

interface Setup {
	sets: number;
	repMin: number;
	repMax?: number;
	kg: number | number[];
	priority?: boolean;
	sideMode?: SideMode;
	goal?: number;
}

function target(s: Setup): Target {
	const list = Array.isArray(s.kg) ? s.kg : [s.kg];
	const weights = Array.from({ length: s.sets }, (_, i) => list[Math.min(i, list.length - 1)]);
	return {
		exerciseId: 'db-press',
		sets: weights.map((kg) => ({ weightG: Math.round(kg * 1000) })),
		repMin: s.repMin,
		repMax: s.repMax ?? s.repMin,
		minutes: null,
		sideMode: s.sideMode ?? 'both',
		load: 'total',
		weightEditedAt: null
	};
}

let clock = 0;
function at(): string {
	clock += 1;
	return new Date(Date.UTC(2026, 0, 1, 0, clock)).toISOString();
}

function session(
	s: Setup,
	done: (number | { l: number; r: number })[],
	rating: Rating | null
): HistoryEntry {
	const t = target(s);
	const when = at();
	const goal = s.goal ?? s.repMin;
	const sets = t.sets.map((planned, i) => {
		const d = done[i];
		if (d === undefined) return emptySetLog({ weightG: planned.weightG, goalReps: goal });
		if (typeof d === 'number') {
			return emptySetLog({ weightG: planned.weightG, goalReps: goal, reps: d, doneAt: when });
		}
		return emptySetLog({
			weightG: planned.weightG,
			goalReps: goal,
			repsLeft: d.l,
			repsRight: d.r,
			doneAt: when,
			leftDoneAt: when,
			rightDoneAt: when
		});
	});
	return {
		at: when,
		sessionId: `s${clock}`,
		date: '2026-01-01',
		target: t,
		priority: s.priority ?? false,
		sets,
		rating
	};
}

function next(
	s: Setup,
	history: HistoryEntry[],
	stepKg: number,
	edits: HandEdit[] = [],
	nextSets?: number
): Suggestion {
	const t = target({ ...s, sets: nextSets ?? s.sets });
	return suggest({
		card: { target: t, priority: s.priority ?? false },
		mode: 'weight_reps',
		stepG: Math.round(stepKg * 1000),
		history,
		edits
	});
}

const kg = (g: (number | null)[]) => g.map((w) => (w === null ? null : w / 1000));

describe('section 8 required cases', () => {
	const normal12: Setup = { sets: 3, repMin: 12, kg: 10 };
	const normal10: Setup = { sets: 3, repMin: 10, kg: 10 };
	const range: Setup = { sets: 3, repMin: 10, repMax: 12, kg: 10 };
	const prio: Setup = { sets: 4, repMin: 10, repMax: 12, kg: 40, priority: true };

	it('1: normal 3x12 10 kg step 1, 12/12/12 rated 1 -> 12 kg goal 12', () => {
		const r = next(normal12, [session(normal12, [12, 12, 12], 1)], 1);
		expect(kg(r.weightsG)).toEqual([12, 12, 12]);
		expect(r.goalReps).toBe(12);
	});

	it('2: normal 3x12 10 kg step 2, 12/12/12 rated 1 -> 12 kg goal 12 (cap)', () => {
		const r = next(normal12, [session(normal12, [12, 12, 12], 1)], 2);
		expect(kg(r.weightsG)).toEqual([12, 12, 12]);
		expect(r.goalReps).toBe(12);
	});

	it('3: normal 3x12 10 kg step 1, 12/12/12 rated 2 -> 11 kg goal 12', () => {
		const r = next(normal12, [session(normal12, [12, 12, 12], 2)], 1);
		expect(kg(r.weightsG)).toEqual([11, 11, 11]);
		expect(r.goalReps).toBe(12);
	});

	it('4: normal 3x12 10 kg step 0.5, 12/12/12 rated 3 -> 10.5 kg goal 12', () => {
		const r = next(normal12, [session(normal12, [12, 12, 12], 3)], 0.5);
		expect(kg(r.weightsG)).toEqual([10.5, 10.5, 10.5]);
		expect(r.goalReps).toBe(12);
	});

	it('5: normal 3x12 10 kg step 1, 12/12/12 rated 4 -> 10 kg goal 12', () => {
		const r = next(normal12, [session(normal12, [12, 12, 12], 4)], 1);
		expect(kg(r.weightsG)).toEqual([10, 10, 10]);
		expect(r.goalReps).toBe(12);
	});

	it('6: normal 3x12 10 kg step 1, 12/12/12 rated 5 -> 10 kg goal 12', () => {
		const r = next(normal12, [session(normal12, [12, 12, 12], 5)], 1);
		expect(kg(r.weightsG)).toEqual([10, 10, 10]);
		expect(r.goalReps).toBe(12);
	});

	it('7: normal 3x10 10 kg step 1, 10/10/9 rated 3 -> 10 kg goal 10, "Beat 9 reps on set 3"', () => {
		const r = next(normal10, [session(normal10, [10, 10, 9], 3)], 1);
		expect(kg(r.weightsG)).toEqual([10, 10, 10]);
		expect(r.goalReps).toBe(10);
		expect(r.badges).toContain('🎯 Beat 9 reps on set 3');
	});

	it('8: normal 3x10 10 kg step 1, 10/10/9 rated 1 -> 10 kg goal 10', () => {
		const r = next(normal10, [session(normal10, [10, 10, 9], 1)], 1);
		expect(kg(r.weightsG)).toEqual([10, 10, 10]);
		expect(r.goalReps).toBe(10);
	});

	it('9: normal 3x10-12 10 kg step 1, 10/10/10 rated 3 -> 10 kg goal 11', () => {
		const r = next(range, [session(range, [10, 10, 10], 3)], 1);
		expect(kg(r.weightsG)).toEqual([10, 10, 10]);
		expect(r.goalReps).toBe(11);
		expect(r.badges).toContain('✨ Aim for 11 reps');
	});

	it('10: normal 3x10-12 10 kg step 1, 10/10/10 rated 2 -> 11 kg goal 10', () => {
		const r = next(range, [session(range, [10, 10, 10], 2)], 1);
		expect(kg(r.weightsG)).toEqual([11, 11, 11]);
		expect(r.goalReps).toBe(10);
		expect(r.badges).toContain('✨ +1 kg from last time');
	});

	it('11: priority 4x10-12 40 kg step 2.5 goal 10, 10x4 rated 2 -> 40 kg goal 11', () => {
		const s = { ...prio, goal: 10 };
		const r = next(s, [session(s, [10, 10, 10, 10], 2)], 2.5);
		expect(kg(r.weightsG)).toEqual([40, 40, 40, 40]);
		expect(r.goalReps).toBe(11);
		expect(r.badges).toContain('★ Reps and clean form before weight');
	});

	it('12: priority 4x10-12 40 kg step 2.5, 10x4 rated 1 -> 42.5 kg goal 10', () => {
		const r = next(prio, [session(prio, [10, 10, 10, 10], 1)], 2.5);
		expect(kg(r.weightsG)).toEqual([42.5, 42.5, 42.5, 42.5]);
		expect(r.goalReps).toBe(10);
	});

	it('13: priority 4x10-12 40 kg step 2.5 goal 12, 12x4 rated 3 -> 42.5 kg goal 10', () => {
		const s = { ...prio, goal: 12 };
		const r = next(s, [session(s, [12, 12, 12, 12], 3)], 2.5);
		expect(kg(r.weightsG)).toEqual([42.5, 42.5, 42.5, 42.5]);
		expect(r.goalReps).toBe(10);
	});

	it('14: priority 4x10-12 40 kg step 2.5 goal 12, 12x4 rated 4 -> 40 kg goal 12', () => {
		const s = { ...prio, goal: 12 };
		const r = next(s, [session(s, [12, 12, 12, 12], 4)], 2.5);
		expect(kg(r.weightsG)).toEqual([40, 40, 40, 40]);
		expect(r.goalReps).toBe(12);
	});

	it('15: each leg 3x10 14 kg step 1, L8 R10 every set rated 2 -> 14 kg goal 10, "Bring left up to 10 reps"', () => {
		const s: Setup = { sets: 3, repMin: 10, kg: 14, sideMode: 'each_leg' };
		const side = { l: 8, r: 10 };
		const r = next(s, [session(s, [side, side, side], 2)], 1);
		expect(kg(r.weightsG)).toEqual([14, 14, 14]);
		expect(r.goalReps).toBe(10);
		expect(r.badges).toContain('🎯 Bring left up to 10 reps');
		expect(r.badges.some((b) => b.includes('set'))).toBe(false);
	});

	it('16: two sessions in a row 10/10/9, second rated 5 -> 10 kg goal 10, offer 9 kg', () => {
		const first = session(normal10, [10, 10, 9], 3);
		const second = session(normal10, [10, 10, 9], 5);
		const r = next(normal10, [first, second], 1);
		expect(kg(r.weightsG)).toEqual([10, 10, 10]);
		expect(r.goalReps).toBe(10);
		expect(r.offerStepDownG && kg(r.offerStepDownG)).toEqual([9, 9, 9]);
	});

	it('17: normal 3x10 10 kg step 1, only 2 sets done rated 3 -> 10 kg goal 10, "Finish set 3"', () => {
		const r = next(normal10, [session(normal10, [10, 10], 3)], 1);
		expect(kg(r.weightsG)).toEqual([10, 10, 10]);
		expect(r.goalReps).toBe(10);
		expect(r.badges).toContain('🎯 Finish set 3');
	});

	it('18: normal 3x12 10 kg step 1, 12/12/12 no rating -> 10 kg goal 12', () => {
		const r = next(normal12, [session(normal12, [12, 12, 12], null)], 1);
		expect(kg(r.weightsG)).toEqual([10, 10, 10]);
		expect(r.goalReps).toBe(12);
	});
});

describe('extra engine rules', () => {
	it('adds the same increase to each set’s own lifted weight', () => {
		const s: Setup = { sets: 3, repMin: 10, kg: [20, 22.5, 25] };
		const r = next(s, [session(s, [10, 10, 10], 2)], 2.5);
		expect(kg(r.weightsG)).toEqual([22.5, 25, 27.5]);
	});

	it('does not offer a step down after a single miss', () => {
		const s: Setup = { sets: 3, repMin: 10, kg: 10 };
		const r = next(s, [session(s, [10, 10, 9], 5)], 1);
		expect(r.offerStepDownG).toBeNull();
	});

	it('does not offer a step down when the two misses were at different weights', () => {
		const a: Setup = { sets: 3, repMin: 10, kg: 9 };
		const b: Setup = { sets: 3, repMin: 10, kg: 10 };
		const r = next(b, [session(a, [10, 10, 9], 4), session(b, [10, 10, 9], 4)], 1);
		expect(r.offerStepDownG).toBeNull();
	});

	it('suggests no weight change when no weight was logged', () => {
		const s: Setup = { sets: 3, repMin: 10, kg: 0 };
		const r = next(s, [session(s, [10, 10, 10], 1)], 1);
		expect(r.weightsG).toEqual([0, 0, 0]);
		expect(r.badges).toEqual([]);
	});

	it('copies the last set when the next session has more sets, and uses the first ones when fewer', () => {
		const s: Setup = { sets: 3, repMin: 10, kg: [10, 12, 14] };
		const history = [session(s, [10, 10, 10], 4)];
		expect(kg(next(s, history, 1, [], 5).weightsG)).toEqual([10, 12, 14, 14, 14]);
		expect(kg(next(s, history, 1, [], 2).weightsG)).toEqual([10, 12]);
	});

	it('ignores extra sets beyond the plan', () => {
		const s: Setup = { sets: 3, repMin: 10, kg: 10 };
		const entry = session(s, [10, 10, 10], 2);
		entry.sets.push(emptySetLog({ weightG: 10000, reps: 2, goalReps: 10, doneAt: entry.at }));
		const r = next(s, [entry], 1);
		expect(kg(r.weightsG)).toEqual([11, 11, 11]);
	});

	it('a never started card changes nothing', () => {
		const s: Setup = { sets: 3, repMin: 10, kg: 10 };
		const done = session(s, [10, 10, 10], 2);
		const untouched = session({ ...s, kg: 30 }, [], null);
		const r = next(s, [done, untouched], 1);
		expect(kg(r.weightsG)).toEqual([11, 11, 11]);
		expect(r.last).toBe(done);
	});

	it('a manual weight edit newer than the last session wins, with the goal back at repMin', () => {
		const s: Setup = { sets: 3, repMin: 10, repMax: 12, kg: 10 };
		const history = [session({ ...s, goal: 11 }, [11, 11, 11], 3)];
		const edit: HandEdit = { at: at(), weightsG: [15000, 15000, 15000] };
		const r = next(s, history, 1, [edit]);
		expect(r.source).toBe('edit');
		expect(kg(r.weightsG)).toEqual([15, 15, 15]);
		expect(r.goalReps).toBe(10);
	});

	it('a session newer than the manual edit wins', () => {
		const s: Setup = { sets: 3, repMin: 10, kg: 10 };
		const edit: HandEdit = { at: at(), weightsG: [15000, 15000, 15000] };
		const history = [session(s, [10, 10, 10], 2)];
		const r = next(s, history, 1, [edit]);
		expect(r.source).toBe('session');
		expect(kg(r.weightsG)).toEqual([11, 11, 11]);
	});

	it('an empty weight is never an edit', () => {
		const s: Setup = { sets: 3, repMin: 10, kg: 10 };
		const history = [session(s, [10, 10, 10], 2)];
		const edit: HandEdit = { at: at(), weightsG: [null, null, null] };
		const r = next(s, history, 1, [edit]);
		expect(r.source).toBe('session');
		expect(kg(r.weightsG)).toEqual([11, 11, 11]);
	});

	it('stores weights as whole grams with no floating point drift', () => {
		const s: Setup = { sets: 1, repMin: 10, kg: 0.1 };
		let history = [session(s, [10], 2)];
		let r = next(s, history, 0.5);
		for (let i = 0; i < 20; i++) {
			const t = { ...s, kg: (r.weightsG[0] ?? 0) / 1000 };
			history = [...history, session(t, [10], 2)];
			r = next(t, history, 0.5);
		}
		expect(r.weightsG[0]).toBe(100 + 21 * 500);
		expect(Number.isInteger(r.weightsG[0])).toBe(true);
	});

	it('shows "Finish set" for an undone set before a later short set', () => {
		const s: Setup = { sets: 3, repMin: 10, kg: 10 };
		const entry = session(s, [10, 10, 8], 3);
		entry.sets[1] = emptySetLog({ weightG: 10000, goalReps: 10 });
		const r = next(s, [entry], 1);
		expect(r.badges).toContain('🎯 Finish set 2');
	});

	it('names the first failing set when several fail', () => {
		const s: Setup = { sets: 3, repMin: 10, kg: 10 };
		const r = next(s, [session(s, [10, 8, 7], 3)], 1);
		expect(r.badges).toEqual(['🎯 Beat 8 reps on set 2']);
	});

	it('bodyweight max shows the best set to beat and no weight change', () => {
		const t = target({ sets: 3, repMin: 10, kg: 0 });
		const entry = session({ sets: 3, repMin: 10, kg: 0 }, [14, 12, 10], 3);
		const r = suggest({
			card: { target: t, priority: false },
			mode: 'bodyweight_max',
			stepG: 1000,
			history: [entry],
			edits: []
		});
		expect(r.badges).toEqual(['🎯 Beat 14']);
		expect(r.weightsG).toEqual([0, 0, 0]);
	});

	it('timed hold shows the longest hold to beat', () => {
		const s: Setup = { sets: 2, repMin: 10, kg: 20 };
		const entry = session(s, [], null);
		entry.sets = entry.sets.map((set, i) => ({ ...set, seconds: 25 + i * 5, doneAt: entry.at }));
		const r = suggest({
			card: { target: target(s), priority: false },
			mode: 'timed_hold',
			stepG: 1000,
			history: [entry],
			edits: []
		});
		expect(r.badges).toEqual(['🎯 Beat 30s']);
		expect(kg(r.weightsG)).toEqual([20, 20]);
	});
});
