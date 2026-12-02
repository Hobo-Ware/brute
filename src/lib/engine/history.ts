import type { Card, CardLog, Exercise, Routine, Session, Target } from '../model/types.ts';
import {
	progressKey,
	suggest,
	type HandEdit,
	type HistoryEntry,
	type KeyParts,
	type Suggestion
} from './progression.ts';

export type ExerciseLookup = (id: string) => Exercise | undefined;

export function keyParts(card: Card, target: Target, lookup: ExerciseLookup): KeyParts | null {
	const exercise = lookup(target.exerciseId);
	if (!exercise) return null;
	return {
		exerciseId: target.exerciseId,
		mode: exercise.mode,
		sideMode: target.sideMode,
		straps: card.straps,
		repMin: target.repMin,
		repMax: target.repMax
	};
}

export function keyFor(card: Card, target: Target, lookup: ExerciseLookup): string | null {
	const parts = keyParts(card, target, lookup);
	return parts ? progressKey(parts) : null;
}

function latestDone(log: CardLog): string | null {
	let latest: string | null = null;
	for (const set of log.sets) {
		for (const at of [set.doneAt, set.leftDoneAt, set.rightDoneAt]) {
			if (at && (!latest || at > latest)) latest = at;
		}
	}
	return latest;
}

export function entryFromLog(session: Session, log: CardLog): HistoryEntry | null {
	const target = log.card.target;
	if (!target) return null;
	return {
		at: log.completedAt ?? latestDone(log) ?? session.startedAt,
		sessionId: session.id,
		date: session.date,
		target,
		priority: log.card.priority,
		sets: log.sets,
		rating: log.rating
	};
}

function append<T>(map: Map<string, T[]>, key: string, item: T): void {
	const list = map.get(key) ?? [];
	list.push(item);
	map.set(key, list);
}

export function buildHistory(
	sessions: Session[],
	lookup: ExerciseLookup,
	excludeSessionId: string | null = null
): Map<string, HistoryEntry[]> {
	const byKey = new Map<string, HistoryEntry[]>();
	for (const session of sessions) {
		if (session.id === excludeSessionId) continue;
		for (const block of session.blocks) {
			for (const log of block.logs) {
				const target = log.card.target;
				if (!target) continue;
				const key = keyFor(log.card, target, lookup);
				const entry = entryFromLog(session, log);
				if (!key || !entry) continue;
				append(byKey, key, entry);
			}
		}
	}
	return byKey;
}

export function buildEdits(routines: Routine[], lookup: ExerciseLookup): Map<string, HandEdit[]> {
	const byKey = new Map<string, HandEdit[]>();
	const add = (card: Card, target: Target | null) => {
		if (!target?.weightEditedAt) return;
		if (!target.sets.some((s) => s.weightG !== null)) return;
		const key = keyFor(card, target, lookup);
		if (!key) return;
		append(byKey, key, {
			at: target.weightEditedAt,
			weightsG: target.sets.map((s) => s.weightG)
		});
	};
	for (const routine of routines) {
		for (const block of routine.blocks) {
			for (const card of block.cards) {
				add(card, card.target);
				add(card, card.alternative);
			}
		}
	}
	return byKey;
}

export interface ProgressContext {
	lookup: ExerciseLookup;
	history: Map<string, HistoryEntry[]>;
	edits: Map<string, HandEdit[]>;
}

export function suggestFor(card: Card, target: Target, ctx: ProgressContext): Suggestion | null {
	const exercise = ctx.lookup(target.exerciseId);
	const key = keyFor(card, target, ctx.lookup);
	if (!exercise || !key) return null;
	return suggest({
		card: { target, priority: card.priority },
		mode: exercise.mode,
		stepG: exercise.stepG,
		history: ctx.history.get(key) ?? [],
		edits: ctx.edits.get(key) ?? []
	});
}

export function historyFor(card: Card, target: Target, ctx: ProgressContext): HistoryEntry[] {
	const key = keyFor(card, target, ctx.lookup);
	if (!key) return [];
	return [...(ctx.history.get(key) ?? [])].sort((a, b) => (a.at < b.at ? 1 : -1));
}
