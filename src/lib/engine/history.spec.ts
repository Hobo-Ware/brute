import { describe, expect, it } from 'vitest';
import { emptySetLog, newCard } from '../model/factory.ts';
import type { Card, Exercise, Routine, Session, Straps } from '../model/types.ts';
import { buildEdits, buildHistory, suggestFor, type ProgressContext } from './history.ts';

const press: Exercise = {
	id: 'db-press',
	name: 'Dumbbell Press',
	muscle: 'chest',
	equipment: 'dumbbell',
	mode: 'weight_reps',
	sideMode: 'both',
	load: 'two_dumbbells',
	stepG: 1000,
	custom: false
};
const lookup = (id: string) => (id === press.id ? press : undefined);

function card(straps: Straps = 'unset', kg = 10): Card {
	const c = newCard(press);
	c.straps = straps;
	c.target = {
		...c.target!,
		repMin: 10,
		repMax: 10,
		sets: [{ weightG: kg * 1000 }, { weightG: kg * 1000 }, { weightG: kg * 1000 }]
	};
	return c;
}

function sessionWith(id: string, routineId: string, c: Card, startedAt: string): Session {
	return {
		id,
		routineId,
		routineName: routineId,
		color: '#FF7A6B',
		date: startedAt.slice(0, 10),
		startedAt,
		finishedAt: startedAt,
		restEndsAt: null,
		blocks: [
			{
				id: 'b',
				logs: [
					{
						card: c,
						exerciseId: press.id,
						rating: 2,
						completedAt: startedAt,
						sets: c.target!.sets.map((s) =>
							emptySetLog({ weightG: s.weightG, goalReps: 10, reps: 10, doneAt: startedAt })
						)
					}
				]
			}
		]
	};
}

function routine(id: string, cards: Card[]): Routine {
	return { id, name: id, color: '#FF7A6B', blocks: cards.map((c) => ({ id: c.id, cards: [c] })) };
}

function ctx(sessions: Session[], routines: Routine[]): ProgressContext {
	return { lookup, history: buildHistory(sessions, lookup), edits: buildEdits(routines, lookup) };
}

describe('shared history', () => {
	it('shares progress between routines for the same progress key', () => {
		const upper = card();
		const full = card();
		const c = ctx([sessionWith('s1', 'upper', upper, '2026-01-05T10:00:00.000Z')], []);
		const s = suggestFor(full, full.target!, c);
		expect(s?.weightsG).toEqual([11000, 11000, 11000]);
		expect(s?.source).toBe('session');
	});

	it('keeps lifts with straps and without straps apart', () => {
		const withStraps = card('with');
		const without = card('without', 20);
		const c = ctx([sessionWith('s1', 'upper', withStraps, '2026-01-05T10:00:00.000Z')], []);
		const s = suggestFor(without, without.target!, c);
		expect(s?.source).toBe('none');
		expect(s?.weightsG).toEqual([20000, 20000, 20000]);
	});

	it('a hand edit on a card in another routine beats older history', () => {
		const logged = card();
		const edited = card('unset', 15);
		edited.target!.weightEditedAt = '2026-01-06T10:00:00.000Z';
		const other = card('unset', 0);
		other.target!.sets = other.target!.sets.map(() => ({ weightG: null }));
		const c = ctx(
			[sessionWith('s1', 'upper', logged, '2026-01-05T10:00:00.000Z')],
			[routine('a', [edited]), routine('b', [other])]
		);
		const s = suggestFor(other, other.target!, c);
		expect(s?.source).toBe('edit');
		expect(s?.weightsG).toEqual([15000, 15000, 15000]);
	});

	it('can leave out the active session', () => {
		const c = card();
		const sessions = [sessionWith('s1', 'upper', c, '2026-01-05T10:00:00.000Z')];
		const history = buildHistory(sessions, lookup, 's1');
		expect(history.size).toBe(0);
	});
});
