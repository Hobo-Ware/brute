import { PHASE_KINDS, emptyPhaseTargets } from '../body/phases.ts';
import { normalizeColor } from '../model/colors.ts';
import { emptySchedule } from '../model/factory.ts';
import type {
	Backup,
	BodyDay,
	Block,
	Card,
	CardLog,
	Exercise,
	OpenSlot,
	Phase,
	PhaseTargets,
	Routine,
	Schedule,
	Session,
	SetLog,
	Target
} from '../model/types.ts';

export const BACKUP_VERSION = 2;
export const LEGACY_APP = 'liftpop';

export type Migration = (raw: Record<string, unknown>) => Record<string, unknown>;

export const MIGRATIONS: Record<number, Migration> = {
	1: (raw) => ({ ...raw, bodyLog: [], phases: [], phaseTargets: {} })
};

export class BackupError extends Error {
	constructor(public readonly problems: string[]) {
		super(problems[0] ?? 'Invalid backup');
	}
}

type Obj = Record<string, unknown>;

class Reader {
	problems: string[] = [];

	fail(path: string, expected: string): void {
		if (this.problems.length < 20) this.problems.push(`${path || 'file'} should be ${expected}`);
	}

	obj(v: unknown, path: string): Obj {
		if (typeof v === 'object' && v !== null && !Array.isArray(v)) return v as Obj;
		this.fail(path, 'an object');
		return {};
	}

	arr(v: unknown, path: string, optional = false): unknown[] {
		if (Array.isArray(v)) return v;
		if (optional && v === undefined) return [];
		this.fail(path, 'a list');
		return [];
	}

	str(v: unknown, path: string, fallback?: string): string {
		if (typeof v === 'string') return v;
		if (fallback !== undefined && v === undefined) return fallback;
		this.fail(path, 'text');
		return '';
	}

	strOrNull(v: unknown, path: string): string | null {
		if (v === undefined || v === null) return null;
		return this.str(v, path);
	}

	bool(v: unknown, path: string, fallback: boolean): boolean {
		if (typeof v === 'boolean') return v;
		if (v === undefined) return fallback;
		this.fail(path, 'true or false');
		return fallback;
	}

	int(v: unknown, path: string, min = 0, max = Number.MAX_SAFE_INTEGER): number {
		if (typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max) return v;
		this.fail(path, `a whole number from ${min} to ${max}`);
		return min;
	}

	intOrNull(v: unknown, path: string, min = 0, max = Number.MAX_SAFE_INTEGER): number | null {
		if (v === undefined || v === null) return null;
		return this.int(v, path, min, max);
	}

	oneOf<T extends string | number>(
		v: unknown,
		path: string,
		options: readonly T[],
		fallback?: T
	): T {
		if (options.includes(v as T)) return v as T;
		if (fallback !== undefined && v === undefined) return fallback;
		this.fail(path, `one of ${options.join(', ')}`);
		return options[0];
	}
}

const MUSCLE_IDS = [
	'glutes',
	'hamstrings',
	'quads',
	'back',
	'chest',
	'shoulders',
	'arms',
	'core',
	'grip',
	'cardio'
] as const;
const EQUIPMENT_IDS = [
	'barbell',
	'dumbbell',
	'kettlebell',
	'machine',
	'cable',
	'bodyweight'
] as const;
const MODES = ['weight_reps', 'bodyweight_max', 'timed_hold', 'duration'] as const;
const SIDE_MODES = ['both', 'each_leg', 'each_arm'] as const;
const LOADS = ['total', 'two_dumbbells'] as const;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

function readExercise(r: Reader, v: unknown, p: string): Exercise {
	const o = r.obj(v, p);
	return {
		id: r.str(o.id, `${p}.id`),
		name: r.str(o.name, `${p}.name`),
		muscle: r.oneOf(o.muscle, `${p}.muscle`, MUSCLE_IDS),
		equipment: r.oneOf(o.equipment, `${p}.equipment`, EQUIPMENT_IDS),
		mode: r.oneOf(o.mode, `${p}.mode`, MODES),
		sideMode: r.oneOf(o.sideMode, `${p}.sideMode`, SIDE_MODES),
		load: r.oneOf(o.load, `${p}.load`, LOADS),
		stepG: r.int(o.stepG, `${p}.stepG`, 1, 100_000),
		custom: r.bool(o.custom, `${p}.custom`, false)
	};
}

function readTarget(r: Reader, v: unknown, p: string): Target | null {
	if (v === null || v === undefined) return null;
	const o = r.obj(v, p);
	const sets = r.arr(o.sets, `${p}.sets`).map((s, i) => {
		const so = r.obj(s, `${p}.sets[${i}]`);
		return { weightG: r.intOrNull(so.weightG, `${p}.sets[${i}].weightG`, 0, 1_000_000) };
	});
	if (sets.length < 1 || sets.length > 10) r.fail(`${p}.sets`, '1 to 10 sets');
	const repMin = r.intOrNull(o.repMin, `${p}.repMin`, 1, 1000);
	const repMax = r.intOrNull(o.repMax, `${p}.repMax`, 1, 1000);
	if (repMin !== null && repMax !== null && repMax < repMin)
		r.fail(`${p}.repMax`, 'at least repMin');
	return {
		exerciseId: r.str(o.exerciseId, `${p}.exerciseId`),
		sets,
		repMin,
		repMax,
		minutes: r.intOrNull(o.minutes, `${p}.minutes`, 0, 1440),
		sideMode: r.oneOf(o.sideMode, `${p}.sideMode`, SIDE_MODES),
		load: r.oneOf(o.load, `${p}.load`, LOADS),
		weightEditedAt: r.strOrNull(o.weightEditedAt, `${p}.weightEditedAt`)
	};
}

function readOpenSlot(r: Reader, v: unknown, p: string): OpenSlot | null {
	if (v === null || v === undefined) return null;
	const o = r.obj(v, p);
	return {
		muscle: r.oneOf(o.muscle, `${p}.muscle`, MUSCLE_IDS),
		label: r.str(o.label, `${p}.label`)
	};
}

function readCard(r: Reader, v: unknown, p: string): Card {
	const o = r.obj(v, p);
	const target = readTarget(r, o.target, `${p}.target`);
	const openSlot = readOpenSlot(r, o.openSlot, `${p}.openSlot`);
	if (!target && !openSlot) r.fail(p, 'a card with a target or an open slot');
	return {
		id: r.str(o.id, `${p}.id`),
		target,
		openSlot,
		alternative: readTarget(r, o.alternative, `${p}.alternative`),
		restBetweenSec: r.int(o.restBetweenSec, `${p}.restBetweenSec`, 0, 3600),
		restAfterSec: r.int(o.restAfterSec, `${p}.restAfterSec`, 0, 3600),
		priority: r.bool(o.priority, `${p}.priority`, false),
		optional: r.bool(o.optional, `${p}.optional`, false),
		straps: r.oneOf(o.straps, `${p}.straps`, ['unset', 'with', 'without'] as const, 'unset'),
		belt: r.bool(o.belt, `${p}.belt`, false),
		band: r.bool(o.band, `${p}.band`, false),
		leadSide: r.oneOf(o.leadSide, `${p}.leadSide`, ['left', 'right'] as const, 'left'),
		note: r.str(o.note, `${p}.note`, '')
	};
}

function readBlock(r: Reader, v: unknown, p: string): Block {
	const o = r.obj(v, p);
	const cards = r.arr(o.cards, `${p}.cards`).map((c, i) => readCard(r, c, `${p}.cards[${i}]`));
	if (cards.length === 0) r.fail(`${p}.cards`, 'at least one card');
	return { id: r.str(o.id, `${p}.id`), cards };
}

function readRoutine(r: Reader, v: unknown, p: string): Routine {
	const o = r.obj(v, p);
	const color = normalizeColor(r.str(o.color, `${p}.color`));
	return {
		id: r.str(o.id, `${p}.id`),
		name: r.str(o.name, `${p}.name`),
		color,
		blocks: r.arr(o.blocks, `${p}.blocks`).map((b, i) => readBlock(r, b, `${p}.blocks[${i}]`))
	};
}

function readSchedule(r: Reader, v: unknown, p: string): Schedule {
	if (v === undefined) return emptySchedule();
	const o = r.obj(v, p);
	const usual: Schedule['usual'] = {};
	for (const [k, id] of Object.entries(r.obj(o.usual ?? {}, `${p}.usual`))) {
		const day = Number(k);
		if (!Number.isInteger(day) || day < 0 || day > 6) r.fail(`${p}.usual.${k}`, 'a weekday 0 to 6');
		else usual[day as 0] = r.str(id, `${p}.usual.${k}`);
	}
	const overrides: Schedule['overrides'] = {};
	for (const [week, days] of Object.entries(r.obj(o.overrides ?? {}, `${p}.overrides`))) {
		if (!DAY.test(week)) r.fail(`${p}.overrides.${week}`, 'keyed by a Monday as YYYY-MM-DD');
		const map: Partial<Record<number, string | null>> = {};
		for (const [k, id] of Object.entries(r.obj(days, `${p}.overrides.${week}`))) {
			const day = Number(k);
			if (!Number.isInteger(day) || day < 0 || day > 6)
				r.fail(`${p}.overrides.${week}.${k}`, 'a weekday 0 to 6');
			else map[day] = r.strOrNull(id, `${p}.overrides.${week}.${k}`);
		}
		overrides[week] = map;
	}
	return { usual, overrides };
}

function readSetLog(r: Reader, v: unknown, p: string): SetLog {
	const o = r.obj(v, p);
	return {
		weightG: r.intOrNull(o.weightG, `${p}.weightG`, 0, 1_000_000),
		goalReps: r.intOrNull(o.goalReps, `${p}.goalReps`, 0, 1000),
		reps: r.intOrNull(o.reps, `${p}.reps`, 0, 1000),
		repsLeft: r.intOrNull(o.repsLeft, `${p}.repsLeft`, 0, 1000),
		repsRight: r.intOrNull(o.repsRight, `${p}.repsRight`, 0, 1000),
		seconds: r.intOrNull(o.seconds, `${p}.seconds`, 0, 86_400),
		minutes: r.intOrNull(o.minutes, `${p}.minutes`, 0, 1440),
		doneAt: r.strOrNull(o.doneAt, `${p}.doneAt`),
		leftDoneAt: r.strOrNull(o.leftDoneAt, `${p}.leftDoneAt`),
		rightDoneAt: r.strOrNull(o.rightDoneAt, `${p}.rightDoneAt`)
	};
}

function readCardLog(r: Reader, v: unknown, p: string): CardLog {
	const o = r.obj(v, p);
	const rating =
		o.rating === null || o.rating === undefined
			? null
			: r.oneOf(o.rating, `${p}.rating`, [1, 2, 3, 4, 5] as const);
	return {
		card: readCard(r, o.card, `${p}.card`),
		exerciseId: r.strOrNull(o.exerciseId, `${p}.exerciseId`),
		sets: r.arr(o.sets, `${p}.sets`).map((s, i) => readSetLog(r, s, `${p}.sets[${i}]`)),
		rating,
		completedAt: r.strOrNull(o.completedAt, `${p}.completedAt`)
	};
}

function readSession(r: Reader, v: unknown, p: string): Session {
	const o = r.obj(v, p);
	const date = r.str(o.date, `${p}.date`);
	if (!DAY.test(date)) r.fail(`${p}.date`, 'a date as YYYY-MM-DD');
	return {
		id: r.str(o.id, `${p}.id`),
		routineId: r.str(o.routineId, `${p}.routineId`),
		routineName: r.str(o.routineName, `${p}.routineName`),
		color: normalizeColor(r.str(o.color, `${p}.color`)),
		date,
		startedAt: r.str(o.startedAt, `${p}.startedAt`),
		finishedAt: r.strOrNull(o.finishedAt, `${p}.finishedAt`),
		restEndsAt: r.strOrNull(o.restEndsAt, `${p}.restEndsAt`),
		blocks: r.arr(o.blocks, `${p}.blocks`).map((b, i) => {
			const bo = r.obj(b, `${p}.blocks[${i}]`);
			return {
				id: r.str(bo.id, `${p}.blocks[${i}].id`),
				logs: r
					.arr(bo.logs, `${p}.blocks[${i}].logs`)
					.map((l, j) => readCardLog(r, l, `${p}.blocks[${i}].logs[${j}]`))
			};
		})
	};
}

function readDate(r: Reader, v: unknown, p: string): string {
	const date = r.str(v, p);
	if (!DAY.test(date)) r.fail(p, 'a date as YYYY-MM-DD');
	return date;
}

function readBodyDay(r: Reader, v: unknown, p: string): BodyDay {
	const o = r.obj(v, p);
	const mm = (x: unknown, path: string) => r.intOrNull(x, path, 0, 5000);
	return {
		date: readDate(r, o.date, `${p}.date`),
		weightG: r.intOrNull(o.weightG, `${p}.weightG`, 0, 1_000_000),
		kcal: r.intOrNull(o.kcal, `${p}.kcal`, 0, 100_000),
		waistMm: mm(o.waistMm, `${p}.waistMm`),
		hipsMm: mm(o.hipsMm, `${p}.hipsMm`),
		chestMm: mm(o.chestMm, `${p}.chestMm`),
		thighMm: mm(o.thighMm, `${p}.thighMm`),
		armMm: mm(o.armMm, `${p}.armMm`)
	};
}

function readPhase(r: Reader, v: unknown, p: string): Phase {
	const o = r.obj(v, p);
	const startDate = readDate(r, o.startDate, `${p}.startDate`);
	const endDate =
		o.endDate === null || o.endDate === undefined ? null : readDate(r, o.endDate, `${p}.endDate`);
	if (endDate !== null && endDate < startDate) r.fail(`${p}.endDate`, 'on or after startDate');
	return {
		id: r.str(o.id, `${p}.id`),
		kind: r.oneOf(o.kind, `${p}.kind`, PHASE_KINDS),
		startDate,
		endDate
	};
}

function readPhaseTargets(r: Reader, v: unknown, p: string): PhaseTargets {
	const targets = emptyPhaseTargets();
	if (v === undefined) return targets;
	const o = r.obj(v, p);
	for (const kind of PHASE_KINDS) targets[kind] = r.intOrNull(o[kind], `${p}.${kind}`, 0, 100_000);
	return targets;
}

function duplicates(ids: string[]): string[] {
	const seen = new Set<string>();
	const dup = new Set<string>();
	for (const id of ids) (seen.has(id) ? dup : seen).add(id);
	return [...dup];
}

export function migrateBackup(
	raw: Obj,
	migrations: Record<number, Migration> = MIGRATIONS,
	current = BACKUP_VERSION
): Obj {
	let version = raw.version;
	let data = raw;
	if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
		throw new BackupError(['version should be a whole number of 1 or more']);
	}
	if (version > current) {
		throw new BackupError([`version ${version} is newer than this app understands (${current})`]);
	}
	while (version < current) {
		const step = migrations[version];
		if (!step) throw new BackupError([`no migration from version ${version}`]);
		data = step(data);
		version += 1;
		data = { ...data, version };
	}
	return data;
}

export function parseBackup(input: unknown, knownExerciseIds: Set<string> = new Set()): Backup {
	const r = new Reader();
	const top = r.obj(input, '');
	if (r.problems.length) throw new BackupError(r.problems);
	if (top.app !== 'brute' && top.app !== LEGACY_APP)
		throw new BackupError(['app should be "brute"']);
	const o = migrateBackup(top);

	const backup: Backup = {
		app: 'brute',
		version: BACKUP_VERSION,
		exportedAt: r.str(o.exportedAt, 'exportedAt', ''),
		goalBanner: r.str(o.goalBanner, 'goalBanner', ''),
		exercises: r
			.arr(o.exercises, 'exercises', true)
			.map((e, i) => readExercise(r, e, `exercises[${i}]`)),
		routines: r
			.arr(o.routines, 'routines', true)
			.map((x, i) => readRoutine(r, x, `routines[${i}]`)),
		schedule: readSchedule(r, o.schedule, 'schedule'),
		sessions: r
			.arr(o.sessions, 'sessions', true)
			.map((s, i) => readSession(r, s, `sessions[${i}]`)),
		bodyLog: r.arr(o.bodyLog, 'bodyLog', true).map((d, i) => readBodyDay(r, d, `bodyLog[${i}]`)),
		phases: r.arr(o.phases, 'phases', true).map((x, i) => readPhase(r, x, `phases[${i}]`)),
		phaseTargets: readPhaseTargets(r, o.phaseTargets, 'phaseTargets')
	};

	for (const [name, list] of [
		['exercises', backup.exercises],
		['routines', backup.routines],
		['sessions', backup.sessions]
	] as const) {
		const dup = duplicates(list.map((x) => x.id));
		if (dup.length)
			r.problems.push(`${name} has ${dup.length} repeated ID${dup.length === 1 ? '' : 's'}`);
	}

	const repeatedDates = duplicates(backup.bodyLog.map((d) => d.date));
	if (repeatedDates.length)
		r.problems.push(
			`bodyLog has ${repeatedDates.length} repeated date${repeatedDates.length === 1 ? '' : 's'}`
		);
	const repeatedPhases = duplicates(backup.phases.map((x) => x.id));
	if (repeatedPhases.length)
		r.problems.push(
			`phases has ${repeatedPhases.length} repeated ID${repeatedPhases.length === 1 ? '' : 's'}`
		);
	if (backup.phases.filter((x) => x.endDate === null).length > 1)
		r.problems.push('phases has more than one current phase');

	if (!r.problems.length) {
		const missing = unknownExerciseIds(backup, knownExerciseIds);
		if (missing.length)
			r.problems.push(
				`routines use ${missing.length} exercise${missing.length === 1 ? '' : 's'} that are not in the file or the library`
			);
	}

	if (r.problems.length) throw new BackupError(r.problems);
	return backup;
}

export function backupFromText(text: string, knownExerciseIds: Set<string> = new Set()): Backup {
	let json: unknown;
	try {
		json = JSON.parse(text);
	} catch {
		throw new BackupError(['the file is not valid JSON']);
	}
	return parseBackup(json, knownExerciseIds);
}

export function unknownExerciseIds(backup: Backup, known: Set<string>): string[] {
	const ids = new Set(backup.exercises.map((e) => e.id));
	const missing = new Set<string>();
	const check = (t: Target | null) => {
		if (t && !ids.has(t.exerciseId) && !known.has(t.exerciseId)) missing.add(t.exerciseId);
	};
	for (const routine of backup.routines) {
		for (const block of routine.blocks) {
			for (const card of block.cards) {
				check(card.target);
				check(card.alternative);
			}
		}
	}
	return [...missing];
}
