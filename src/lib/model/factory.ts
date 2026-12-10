import type {
	Block,
	Card,
	Equipment,
	Exercise,
	Load,
	Mode,
	Muscle,
	OpenSlot,
	Schedule,
	SetLog,
	SideMode,
	Target
} from './types.ts';
import { DEFAULT_STEP_G } from './types.ts';

export const DEFAULT_SETS = 3;
export const DEFAULT_REPS = 10;
export const DEFAULT_REST_SEC = 150;
export const MIN_REST_SEC = 30;
export const MAX_REST_SEC = 300;
export const REST_STEP_SEC = 15;
export const MAX_SETS = 10;
export const DEFAULT_HOLD_SEC = 30;
export const DEFAULT_MINUTES = 20;

export function uid(): string {
	return crypto.randomUUID();
}

export function emptySchedule(): Schedule {
	return { usual: {}, overrides: {} };
}

export function defaultsForEquipment(equipment: Equipment): {
	mode: Mode;
	sideMode: SideMode;
	load: Load;
	stepG: number;
} {
	return {
		mode: equipment === 'bodyweight' ? 'bodyweight_max' : 'weight_reps',
		sideMode: 'both',
		load: 'total',
		stepG: DEFAULT_STEP_G[equipment]
	};
}

export function newCustomExercise(name: string, muscle: Muscle, equipment: Equipment): Exercise {
	const defaults = defaultsForEquipment(equipment);
	return {
		id: `custom-${uid()}`,
		name: name.trim(),
		muscle,
		equipment,
		...defaults,
		mode: muscle === 'cardio' ? 'duration' : defaults.mode,
		custom: true
	};
}

export function newTarget(exercise: Exercise, sets = DEFAULT_SETS): Target {
	const reps = exercise.mode === 'duration' || exercise.mode === 'timed_hold' ? null : DEFAULT_REPS;
	return {
		exerciseId: exercise.id,
		sets: Array.from({ length: exercise.mode === 'duration' ? 1 : sets }, () => ({
			weightG: null
		})),
		repMin: reps,
		repMax: reps,
		minutes: exercise.mode === 'duration' ? DEFAULT_MINUTES : null,
		sideMode: exercise.sideMode,
		load: exercise.load,
		weightEditedAt: null
	};
}

export type RestTimes = Pick<Card, 'restBetweenSec' | 'restAfterSec'>;

export const DEFAULT_REST: RestTimes = {
	restBetweenSec: DEFAULT_REST_SEC,
	restAfterSec: DEFAULT_REST_SEC
};

export function newCard(
	exercise: Exercise | null,
	{ openSlot = null, rest = DEFAULT_REST }: { openSlot?: OpenSlot | null; rest?: RestTimes } = {}
): Card {
	return {
		id: uid(),
		target: exercise ? newTarget(exercise) : null,
		openSlot,
		alternative: null,
		restBetweenSec: rest.restBetweenSec,
		restAfterSec: rest.restAfterSec,
		priority: false,
		optional: openSlot !== null,
		straps: 'unset',
		belt: false,
		band: false,
		leadSide: 'left',
		note: ''
	};
}

export function newBlock(cards: Card[]): Block {
	return { id: uid(), cards };
}

export function emptySetLog(partial: Partial<SetLog> = {}): SetLog {
	return {
		weightG: null,
		goalReps: null,
		reps: null,
		repsLeft: null,
		repsRight: null,
		seconds: null,
		minutes: null,
		doneAt: null,
		leftDoneAt: null,
		rightDoneAt: null,
		...partial
	};
}
