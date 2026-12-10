import { describe, expect, it } from 'vitest';
import { newBlock, newCard } from '../model/factory.ts';
import { LIBRARY } from '../model/library.ts';
import type { Card, Routine } from '../model/types.ts';
import {
	addCards,
	linkWithNext,
	moveBlock,
	moveCard,
	moveCardBy,
	removeCard,
	setRestEverywhere,
	unlinkAll,
	unlinkCard
} from './routineOps.ts';

const ids = ['bench-press', 'barbell-row', 'lateral-raise', 'plank'];
function card(id: string): Card {
	return newCard(LIBRARY.find((e) => e.id === id)!);
}
function routine(): Routine {
	const r: Routine = { id: 'r', name: 'R', color: '#FF7A6B', blocks: [] };
	addCards(r, ids.map(card));
	return r;
}
const shape = (r: Routine) => r.blocks.map((b) => b.cards.map((c) => c.target!.exerciseId));
const idOf = (r: Routine, ex: string) =>
	r.blocks.flatMap((b) => b.cards).find((c) => c.target!.exerciseId === ex)!.id;

describe('routine builder operations', () => {
	it('adds picked exercises at the end, in the order picked', () => {
		const r = routine();
		addCards(r, [card('dip'), card('pull-up')]);
		expect(shape(r).flat()).toEqual([...ids, 'dip', 'pull-up']);
	});

	it('reorders a card with a plain drop', () => {
		const r = routine();
		moveCard(r, idOf(r, 'plank'), 0, null);
		expect(shape(r)).toEqual([['plank'], ['bench-press'], ['barbell-row'], ['lateral-raise']]);
	});

	it('keeps the block identity of a lone card when it moves', () => {
		const r = routine();
		const before = r.blocks[3].id;
		moveCard(r, idOf(r, 'plank'), 1, null);
		expect(r.blocks[1].id).toBe(before);
		expect(shape(r)).toEqual([['bench-press'], ['plank'], ['barbell-row'], ['lateral-raise']]);
	});

	it('snaps a card onto the bottom edge of another to make a superset', () => {
		const r = routine();
		moveCard(r, idOf(r, 'lateral-raise'), 1, 0);
		expect(shape(r)).toEqual([['bench-press', 'lateral-raise'], ['barbell-row'], ['plank']]);
	});

	it('drops into a superset between two of its cards, and drags a card out of it', () => {
		const r = routine();
		linkWithNext(r, 0);
		moveCard(r, idOf(r, 'plank'), 1, null);
		expect(shape(r)).toEqual([['bench-press', 'plank', 'barbell-row'], ['lateral-raise']]);
		moveCard(r, idOf(r, 'plank'), 3, null);
		expect(shape(r)).toEqual([['bench-press', 'barbell-row'], ['lateral-raise'], ['plank']]);
	});

	it('links with the next card from the rest pill, and unlinks all', () => {
		const r = routine();
		linkWithNext(r, 1);
		expect(shape(r)).toEqual([['bench-press'], ['barbell-row', 'lateral-raise'], ['plank']]);
		unlinkAll(r, 1);
		expect(shape(r)).toEqual([['bench-press'], ['barbell-row'], ['lateral-raise'], ['plank']]);
	});

	it('unlinks one card out of a superset', () => {
		const r = routine();
		linkWithNext(r, 0);
		linkWithNext(r, 0);
		unlinkCard(r, idOf(r, 'bench-press'));
		expect(shape(r)).toEqual([['barbell-row', 'lateral-raise'], ['bench-press'], ['plank']]);
	});

	it('moves up and down from the card menu, inside and out of a superset', () => {
		const r = routine();
		moveCardBy(r, idOf(r, 'barbell-row'), -1);
		expect(shape(r).flat()).toEqual(['barbell-row', 'bench-press', 'lateral-raise', 'plank']);
		linkWithNext(r, 1);
		moveCardBy(r, idOf(r, 'lateral-raise'), -1);
		expect(shape(r)).toEqual([['barbell-row'], ['lateral-raise', 'bench-press'], ['plank']]);
		moveCardBy(r, idOf(r, 'bench-press'), 1);
		expect(shape(r)).toEqual([['barbell-row'], ['lateral-raise'], ['bench-press'], ['plank']]);
	});

	it('moves a whole superset block and removes cards', () => {
		const r = routine();
		linkWithNext(r, 2);
		moveBlock(r, 2, 0);
		expect(shape(r)).toEqual([['lateral-raise', 'plank'], ['bench-press'], ['barbell-row']]);
		removeCard(r, idOf(r, 'plank'));
		removeCard(r, idOf(r, 'bench-press'));
		expect(shape(r)).toEqual([['lateral-raise'], ['barbell-row']]);
	});

	it('a block with one card is a normal card, two or more is a superset', () => {
		const r: Routine = { id: 'x', name: 'x', color: '#FF7A6B', blocks: [newBlock([card('dip')])] };
		expect(r.blocks[0].cards.length).toBe(1);
	});

	it('sets one rest time on every card and says whether anything changed', () => {
		const r = routine();
		linkWithNext(r, 0);
		const rest = { restBetweenSec: 60, restAfterSec: 90 };
		expect(setRestEverywhere(r, rest)).toBe(true);
		const cards = r.blocks.flatMap((b) => b.cards);
		expect(cards).toHaveLength(ids.length);
		for (const c of cards) expect([c.restBetweenSec, c.restAfterSec]).toEqual([60, 90]);
		expect(setRestEverywhere(r, rest)).toBe(false);
	});

	it('starts new cards with the given rest times', () => {
		const c = newCard(LIBRARY[0], { rest: { restBetweenSec: 45, restAfterSec: 120 } });
		expect([c.restBetweenSec, c.restAfterSec]).toEqual([45, 120]);
	});
});
