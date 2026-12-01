import type { Mode, Rating, SetLog, SideMode, Straps, Target } from '../model/types.ts';

export interface KeyParts {
	exerciseId: string;
	mode: Mode;
	sideMode: SideMode;
	straps: Straps;
	repMin: number | null;
	repMax: number | null;
}

export function progressKey(p: KeyParts): string {
	return [p.exerciseId, p.mode, p.sideMode, p.straps, p.repMin ?? '-', p.repMax ?? '-'].join('|');
}

export interface HistoryEntry {
	at: string;
	sessionId: string;
	date: string;
	target: Target;
	priority: boolean;
	sets: SetLog[];
	rating: Rating | null;
}

export interface HandEdit {
	at: string;
	weightsG: (number | null)[];
}

export interface NextCard {
	target: Target;
	priority: boolean;
}

export interface SuggestInput {
	card: NextCard;
	mode: Mode;
	stepG: number;
	history: HistoryEntry[];
	edits: HandEdit[];
}

export interface Suggestion {
	source: 'none' | 'session' | 'edit';
	weightsG: (number | null)[];
	goalReps: number | null;
	badges: string[];
	offerStepDownG: (number | null)[] | null;
	last: HistoryEntry | null;
}

export type Outcome = 'miss' | 'hold' | 'up' | 'goal';

export interface Decision {
	outcome: Outcome;
	deltaG: number;
	nextGoal: number | null;
	hit: boolean;
	top: boolean;
	message: string | null;
}

export const PRIORITY_BADGE = '★ Reps and clean form before weight';

export function isSplit(sideMode: SideMode): boolean {
	return sideMode !== 'both';
}

export function setScore(set: SetLog, sideMode: SideMode): number | null {
	if (!isSplit(sideMode)) return set.reps;
	if (set.repsLeft === null || set.repsRight === null) return null;
	return Math.min(set.repsLeft, set.repsRight);
}

export function setDone(set: SetLog): boolean {
	return set.doneAt !== null;
}

export function entryStarted(entry: Pick<HistoryEntry, 'sets'>): boolean {
	return entry.sets.some(
		(s) => s.doneAt !== null || s.leftDoneAt !== null || s.rightDoneAt !== null
	);
}

function plannedSets(entry: HistoryEntry): SetLog[] {
	return entry.sets.slice(0, entry.target.sets.length);
}

function goalOf(entry: HistoryEntry, set: SetLog | undefined): number {
	return set?.goalReps ?? entry.target.repMin ?? 0;
}

export function entryGoal(entry: HistoryEntry): number {
	return goalOf(entry, entry.sets[0]);
}

export function isHit(entry: HistoryEntry): boolean {
	const planned = plannedSets(entry);
	if (planned.length < entry.target.sets.length) return false;
	return planned.every((set) => {
		const score = setScore(set, entry.target.sideMode);
		return setDone(set) && score !== null && score >= goalOf(entry, set);
	});
}

export function isTop(entry: HistoryEntry): boolean {
	const repMax = entry.target.repMax ?? entry.target.repMin ?? 0;
	const planned = plannedSets(entry);
	if (planned.length < entry.target.sets.length) return false;
	return planned.every((set) => {
		const score = setScore(set, entry.target.sideMode);
		return setDone(set) && score !== null && score >= repMax;
	});
}

export function liftedWeights(entry: HistoryEntry): (number | null)[] {
	return entry.target.sets.map((planned, i) => entry.sets[i]?.weightG ?? planned.weightG);
}

function heaviest(weights: (number | null)[]): number {
	return Math.max(0, ...weights.map((w) => w ?? 0));
}

export function increaseG(steps: 1 | 2, stepG: number, weights: (number | null)[]): number {
	const top = heaviest(weights);
	if (top <= 0) return 0;
	if (steps === 2 && 2 * stepG * 5 > top) return stepG;
	return steps * stepG;
}

function missMessage(entry: HistoryEntry): string | null {
	const planned = entry.target.sets.map((_, i) => entry.sets[i]);
	const sideMode = entry.target.sideMode;
	if (isSplit(sideMode)) {
		for (const set of planned) {
			if (!set || set.repsLeft === null || set.repsRight === null) continue;
			if (set.repsLeft === set.repsRight) continue;
			const goal = goalOf(entry, set);
			const weak: 'left' | 'right' = set.repsLeft < set.repsRight ? 'left' : 'right';
			const weakReps = Math.min(set.repsLeft, set.repsRight);
			if (weakReps < goal) return `🎯 Bring ${weak} up to ${goal} reps`;
		}
	}
	for (let i = 0; i < planned.length; i++) {
		const set = planned[i];
		if (!set || !setDone(set)) return `🎯 Finish set ${i + 1}`;
		const score = setScore(set, sideMode);
		if (score === null || score < goalOf(entry, set))
			return `🎯 Beat ${score ?? 0} reps on set ${i + 1}`;
	}
	return null;
}

export function formatKg(grams: number): string {
	const kg = grams / 1000;
	return Number.isInteger(kg) ? String(kg) : String(Math.round(kg * 100) / 100);
}

export function decide(entry: HistoryEntry, stepG: number): Decision {
	const goal = entryGoal(entry);
	const repMin = entry.target.repMin ?? goal;
	const repMax = entry.target.repMax ?? repMin;
	const hit = isHit(entry);
	const top = hit && isTop(entry);
	const weights = liftedWeights(entry);
	const rating = entry.rating;
	const hold = (message: string | null = null): Decision => ({
		outcome: hit ? 'hold' : 'miss',
		deltaG: 0,
		nextGoal: goal,
		hit,
		top,
		message
	});
	const up = (steps: 1 | 2): Decision => {
		const deltaG = increaseG(steps, stepG, weights);
		return {
			outcome: 'up',
			deltaG,
			nextGoal: repMin,
			hit,
			top,
			message: deltaG > 0 ? `✨ +${formatKg(deltaG)} kg from last time` : null
		};
	};
	const raiseGoal = (): Decision => {
		const planned = entry.target.sets.map((_, i) => entry.sets[i]);
		const lowest = Math.min(
			...planned.map((s) => (s ? (setScore(s, entry.target.sideMode) ?? 0) : 0))
		);
		const nextGoal = Math.min(lowest + 1, repMax);
		return {
			outcome: 'goal',
			deltaG: 0,
			nextGoal,
			hit,
			top,
			message: nextGoal > goal ? `✨ Aim for ${nextGoal} reps` : null
		};
	};

	if (!hit) return hold(missMessage(entry));
	if (rating === null || rating === 4 || rating === 5) return hold();
	if (rating === 1) return up(entry.priority ? 1 : 2);
	if (top) return up(1);
	if (rating === 2 && !entry.priority) return up(1);
	return raiseGoal();
}

export function fitSets<T>(values: T[], count: number, fallback: T): T[] {
	if (count <= 0) return [];
	if (values.length === 0) return Array.from({ length: count }, () => fallback);
	return Array.from({ length: count }, (_, i) => values[Math.min(i, values.length - 1)]);
}

function addToWeights(weights: (number | null)[], deltaG: number): (number | null)[] {
	return weights.map((w) => (w !== null && w > 0 ? w + deltaG : w));
}

function sameWeights(a: (number | null)[], b: (number | null)[]): boolean {
	return a.length === b.length && a.every((w, i) => (w ?? 0) === (b[i] ?? 0));
}

function newestFirst<T extends { at: string }>(items: T[]): T[] {
	return [...items].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
}

export function bestScore(entry: HistoryEntry): number | null {
	const scores = entry.sets
		.filter(setDone)
		.map((s) => setScore(s, entry.target.sideMode))
		.filter((s): s is number => s !== null);
	return scores.length ? Math.max(...scores) : null;
}

export function bestSeconds(entry: HistoryEntry): number | null {
	const secs = entry.sets
		.filter(setDone)
		.map((s) => s.seconds)
		.filter((s): s is number => s !== null);
	return secs.length ? Math.max(...secs) : null;
}

export function suggest(input: SuggestInput): Suggestion {
	const { card, mode, stepG } = input;
	const count = card.target.sets.length;
	const own = card.target.sets.map((s) => s.weightG);
	const repMin = card.target.repMin;
	const badges: string[] = [];
	const started = newestFirst(input.history.filter(entryStarted));
	const latest = started[0] ?? null;
	const edit = newestFirst(input.edits.filter((e) => e.weightsG.some((w) => w !== null)))[0];

	const withPriority = (s: Suggestion): Suggestion => {
		if (card.priority && mode === 'weight_reps') s.badges.push(PRIORITY_BADGE);
		return s;
	};

	if (edit && (!latest || edit.at > latest.at)) {
		return withPriority({
			source: 'edit',
			weightsG: fitSets(edit.weightsG, count, null),
			goalReps: repMin,
			badges,
			offerStepDownG: null,
			last: latest
		});
	}

	if (!latest) {
		return withPriority({
			source: 'none',
			weightsG: own,
			goalReps: repMin,
			badges,
			offerStepDownG: null,
			last: null
		});
	}

	const lifted = liftedWeights(latest);

	if (mode !== 'weight_reps') {
		if (mode === 'bodyweight_max') {
			const best = bestScore(latest);
			if (best !== null) badges.push(`🎯 Beat ${best}`);
		} else if (mode === 'timed_hold') {
			const best = bestSeconds(latest);
			if (best !== null) badges.push(`🎯 Beat ${best}s`);
		}
		return {
			source: 'session',
			weightsG: fitSets(lifted, count, null),
			goalReps: repMin,
			badges,
			offerStepDownG: null,
			last: latest
		};
	}

	const decision = decide(latest, stepG);
	const next = addToWeights(lifted, decision.deltaG);
	if (decision.message) badges.push(decision.message);

	let offerStepDownG: (number | null)[] | null = null;
	const previous = started[1];
	if (
		!decision.hit &&
		(latest.rating === 4 || latest.rating === 5) &&
		previous &&
		!isHit(previous) &&
		sameWeights(liftedWeights(previous), lifted) &&
		heaviest(lifted) > 0
	) {
		offerStepDownG = fitSets(
			lifted.map((w) => (w !== null && w > 0 ? Math.max(0, w - stepG) : w)),
			count,
			null
		);
	}

	return withPriority({
		source: 'session',
		weightsG: fitSets(next, count, null),
		goalReps: decision.nextGoal,
		badges,
		offerStepDownG,
		last: latest
	});
}
