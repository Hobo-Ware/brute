import Dexie, { type EntityTable } from 'dexie';
import { LIBRARY } from '../model/library.ts';
import type { Backup, Exercise, Routine, Schedule, Session } from '../model/types.ts';
import { BACKUP_VERSION } from './backup.ts';
import type { Lang } from '../i18n/index.svelte.ts';

export const DATA_VERSION = 1;

export interface Settings {
	soundOn: boolean;
	lastExportAt: string | null;
	activeSessionId: string | null;
	workoutOpen: boolean;
	language: Lang | null;
}

export const DEFAULT_SETTINGS: Settings = {
	soundOn: true,
	lastExportAt: null,
	activeSessionId: null,
	workoutOpen: false,
	language: null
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
}

export class BruteDB extends Dexie {
	exercises!: EntityTable<Exercise, 'id'>;
	routines!: EntityTable<Routine, 'id'>;
	sessions!: EntityTable<Session, 'id'>;
	meta!: EntityTable<MetaRow, 'key'>;

	constructor(name = 'brute') {
		super(name);
		this.version(DATA_VERSION).stores({
			exercises: 'id',
			routines: 'id',
			sessions: 'id, date, startedAt',
			meta: 'key'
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
	const [exercises, routines, sessions, schedule, goalBanner, settings, order] = await Promise.all([
		db.exercises.toArray(),
		db.routines.toArray(),
		db.sessions.orderBy('startedAt').toArray(),
		readMeta<Schedule>(db, 'schedule', { usual: {}, overrides: {} }),
		readMeta(db, 'goalBanner', ''),
		readMeta<Settings>(db, 'settings', DEFAULT_SETTINGS),
		readMeta<string[]>(db, 'routineOrder', [])
	]);
	return {
		exercises,
		routines: orderRoutines(routines, order),
		sessions,
		schedule,
		goalBanner,
		settings: { ...DEFAULT_SETTINGS, ...settings }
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
		sessions: s.sessions
	};
}

export async function replaceAll(db: BruteDB, backup: Backup): Promise<void> {
	await db.transaction('rw', [db.exercises, db.routines, db.sessions, db.meta], async () => {
		await Promise.all([db.exercises.clear(), db.routines.clear(), db.sessions.clear()]);
		await db.exercises.bulkPut(backup.exercises);
		await db.routines.bulkPut(backup.routines);
		await db.sessions.bulkPut(backup.sessions);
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

export async function mergeIn(db: BruteDB, backup: Backup): Promise<{ added: number }> {
	let added = 0;
	await db.transaction('rw', [db.exercises, db.routines, db.sessions, db.meta], async () => {
		for (const table of ['exercises', 'routines', 'sessions'] as const) {
			const t = db[table] as EntityTable<{ id: string }, 'id'>;
			const have = new Set(await t.toCollection().primaryKeys());
			const fresh = (backup[table] as { id: string }[]).filter((x) => !have.has(x.id));
			added += fresh.length;
			await t.bulkPut(fresh);
		}
		const schedule = await readMeta<Schedule>(db, 'schedule', { usual: {}, overrides: {} });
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
	await db.transaction('rw', [db.exercises, db.routines, db.sessions, db.meta], async () => {
		await Promise.all([
			db.exercises.clear(),
			db.routines.clear(),
			db.sessions.clear(),
			db.meta.clear()
		]);
	});
	await seedLibrary(db);
}
