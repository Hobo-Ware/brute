import { describe, expect, it } from 'vitest';
import { buildEdits, buildHistory, type ProgressContext } from '../engine/history.ts';
import { newBlock, newCard } from '../model/factory.ts';
import { LIBRARY } from '../model/library.ts';
import type { Card, Routine, Session } from '../model/types.ts';
import {
	applyOrder,
	createSession,
	doOtherToo,
	moveBlock,
	nextSet,
	orderChanged,
	pickForSlot,
	requiredDone,
	restAfterSet,
	shiftRest,
	swapAlternative,
	toggleHalf,
	toggleSet,
	volumeG
} from './flow.ts';

const byId = new Map(LIBRARY.map((e) => [e.id, e]));
const lookup = (id: string) => byId.get(id);
const ctx: ProgressContext = { lookup, history: new Map(), edits: new Map() };
const T0 = '2026-03-02T10:00:00.000Z';
const at = (sec: number) => new Date(Date.parse(T0) + sec * 1000).toISOString();

function card(id: string, sets = 3, patch: Partial<Card> = {}): Card {
	const c = newCard(byId.get(id)!);
	c.target!.sets = Array.from({ length: sets }, () => ({ weightG: 20000 }));
	c.restBetweenSec = 90;
	c.restAfterSec = 120;
	return { ...c, ...patch };
}

function routine(...blocks: Card[][]): Routine {
	return {
		id: 'r',
		name: 'Test',
		color: '#B79CFF',
		blocks: blocks.map((cards) => newBlock(cards))
	};
}

function start(r: Routine): Session {
	return createSession(r, ctx, T0, '2026-03-02');
}

describe('starting a session', () => {
	it('copies the routine with targets pre-filled', () => {
		const s = start(routine([card('bench-press')]));
		const log = s.blocks[0].logs[0];
		expect(log.sets).toHaveLength(3);
		expect(log.sets[0]).toMatchObject({ weightG: 20000, reps: 10, goalReps: 10, doneAt: null });
	});

	it('changing the session does not change the routine', () => {
		const r = routine([card('bench-press')]);
		const s = start(r);
		s.blocks[0].logs[0].card.restAfterSec = 30;
		expect(r.blocks[0].cards[0].restAfterSec).toBe(120);
	});

	it('pre-fills from the progression engine', () => {
		const r = routine([card('bench-press')]);
		const first = start(r);
		first.blocks[0].logs[0].sets.forEach((set) => (set.doneAt = T0));
		first.blocks[0].logs[0].rating = 2;
		first.finishedAt = T0;
		const c: ProgressContext = {
			lookup,
			history: buildHistory([first], lookup),
			edits: buildEdits([], lookup)
		};
		const second = createSession(r, c, at(86400), '2026-03-03');
		expect(second.blocks[0].logs[0].sets.map((s) => s.weightG)).toEqual([22500, 22500, 22500]);
	});
});

describe('rest timer', () => {
	it('uses rest between sets, then rest after card, and none after the last card', () => {
		const s = start(routine([card('bench-press', 2)], [card('barbell-row', 1)]));
		toggleSet(s, { block: 0, log: 0 }, 0, at(0));
		expect(s.restEndsAt).toBe(at(90));
		toggleSet(s, { block: 0, log: 0 }, 1, at(100));
		expect(s.restEndsAt).toBe(at(220));
		toggleSet(s, { block: 1, log: 0 }, 0, at(300));
		expect(s.restEndsAt).toBeNull();
	});

	it('stores the end time, and -15s / +15s move it', () => {
		const s = start(routine([card('bench-press')], [card('barbell-row')]));
		toggleSet(s, { block: 0, log: 0 }, 0, at(0));
		shiftRest(s, 15, at(1));
		expect(s.restEndsAt).toBe(at(105));
		shiftRest(s, -15, at(2));
		shiftRest(s, -15, at(3));
		expect(s.restEndsAt).toBe(at(75));
		shiftRest(s, -300, at(4));
		expect(s.restEndsAt).toBeNull();
	});

	it('runs a superset in rounds with the rest below the superset', () => {
		const a = card('bench-press', 3, { restAfterSec: 45 });
		const b = card('barbell-row', 3, { restAfterSec: 75 });
		const s = start(routine([a, b], [card('plank', 1)]));
		toggleSet(s, { block: 0, log: 0 }, 0, at(0));
		expect(s.restEndsAt).toBeNull();
		toggleSet(s, { block: 0, log: 1 }, 0, at(10));
		expect(s.restEndsAt).toBe(at(85));
		toggleSet(s, { block: 0, log: 0 }, 1, at(100));
		expect(s.restEndsAt).toBeNull();
	});

	it('lets the other cards continue alone when one has fewer sets', () => {
		const a = card('bench-press', 1);
		const b = card('barbell-row', 3, { restAfterSec: 60 });
		const s = start(routine([a, b], [card('plank', 1)]));
		toggleSet(s, { block: 0, log: 0 }, 0, at(0));
		toggleSet(s, { block: 0, log: 1 }, 0, at(5));
		expect(s.restEndsAt).toBe(at(65));
		toggleSet(s, { block: 0, log: 1 }, 1, at(100));
		expect(s.restEndsAt).toBe(at(160));
	});

	it('starts no timer after the first side of a split set', () => {
		const s = start(routine([card('bulgarian-split-squat')], [card('plank', 1)]));
		const ref = { block: 0, log: 0 };
		toggleHalf(s, ref, 0, 'left', at(0));
		expect(s.restEndsAt).toBeNull();
		expect(s.blocks[0].logs[0].sets[0].doneAt).toBeNull();
		toggleHalf(s, ref, 0, 'right', at(20));
		expect(s.blocks[0].logs[0].sets[0].doneAt).toBe(at(20));
		expect(s.restEndsAt).toBe(at(110));
	});

	it('ends a running timer when the next set is completed', () => {
		const s = start(routine([card('bench-press')], [card('barbell-row')]));
		toggleSet(s, { block: 0, log: 0 }, 0, at(0));
		toggleHalf(s, { block: 0, log: 0 }, 1, 'left', at(30));
		expect(s.restEndsAt).toBeNull();
	});

	it('picks rest from the right rule for a lone card', () => {
		const s = start(routine([card('bench-press', 2)], [card('barbell-row', 1)]));
		s.blocks[0].logs[0].sets[0].doneAt = at(0);
		expect(restAfterSet(s, { block: 0, log: 0 }, 0)).toBe(90);
	});
});

describe('next set for the floating timer', () => {
	it('names the next set of the same card, then the next card', () => {
		const s = start(routine([card('bench-press', 2)], [card('barbell-row', 1)]));
		expect(nextSet(s)).toEqual({ ref: { block: 0, log: 0 }, set: 0 });
		toggleSet(s, { block: 0, log: 0 }, 0, at(0));
		expect(nextSet(s)).toEqual({ ref: { block: 0, log: 0 }, set: 1 });
		toggleSet(s, { block: 0, log: 0 }, 1, at(100));
		expect(nextSet(s)).toEqual({ ref: { block: 1, log: 0 }, set: 0 });
		toggleSet(s, { block: 1, log: 0 }, 0, at(300));
		expect(nextSet(s)).toBeNull();
	});

	it('follows the round order inside a superset', () => {
		const s = start(routine([card('bench-press', 2), card('barbell-row', 2)]));
		toggleSet(s, { block: 0, log: 0 }, 0, at(0));
		expect(nextSet(s)).toEqual({ ref: { block: 0, log: 1 }, set: 0 });
		toggleSet(s, { block: 0, log: 1 }, 0, at(10));
		expect(nextSet(s)).toEqual({ ref: { block: 0, log: 0 }, set: 1 });
	});
});

describe('during the workout', () => {
	it('reordering keeps logged sets and the timer', () => {
		const s = start(routine([card('bench-press')], [card('barbell-row')], [card('plank', 1)]));
		toggleSet(s, { block: 0, log: 0 }, 0, at(0));
		const ends = s.restEndsAt;
		moveBlock(s, 0, 2);
		expect(s.blocks[2].logs[0].sets[0].doneAt).toBe(at(0));
		expect(s.restEndsAt).toBe(ends);
	});

	it('offers to keep the new order and applies it to the routine', () => {
		const r = routine([card('bench-press')], [card('barbell-row')], [card('plank', 1)]);
		const s = start(r);
		expect(orderChanged(s, r)).toBe(false);
		moveBlock(s, 2, 0);
		expect(orderChanged(s, r)).toBe(true);
		applyOrder(s, r);
		expect(r.blocks.map((b) => b.cards[0].target!.exerciseId)).toEqual([
			'plank',
			'bench-press',
			'barbell-row'
		]);
	});

	it('swaps to the alternative and can do the other one too', () => {
		const c = card('bench-press');
		c.alternative = { ...card('dumbbell-bench-press').target! };
		const s = start(routine([c]));
		swapAlternative(s.blocks[0].logs[0], ctx);
		expect(s.blocks[0].logs[0].exerciseId).toBe('dumbbell-bench-press');
		doOtherToo(s, { block: 0, log: 0 }, ctx);
		expect(s.blocks[1].logs[0].exerciseId).toBe('bench-press');
		expect(s.blocks[0].logs[0].card.alternative).toBeNull();
	});

	it('fills an open slot during the workout, and open slots are optional', () => {
		const slot = newCard(null, { openSlot: { muscle: 'back', label: 'Back, pick one' } });
		const s = start(routine([card('bench-press', 1)], [slot]));
		expect(s.blocks[1].logs[0].sets).toEqual([]);
		s.blocks[0].logs[0].completedAt = at(1);
		expect(requiredDone(s)).toBe(true);
		pickForSlot(s.blocks[1].logs[0], byId.get('lat-pulldown')!, ctx);
		expect(s.blocks[1].logs[0].sets).toHaveLength(3);
		expect(s.blocks[1].logs[0].exerciseId).toBe('lat-pulldown');
	});
});

describe('volume', () => {
	it('sums kg x reps x implements over done weight sets, left plus right for splits', () => {
		const press = card('dumbbell-bench-press', 2);
		const lunge = card('walking-lunge', 1);
		const plank = card('plank', 1);
		const s = start(routine([press], [lunge], [plank]));
		toggleSet(s, { block: 0, log: 0 }, 0, at(0));
		s.blocks[1].logs[0].sets[0] = {
			...s.blocks[1].logs[0].sets[0],
			repsLeft: 8,
			repsRight: 10,
			doneAt: at(1)
		};
		s.blocks[2].logs[0].sets[0].doneAt = at(2);
		expect(volumeG(s, lookup)).toBe(20000 * 10 * 2 + 20000 * 18 * 2);
	});
});
