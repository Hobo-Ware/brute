import Dexie, { type EntityTable } from 'dexie';
import { currentPhase, emptyPhaseTargets, previousDay } from '../body/phases.ts';
import { DEFAULT_REST_SEC, emptySchedule } from '../model/factory.ts';
import { LIBRARY } from '../model/library.ts';
import type {
	Backup,
	BodyDay,
	Exercise,
	Phase,
	PhaseTargets,
	Routine,
	Schedule,
	Session
} from '../model/types.ts';
import { BACKUP_VERSION } from './backup.ts';
import type { Lang } from '../i18n/index.svelte.ts';

export const DATA_VERSION = 2;

export interface Settings {
	soundOn: boolean;
	lastExportAt: string | null;
	activeSessionId: string | null;
	workoutOpen: boolean;
	language: Lang | null;
	installHidden: boolean;
	restBetweenSec: number;
	restAfterSec: number;
}

export const DEFAULT_SETTINGS: Settings = {
	soundOn: true,
	lastExportAt: null,
	activeSessionId: null,
	workoutOpen: false,
	language: null,
	installHidden: false,
	restBetweenSec: DEFAULT_REST_SEC,
	restAfterSec: DEFAULT_REST_SEC
};

interface MetaRow {
	key: string;
	value: unknown;
}

export interface Snapshot {
	exercises: Exercise[];
	routines: Routine[];
	sessions: Session[];
	schedule: Schedule;
	goalBanner: string;
	settings: Settings;
	bodyLog: BodyDay[];
	phases: Phase[];
	phaseTargets: PhaseTargets;
}

export class BruteDB extends Dexie {
	exercises!: EntityTable<Exercise, 'id'>;
	routines!: EntityTable<Routine, 'id'>;
	sessions!: EntityTable<Session, 'id'>;
	meta!: EntityTable<MetaRow, 'key'>;
	bodyLog!: EntityTable<BodyDay, 'date'>;
	phases!: EntityTable<Phase, 'id'>;

	constructor(name = 'brute') {
		super(name);
		this.version(1).stores({
			exercises: 'id',
			routines: 'id',
			sessions: 'id, date, startedAt',
			meta: 'key'
		});
		this.version(DATA_VERSION).stores({
			bodyLog: 'date',
			phases: 'id, startDate'
		});
	}
}

export async function readMeta<T>(db: BruteDB, key: string, fallback: T): Promise<T> {
	const row = await db.meta.get(key);
	return row ? (row.value as T) : fallback;
}

export async function writeMeta(db: BruteDB, key: string, value: unknown): Promise<void> {
	await db.meta.put({ key, value });
}

export async function seedLibrary(db: BruteDB): Promise<void> {
	const existing = new Set(await db.exercises.toCollection().primaryKeys());
	const missing = LIBRARY.filter((e) => !existing.has(e.id));
	if (missing.length) await db.exercises.bulkPut(missing);
}

function orderRoutines(routines: Routine[], order: string[]): Routine[] {
	const rank = new Map(order.map((id, i) => [id, i]));
	return [...routines].sort(
		(a, b) =>
			(rank.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (rank.get(b.id) ?? Number.MAX_SAFE_INTEGER)
	);
}

export async function loadSnapshot(db: BruteDB): Promise<Snapshot> {
	await seedLibrary(db);
	const [
		exercises,
		routines,
		sessions,
		schedule,
		goalBanner,
		settings,
		order,
		bodyLog,
		phases,
		phaseTargets
	] = await Promise.all([
		db.exercises.toArray(),
		db.routines.toArray(),
		db.sessions.orderBy('startedAt').toArray(),
		readMeta<Schedule>(db, 'schedule', emptySchedule()),
		readMeta(db, 'goalBanner', ''),
		readMeta<Settings>(db, 'settings', DEFAULT_SETTINGS),
		readMeta<string[]>(db, 'routineOrder', []),
		db.bodyLog.orderBy('date').toArray(),
		db.phases.orderBy('startDate').toArray(),
		readMeta<PhaseTargets>(db, 'phaseTargets', emptyPhaseTargets())
	]);
	return {
		exercises,
		routines: orderRoutines(routines, order),
		sessions,
		schedule,
		goalBanner,
		settings: { ...DEFAULT_SETTINGS, ...settings },
		bodyLog,
		phases,
		phaseTargets: { ...emptyPhaseTargets(), ...phaseTargets }
	};
}

export function toBackup(s: Snapshot, exportedAt: string): Backup {
	return {
		app: 'brute',
		version: BACKUP_VERSION,
		exportedAt,
		goalBanner: s.goalBanner,
		exercises: s.exercises,
		routines: s.routines,
		schedule: s.schedule,
		sessions: s.sessions,
		bodyLog: s.bodyLog,
		phases: s.phases,
		phaseTargets: s.phaseTargets
	};
}

const ALL_TABLES = (db: BruteDB) => [
	db.exercises,
	db.routines,
	db.sessions,
	db.meta,
	db.bodyLog,
	db.phases
];

export async function replaceAll(db: BruteDB, backup: Backup): Promise<void> {
	await db.transaction('rw', ALL_TABLES(db), async () => {
		await Promise.all([
			db.exercises.clear(),
			db.routines.clear(),
			db.sessions.clear(),
			db.bodyLog.clear(),
			db.phases.clear()
		]);
		await db.exercises.bulkPut(backup.exercises);
		await db.routines.bulkPut(backup.routines);
		await db.sessions.bulkPut(backup.sessions);
		await db.bodyLog.bulkPut(backup.bodyLog);
		await db.phases.bulkPut(backup.phases);
		await writeMeta(db, 'phaseTargets', backup.phaseTargets);
		await writeMeta(db, 'schedule', backup.schedule);
		await writeMeta(db, 'goalBanner', backup.goalBanner);
		await writeMeta(
			db,
			'routineOrder',
			backup.routines.map((r) => r.id)
		);
		const settings = await readMeta<Settings>(db, 'settings', DEFAULT_SETTINGS);
		await writeMeta(db, 'settings', { ...DEFAULT_SETTINGS, ...settings, activeSessionId: null });
	});
	await seedLibrary(db);
}

export function mergeSchedule(local: Schedule, incoming: Schedule): Schedule {
	const usual = { ...incoming.usual, ...local.usual };
	const overrides = { ...incoming.overrides, ...local.overrides };
	return { usual, overrides };
}

export function mergePhases(local: Phase[], incoming: Phase[]): Phase[] {
	const have = new Set(local.map((p) => p.id));
	const open = currentPhase(local);
	const fresh = incoming
		.filter((p) => !have.has(p.id))
		.map((p) => {
			if (p.endDate !== null || !open) return p;
			const end = previousDay(open.startDate);
			return { ...p, endDate: end >= p.startDate ? end : p.startDate };
		});
	return [...local, ...fresh];
}

export function mergeTargets(local: PhaseTargets, incoming: PhaseTargets): PhaseTargets {
	const out = { ...incoming };
	for (const kind of Object.keys(local) as (keyof PhaseTargets)[]) {
		if (local[kind] !== null) out[kind] = local[kind];
	}
	return out;
}

export async function mergeIn(db: BruteDB, backup: Backup): Promise<{ added: number }> {
	let added = 0;
	await db.transaction('rw', ALL_TABLES(db), async () => {
		for (const table of ['exercises', 'routines', 'sessions'] as const) {
			const t = db[table] as EntityTable<{ id: string }, 'id'>;
			const have = new Set(await t.toCollection().primaryKeys());
			const fresh = (backup[table] as { id: string }[]).filter((x) => !have.has(x.id));
			added += fresh.length;
			await t.bulkPut(fresh);
		}
		const haveDays = new Set(await db.bodyLog.toCollection().primaryKeys());
		await db.bodyLog.bulkPut(backup.bodyLog.filter((d) => !haveDays.has(d.date)));
		await db.phases.bulkPut(mergePhases(await db.phases.toArray(), backup.phases));
		const targets = await readMeta<PhaseTargets>(db, 'phaseTargets', emptyPhaseTargets());
		await writeMeta(
			db,
			'phaseTargets',
			mergeTargets({ ...emptyPhaseTargets(), ...targets }, backup.phaseTargets)
		);
		const schedule = await readMeta<Schedule>(db, 'schedule', emptySchedule());
		await writeMeta(db, 'schedule', mergeSchedule(schedule, backup.schedule));
		const banner = await readMeta(db, 'goalBanner', '');
		if (!banner && backup.goalBanner) await writeMeta(db, 'goalBanner', backup.goalBanner);
		const order = await readMeta<string[]>(db, 'routineOrder', []);
		const known = new Set(order);
		await writeMeta(db, 'routineOrder', [
			...order,
			...backup.routines.map((r) => r.id).filter((id) => !known.has(id))
		]);
	});
	return { added };
}

export async function clearAll(db: BruteDB): Promise<void> {
	await db.transaction('rw', ALL_TABLES(db), async () => {
		await Promise.all([
			db.exercises.clear(),
			db.routines.clear(),
			db.sessions.clear(),
			db.meta.clear(),
			db.bodyLog.clear(),
			db.phases.clear()
		]);
	});
	await seedLibrary(db);
}
