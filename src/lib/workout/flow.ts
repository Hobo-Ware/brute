import { suggestFor, type ExerciseLookup, type ProgressContext } from '../engine/history.ts';
import { isSplit, setScore, type Suggestion } from '../engine/progression.ts';
import { DEFAULT_HOLD_SEC, emptySetLog, newTarget, uid } from '../model/factory.ts';
import type {
	Card,
	CardLog,
	Exercise,
	Mode,
	Rating,
	Routine,
	Session,
	SetLog,
	Side,
	Target
} from '../model/types.ts';

export interface LogRef {
	block: number;
	log: number;
}

function copyOf<T>(value: T): T {
	return JSON.parse(JSON.stringify(value)) as T;
}

export function modeOf(target: Target | null, lookup: ExerciseLookup): Mode {
	return (target && lookup(target.exerciseId)?.mode) || 'weight_reps';
}

export function setsFor(
	target: Target,
	mode: Mode,
	suggestion: Suggestion | null
): { sets: SetLog[]; goal: number | null } {
	const goal = suggestion?.goalReps ?? target.repMin;
	const last = suggestion?.last?.sets ?? [];
	const lastSideMode = suggestion?.last?.target.sideMode;
	const split = isSplit(target.sideMode);
	const sets = target.sets.map((planned, i) => {
		const weightG = suggestion ? (suggestion.weightsG[i] ?? planned.weightG) : planned.weightG;
		const prev = last[Math.min(i, last.length - 1)];
		if (mode === 'duration') {
			return emptySetLog({ minutes: target.minutes });
		}
		if (mode === 'timed_hold') {
			return emptySetLog({ weightG, seconds: prev?.seconds ?? DEFAULT_HOLD_SEC });
		}
		const reps =
			mode === 'bodyweight_max'
				? ((prev && lastSideMode ? setScore(prev, lastSideMode) : null) ?? target.repMin)
				: goal;
		return emptySetLog({
			weightG,
			goalReps: mode === 'weight_reps' ? goal : target.repMin,
			reps: split ? null : reps,
			repsLeft: split ? reps : null,
			repsRight: split ? reps : null
		});
	});
	return { sets, goal };
}

export function logFor(card: Card, ctx: ProgressContext): CardLog {
	const copy = copyOf(card);
	if (!copy.target)
		return { card: copy, exerciseId: null, sets: [], rating: null, completedAt: null };
	const suggestion = suggestFor(copy, copy.target, ctx);
	const { sets } = setsFor(copy.target, modeOf(copy.target, ctx.lookup), suggestion);
	return { card: copy, exerciseId: copy.target.exerciseId, sets, rating: null, completedAt: null };
}

export function createSession(
	routine: Routine,
	ctx: ProgressContext,
	now: string,
	date: string
): Session {
	return {
		id: uid(),
		routineId: routine.id,
		routineName: routine.name,
		color: routine.color,
		date,
		startedAt: now,
		finishedAt: null,
		restEndsAt: null,
		blocks: routine.blocks.map((block) => ({
			id: block.id,
			logs: block.cards.map((card) => logFor(card, ctx))
		}))
	};
}

export function allSetsDone(log: CardLog): boolean {
	return log.sets.length > 0 && log.sets.every((s) => s.doneAt !== null);
}

export function logStarted(log: CardLog): boolean {
	return log.sets.some((s) => s.doneAt || s.leftDoneAt || s.rightDoneAt);
}

export function isFinishedLog(log: CardLog): boolean {
	return log.completedAt !== null;
}

function plannedCount(log: CardLog): number {
	return log.sets.length;
}

export function restAfterSet(session: Session, ref: LogRef, setIndex: number): number | null {
	const block = session.blocks[ref.block];
	const log = block.logs[ref.log];
	const others = session.blocks.flatMap((b, bi) =>
		b.logs.filter((_, li) => !(bi === ref.block && li === ref.log))
	);
	const blockDone = block.logs.every((l) => allSetsDone(l) || isFinishedLog(l));
	const othersDone = others.every((l) => isFinishedLog(l) || allSetsDone(l));

	if (block.logs.length > 1) {
		const roundDone = block.logs.every(
			(l) => plannedCount(l) <= setIndex || l.sets[setIndex]?.doneAt != null || isFinishedLog(l)
		);
		if (!roundDone) return null;
		if (blockDone && othersDone) return null;
		return block.logs[block.logs.length - 1].card.restAfterSec;
	}

	if (allSetsDone(log)) return othersDone ? null : log.card.restAfterSec;
	return log.card.restBetweenSec;
}

function stamp(rest: number | null, now: string): string | null {
	if (rest === null || rest <= 0) return null;
	return new Date(Date.parse(now) + rest * 1000).toISOString();
}

export function toggleSet(session: Session, ref: LogRef, setIndex: number, now: string): void {
	const log = session.blocks[ref.block].logs[ref.log];
	const set = log.sets[setIndex];
	if (set.doneAt) {
		set.doneAt = null;
		set.leftDoneAt = null;
		set.rightDoneAt = null;
		return;
	}
	set.doneAt = now;
	session.restEndsAt = stamp(restAfterSet(session, ref, setIndex), now);
}

export function toggleHalf(
	session: Session,
	ref: LogRef,
	setIndex: number,
	side: Side,
	now: string
): void {
	const set = session.blocks[ref.block].logs[ref.log].sets[setIndex];
	const key = side === 'left' ? 'leftDoneAt' : 'rightDoneAt';
	if (set[key]) {
		set[key] = null;
		set.doneAt = null;
		return;
	}
	set[key] = now;
	if (set.leftDoneAt && set.rightDoneAt) {
		set.doneAt = now;
		session.restEndsAt = stamp(restAfterSet(session, ref, setIndex), now);
	} else {
		session.restEndsAt = null;
	}
}

export function lastDoneRef(session: Session): { ref: LogRef; set: number; at: string } | null {
	let best: { ref: LogRef; set: number; at: string } | null = null;
	session.blocks.forEach((block, bi) =>
		block.logs.forEach((log, li) =>
			log.sets.forEach((set, si) => {
				if (set.doneAt && (!best || set.doneAt >= best.at)) {
					best = { ref: { block: bi, log: li }, set: si, at: set.doneAt };
				}
			})
		)
	);
	return best;
}

export function shiftRest(session: Session, seconds: number, now: string): void {
	if (!session.restEndsAt) return;
	const end = Date.parse(session.restEndsAt) + seconds * 1000;
	session.restEndsAt = end <= Date.parse(now) ? null : new Date(end).toISOString();
}

export function rate(log: CardLog, rating: Rating): void {
	log.rating = rating;
}

export function completeCard(log: CardLog, now: string): void {
	log.completedAt = now;
}

export function reopenCard(log: CardLog): void {
	log.completedAt = null;
}

export function skipCard(log: CardLog, now: string): void {
	log.completedAt = now;
}

export function isSkipped(log: CardLog): boolean {
	return log.completedAt !== null && !logStarted(log);
}

export function swapAlternative(log: CardLog, ctx: ProgressContext): void {
	const { target, alternative } = log.card;
	if (!target || !alternative || logStarted(log)) return;
	log.card.target = alternative;
	log.card.alternative = target;
	log.exerciseId = alternative.exerciseId;
	log.sets = setsFor(
		alternative,
		modeOf(alternative, ctx.lookup),
		suggestFor(log.card, alternative, ctx)
	).sets;
}

export function doOtherToo(session: Session, ref: LogRef, ctx: ProgressContext): void {
	const block = session.blocks[ref.block];
	const log = block.logs[ref.log];
	const other = log.card.alternative;
	if (!other) return;
	log.card.alternative = null;
	const card: Card = { ...copyOf(log.card), id: uid(), target: copyOf(other) };
	const fresh = logFor(card, ctx);
	session.blocks.splice(ref.block + 1, 0, { id: uid(), logs: [fresh] });
}

export function pickForSlot(log: CardLog, exercise: Exercise, ctx: ProgressContext): void {
	if (logStarted(log)) return;
	const target = newTarget(exercise);
	log.card.target = target;
	log.exerciseId = exercise.id;
	log.sets = setsFor(target, exercise.mode, suggestFor(log.card, target, ctx)).sets;
}

export function moveBlock(session: Session, from: number, to: number): void {
	if (to < 0 || to >= session.blocks.length || from === to) return;
	const [block] = session.blocks.splice(from, 1);
	session.blocks.splice(to, 0, block);
}

export function requiredDone(session: Session): boolean {
	return session.blocks.every((b) =>
		b.logs.every((l) => l.card.optional || l.card.openSlot !== null || isFinishedLog(l))
	);
}

export function everythingDone(session: Session): boolean {
	return session.blocks.every((b) => b.logs.every(isFinishedLog));
}

export function nextOpenRef(session: Session): LogRef | null {
	for (let b = 0; b < session.blocks.length; b++) {
		const logs = session.blocks[b].logs;
		for (let l = 0; l < logs.length; l++) if (!isFinishedLog(logs[l])) return { block: b, log: l };
	}
	return null;
}

function openSet(log: CardLog): number {
	if (isFinishedLog(log)) return -1;
	return log.sets.findIndex((s) => !s.doneAt);
}

export function nextSet(session: Session): { ref: LogRef; set: number } | null {
	const last = lastDoneRef(session);
	if (last) {
		const logs = session.blocks[last.ref.block].logs;
		for (let k = 1; k <= logs.length; k++) {
			const li = (last.ref.log + k) % logs.length;
			const set = openSet(logs[li]);
			if (set >= 0) return { ref: { block: last.ref.block, log: li }, set };
		}
	}
	for (let b = 0; b < session.blocks.length; b++) {
		const logs = session.blocks[b].logs;
		for (let l = 0; l < logs.length; l++) {
			const set = openSet(logs[l]);
			if (set >= 0) return { ref: { block: b, log: l }, set };
		}
	}
	return null;
}

export function setsDone(session: Session): number {
	return session.blocks.reduce(
		(n, b) => n + b.logs.reduce((m, l) => m + l.sets.filter((s) => s.doneAt).length, 0),
		0
	);
}

export function volumeG(session: Session, lookup: ExerciseLookup): number {
	let total = 0;
	for (const block of session.blocks) {
		for (const log of block.logs) {
			const target = log.card.target;
			if (!target || modeOf(target, lookup) !== 'weight_reps') continue;
			const implementCount = target.load === 'two_dumbbells' ? 2 : 1;
			for (const set of log.sets) {
				if (!set.doneAt || !set.weightG) continue;
				const reps = isSplit(target.sideMode)
					? (set.repsLeft ?? 0) + (set.repsRight ?? 0)
					: (set.reps ?? 0);
				total += set.weightG * reps * implementCount;
			}
		}
	}
	return total;
}

export function cardOrder(blocks: { cards?: Card[]; logs?: CardLog[] }[]): string[] {
	return blocks.flatMap((b) => (b.cards ?? b.logs?.map((l) => l.card) ?? []).map((c) => c.id));
}

export function orderChanged(session: Session, routine: Routine): boolean {
	const routineIds = new Set(cardOrder(routine.blocks));
	const sessionOrder = cardOrder(session.blocks).filter((id) => routineIds.has(id));
	const routineOrder = cardOrder(routine.blocks).filter((id) => sessionOrder.includes(id));
	return sessionOrder.join() !== routineOrder.join();
}

export function applyOrder(session: Session, routine: Routine): void {
	const rank = new Map(session.blocks.map((b, i) => [b.id, i]));
	routine.blocks.sort((a, b) => (rank.get(a.id) ?? 1e9) - (rank.get(b.id) ?? 1e9));
	for (const block of routine.blocks) {
		const sessionBlock = session.blocks.find((b) => b.id === block.id);
		if (!sessionBlock) continue;
		const cardRank = new Map(sessionBlock.logs.map((l, i) => [l.card.id, i]));
		block.cards.sort((a, b) => (cardRank.get(a.id) ?? 1e9) - (cardRank.get(b.id) ?? 1e9));
	}
}
