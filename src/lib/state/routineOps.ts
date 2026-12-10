import { newBlock, uid, type RestTimes } from '../model/factory.ts';
import type { Block, Card, Routine } from '../model/types.ts';

interface Placed {
	card: Card;
	blockId: string;
}

function flat(blocks: Block[]): Placed[] {
	return blocks.flatMap((b) => b.cards.map((card) => ({ card, blockId: b.id })));
}

export function locate(routine: Routine, cardId: string): { block: number; card: number } | null {
	for (let b = 0; b < routine.blocks.length; b++) {
		const c = routine.blocks[b].cards.findIndex((x) => x.id === cardId);
		if (c !== -1) return { block: b, card: c };
	}
	return null;
}

export function moveCard(
	routine: Routine,
	cardId: string,
	to: number,
	snapAfter: number | null
): void {
	const all = flat(routine.blocks);
	const dragged = all.find((p) => p.card.id === cardId);
	if (!dragged) return;
	const others = all.filter((p) => p.card.id !== cardId);
	const origin = routine.blocks.find((b) => b.id === dragged.blockId);
	if (!origin) return;
	const wasAlone = origin.cards.length === 1;

	const blocks: Block[] = routine.blocks.map((b) => ({
		id: b.id,
		cards: b.cards.filter((c) => c.id !== cardId)
	}));
	const indexOf = (blockId: string) => blocks.findIndex((b) => b.id === blockId);

	if (snapAfter !== null && others[snapAfter]) {
		const anchor = others[snapAfter];
		const block = blocks[indexOf(anchor.blockId)];
		block.cards.splice(block.cards.findIndex((c) => c.id === anchor.card.id) + 1, 0, dragged.card);
	} else {
		const prev = others[to - 1];
		const next = others[to];
		if (prev && next && prev.blockId === next.blockId) {
			const block = blocks[indexOf(next.blockId)];
			block.cards.splice(
				block.cards.findIndex((c) => c.id === next.card.id),
				0,
				dragged.card
			);
		} else {
			const fresh: Block = { id: wasAlone ? origin.id : uid(), cards: [dragged.card] };
			const kept = blocks.filter((b) => b.cards.length > 0);
			const at = prev ? kept.findIndex((b) => b.id === prev.blockId) + 1 : 0;
			kept.splice(at, 0, fresh);
			routine.blocks = kept;
			return;
		}
	}
	routine.blocks = blocks.filter((b) => b.cards.length > 0);
}

export function moveBlock(routine: Routine, from: number, to: number): void {
	if (from === to || to < 0 || to >= routine.blocks.length) return;
	const [block] = routine.blocks.splice(from, 1);
	routine.blocks.splice(to, 0, block);
}

export function linkWithNext(routine: Routine, blockIndex: number): void {
	const a = routine.blocks[blockIndex];
	const b = routine.blocks[blockIndex + 1];
	if (!a || !b) return;
	a.cards.push(...b.cards);
	routine.blocks.splice(blockIndex + 1, 1);
}

export function unlinkAll(routine: Routine, blockIndex: number): void {
	const block = routine.blocks[blockIndex];
	if (!block || block.cards.length < 2) return;
	const [first, ...rest] = block.cards;
	routine.blocks.splice(
		blockIndex,
		1,
		{ id: block.id, cards: [first] },
		...rest.map((c) => newBlock([c]))
	);
}

export function unlinkCard(routine: Routine, cardId: string): void {
	const at = locate(routine, cardId);
	if (!at) return;
	const block = routine.blocks[at.block];
	if (block.cards.length < 2) return;
	const [card] = block.cards.splice(at.card, 1);
	routine.blocks.splice(at.block + 1, 0, newBlock([card]));
}

export function moveCardBy(routine: Routine, cardId: string, dir: -1 | 1): void {
	const at = locate(routine, cardId);
	if (!at) return;
	const block = routine.blocks[at.block];
	if (block.cards.length > 1) {
		const to = at.card + dir;
		if (to >= 0 && to < block.cards.length) {
			const [card] = block.cards.splice(at.card, 1);
			block.cards.splice(to, 0, card);
			return;
		}
		const [card] = block.cards.splice(at.card, 1);
		routine.blocks.splice(dir < 0 ? at.block : at.block + 1, 0, newBlock([card]));
		return;
	}
	moveBlock(routine, at.block, at.block + dir);
}

export function removeCard(routine: Routine, cardId: string): void {
	const at = locate(routine, cardId);
	if (!at) return;
	routine.blocks[at.block].cards.splice(at.card, 1);
	routine.blocks = routine.blocks.filter((b) => b.cards.length > 0);
}

export function addCards(routine: Routine, cards: Card[]): void {
	routine.blocks.push(...cards.map((c) => newBlock([c])));
}

export function setRestEverywhere(routine: Routine, rest: RestTimes): boolean {
	const cards = routine.blocks.flatMap((b) => b.cards);
	const changed = cards.some(
		(c) => c.restBetweenSec !== rest.restBetweenSec || c.restAfterSec !== rest.restAfterSec
	);
	for (const card of cards) Object.assign(card, rest);
	return changed;
}
