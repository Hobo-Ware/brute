import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { newBlock, newCard, emptySetLog } from '../model/factory.ts';
import { LIBRARY } from '../model/library.ts';
import type { Routine, Session } from '../model/types.ts';
import Dexie from 'dexie';
import { emptyDay, emptyPhaseTargets } from '../body/phases.ts';
import type { BodyDay, Phase } from '../model/types.ts';
import { BackupError, backupFromText, migrateBackup, parseBackup } from './backup.ts';
import {
	BruteDB,
	clearAll,
	loadSnapshot,
	mergeIn,
	mergePhases,
	replaceAll,
	toBackup,
	writeMeta
} from './db.ts';

let n = 0;
const dbs: BruteDB[] = [];
function freshDb(): BruteDB {
	const db = new BruteDB(`test-${n++}`);
	dbs.push(db);
	return db;
}

afterEach(async () => {
	for (const db of dbs.splice(0)) await db.delete();
});

function sampleRoutine(name: string): Routine {
	const squat = LIBRARY.find((e) => e.id === 'back-squat')!;
	const curl = LIBRARY.find((e) => e.id === 'dumbbell-curl')!;
	return {
		id: `r-${name}`,
		name,
		color: '#5FD3A8',
		blocks: [newBlock([newCard(squat)]), newBlock([newCard(curl), newCard(curl)])]
	};
}

function sampleSession(routine: Routine): Session {
	return {
		id: `s-${routine.id}`,
		routineId: routine.id,
		routineName: routine.name,
		color: routine.color,
		date: '2026-03-02',
		startedAt: '2026-03-02T10:00:00.000Z',
		finishedAt: '2026-03-02T11:00:00.000Z',
		restEndsAt: null,
		blocks: routine.blocks.map((b) => ({
			id: b.id,
			logs: b.cards.map((card) => ({
				card,
				exerciseId: card.target!.exerciseId,
				rating: 3,
				completedAt: '2026-03-02T10:30:00.000Z',
				sets: card.target!.sets.map(() =>
					emptySetLog({
						weightG: 20000,
						reps: 10,
						goalReps: 10,
						doneAt: '2026-03-02T10:20:00.000Z'
					})
				)
			}))
		}))
	};
}

const known = new Set(LIBRARY.map((e) => e.id));

describe('storage', () => {
	it('seeds the premade library on first load', async () => {
		const snap = await loadSnapshot(freshDb());
		expect(snap.exercises.length).toBe(LIBRARY.length);
		expect(snap.routines).toEqual([]);
	});

	it('export, clear all data, import gives the same data back', async () => {
		const db = freshDb();
		const routine = sampleRoutine('Legs Ж');
		await replaceAll(db, {
			...toBackup(await loadSnapshot(db), ''),
			routines: [routine],
			sessions: [sampleSession(routine)],
			goalBanner: 'Глутеус focus',
			schedule: {
				usual: { 0: routine.id },
				overrides: { '2026-03-02': { 2: routine.id, 0: null } }
			}
		});
		const before = await loadSnapshot(db);
		const text = JSON.stringify(toBackup(before, '2026-03-03T00:00:00.000Z'));

		await clearAll(db);
		expect((await loadSnapshot(db)).routines).toEqual([]);

		await replaceAll(db, backupFromText(text, known));
		const after = await loadSnapshot(db);
		expect(after.routines).toEqual(before.routines);
		expect(after.sessions).toEqual(before.sessions);
		expect(after.schedule).toEqual(before.schedule);
		expect(after.goalBanner).toBe(before.goalBanner);
		expect(after.exercises.sort((a, b) => a.id.localeCompare(b.id))).toEqual(
			before.exercises.sort((a, b) => a.id.localeCompare(b.id))
		);
	});

	it('merge adds by ID and keeps what is already here', async () => {
		const db = freshDb();
		const mine = sampleRoutine('Mine');
		await replaceAll(db, { ...toBackup(await loadSnapshot(db), ''), routines: [mine] });
		const theirs = sampleRoutine('Theirs');
		const clash = { ...sampleRoutine('Mine'), name: 'Renamed elsewhere' };
		const { added } = await mergeIn(db, {
			...toBackup(await loadSnapshot(freshDb()), ''),
			exercises: [],
			routines: [clash, theirs]
		});
		const snap = await loadSnapshot(db);
		expect(added).toBe(1);
		expect(snap.routines.map((r) => r.name)).toEqual(['Mine', 'Theirs']);
	});

	it('keeps routine order across reloads', async () => {
		const db = freshDb();
		const a = sampleRoutine('A');
		const b = sampleRoutine('B');
		await replaceAll(db, { ...toBackup(await loadSnapshot(db), ''), routines: [b, a] });
		expect((await loadSnapshot(db)).routines.map((r) => r.name)).toEqual(['B', 'A']);
		await writeMeta(db, 'routineOrder', [a.id, b.id]);
		expect((await loadSnapshot(db)).routines.map((r) => r.name)).toEqual(['A', 'B']);
	});
});

describe('backup validation', () => {
	it('accepts a backup that holds only exercises and routines', () => {
		const backup = parseBackup(
			{ app: 'brute', version: 1, exercises: [], routines: [sampleRoutine('Starter')] },
			known
		);
		expect(backup.routines).toHaveLength(1);
		expect(backup.sessions).toEqual([]);
		expect(backup.schedule).toEqual({ usual: {}, overrides: {} });
	});

	it('reads a routine color given as a palette name', () => {
		const routine = { ...sampleRoutine('Starter'), color: 'lilac' };
		const backup = parseBackup(
			{ app: 'brute', version: 1, exercises: [], routines: [routine] },
			known
		);
		expect(backup.routines[0].color).toBe('#B79CFF');
	});

	it('rejects a file that is not JSON', () => {
		expect(() => backupFromText('{nope', known)).toThrow(BackupError);
	});

	it('rejects a file from another app', () => {
		expect(() => parseBackup({ app: 'other', version: 1 }, known)).toThrow(/brute/);
	});

	it('rejects a version newer than the app', () => {
		expect(() => parseBackup({ app: 'brute', version: 3 }, known)).toThrow(/newer/);
	});

	it('rejects bad fields and names where they are', () => {
		const routine = sampleRoutine('Bad');
		(routine.blocks[0].cards[0].target!.sets[0] as { weightG: unknown }).weightG = 12.5;
		try {
			parseBackup({ app: 'brute', version: 1, routines: [routine] }, known);
			expect.unreachable();
		} catch (e) {
			expect((e as BackupError).problems[0]).toMatch(
				/routines\[0]\.blocks\[0]\.cards\[0]\.target\.sets\[0]\.weightG/
			);
		}
	});

	it('rejects routines that use unknown exercises', () => {
		const routine = sampleRoutine('Ghost');
		routine.blocks[0].cards[0].target!.exerciseId = 'ghost';
		expect(() => parseBackup({ app: 'brute', version: 1, routines: [routine] }, known)).toThrow(
			/not in the file or the library/
		);
	});

	it('rejects repeated IDs', () => {
		const r = sampleRoutine('Twice');
		expect(() => parseBackup({ app: 'brute', version: 1, routines: [r, r] }, known)).toThrow(
			/repeated/
		);
	});

	it('a bad import changes nothing', async () => {
		const db = freshDb();
		const mine = sampleRoutine('Keep me');
		await replaceAll(db, { ...toBackup(await loadSnapshot(db), ''), routines: [mine] });
		const before = await loadSnapshot(db);
		try {
			await replaceAll(db, backupFromText('{"app":"brute","version":1,"routines":[{}]}', known));
		} catch (e) {
			expect(e).toBeInstanceOf(BackupError);
		}
		expect(await loadSnapshot(db)).toEqual(before);
	});
});

describe('migrations', () => {
	it('leaves a current backup as it is', () => {
		const raw = { app: 'brute', version: 2, goalBanner: 'x' };
		expect(migrateBackup(raw)).toEqual(raw);
	});

	it('runs each step in order up to the current version', () => {
		const steps = {
			1: (raw: Record<string, unknown>) => ({ ...raw, trail: ['1to2'] }),
			2: (raw: Record<string, unknown>) => ({ ...raw, trail: [...(raw.trail as string[]), '2to3'] })
		};
		const out = migrateBackup({ app: 'brute', version: 1 }, steps, 3);
		expect(out).toEqual({ app: 'brute', version: 3, trail: ['1to2', '2to3'] });
	});

	it('fails clearly when a step is missing', () => {
		expect(() => migrateBackup({ app: 'brute', version: 1 }, {}, 2)).toThrow(/no migration/);
	});
});

function day(date: string, patch: Partial<BodyDay> = {}): BodyDay {
	return { ...emptyDay(date), ...patch };
}

const bodyLog: BodyDay[] = [
	day('2026-02-01', { weightG: 70_400, kcal: 2100, waistMm: 760 }),
	day('2026-02-02', { kcal: 1950 }),
	day('2026-02-03', { weightG: 70_100 })
];
const phases: Phase[] = [
	{ id: 'p1', kind: 'deficit', startDate: '2026-02-01', endDate: '2026-02-02' },
	{ id: 'p2', kind: 'maintenance', startDate: '2026-02-03', endDate: null }
];
const targets = { ...emptyPhaseTargets(), deficit: 1800, maintenance: 2100 };

describe('body diary storage', () => {
	it('opens a database made before the Me tab with its data intact', async () => {
		const name = `legacy-${n++}`;
		const old = new Dexie(name);
		old.version(1).stores({
			exercises: 'id',
			routines: 'id',
			sessions: 'id, date, startedAt',
			meta: 'key'
		});
		const routine = sampleRoutine('Old');
		await old.table('routines').put(routine);
		await old.table('sessions').put(sampleSession(routine));
		await old.table('meta').put({ key: 'goalBanner', value: 'Old focus' });
		old.close();

		const db = new BruteDB(name);
		dbs.push(db);
		const snap = await loadSnapshot(db);
		expect(snap.routines).toEqual([routine]);
		expect(snap.sessions).toHaveLength(1);
		expect(snap.goalBanner).toBe('Old focus');
		expect(snap.bodyLog).toEqual([]);
		expect(snap.phases).toEqual([]);
		expect(snap.phaseTargets).toEqual(emptyPhaseTargets());
		await db.bodyLog.put(day('2026-02-01', { kcal: 2000 }));
		expect((await loadSnapshot(db)).bodyLog).toHaveLength(1);
	});

	it('export, clear all data, import gives the diary back', async () => {
		const db = freshDb();
		await replaceAll(db, {
			...toBackup(await loadSnapshot(db), ''),
			bodyLog,
			phases,
			phaseTargets: targets
		});
		const before = await loadSnapshot(db);
		const text = JSON.stringify(toBackup(before, '2026-03-03T00:00:00.000Z'));
		expect(JSON.parse(text)).toMatchObject({ version: 2, bodyLog, phases, phaseTargets: targets });

		await clearAll(db);
		const cleared = await loadSnapshot(db);
		expect(cleared.bodyLog).toEqual([]);
		expect(cleared.phases).toEqual([]);

		await replaceAll(db, backupFromText(text, known));
		const after = await loadSnapshot(db);
		expect(after.bodyLog).toEqual(before.bodyLog);
		expect(after.phases).toEqual(before.phases);
		expect(after.phaseTargets).toEqual(targets);
	});

	it('still imports a backup file made before the Me tab', async () => {
		const old = {
			app: 'brute',
			version: 1,
			exportedAt: '2026-01-01T00:00:00.000Z',
			goalBanner: 'Older file',
			exercises: [],
			routines: [sampleRoutine('From file')],
			schedule: { usual: {}, overrides: {} },
			sessions: []
		};
		const backup = backupFromText(JSON.stringify(old), known);
		expect(backup.version).toBe(2);
		expect(backup.bodyLog).toEqual([]);
		expect(backup.phases).toEqual([]);
		expect(backup.phaseTargets).toEqual(emptyPhaseTargets());
		const db = freshDb();
		await replaceAll(db, backup);
		expect((await loadSnapshot(db)).routines.map((r) => r.name)).toEqual(['From file']);
	});

	it('merge adds missing days and phases and keeps what is here', async () => {
		const db = freshDb();
		const mine = [day('2026-02-01', { kcal: 1700 })];
		const myPhases: Phase[] = [
			{ id: 'mine', kind: 'gain', startDate: '2026-01-15', endDate: null }
		];
		await replaceAll(db, {
			...toBackup(await loadSnapshot(db), ''),
			bodyLog: mine,
			phases: myPhases,
			phaseTargets: { ...emptyPhaseTargets(), gain: 2600 }
		});
		await mergeIn(db, {
			...toBackup(await loadSnapshot(freshDb()), ''),
			bodyLog,
			phases,
			phaseTargets: { ...targets, gain: 3000 }
		});
		const snap = await loadSnapshot(db);
		expect(snap.bodyLog.map((d) => [d.date, d.kcal])).toEqual([
			['2026-02-01', 1700],
			['2026-02-02', 1950],
			['2026-02-03', null]
		]);
		expect(snap.phases.map((p) => p.id).sort()).toEqual(['mine', 'p1', 'p2']);
		expect(snap.phases.filter((p) => p.endDate === null)).toHaveLength(1);
		expect(snap.phaseTargets).toMatchObject({ gain: 2600, deficit: 1800, maintenance: 2100 });
	});

	it('closes an incoming current phase when one is already running here', () => {
		const local: Phase[] = [{ id: 'a', kind: 'gain', startDate: '2026-02-10', endDate: null }];
		const incoming: Phase[] = [
			{ id: 'b', kind: 'deficit', startDate: '2026-02-01', endDate: null },
			{ id: 'c', kind: 'recovery', startDate: '2026-02-12', endDate: null }
		];
		const merged = mergePhases(local, incoming);
		expect(merged.find((p) => p.id === 'b')?.endDate).toBe('2026-02-09');
		expect(merged.find((p) => p.id === 'c')?.endDate).toBe('2026-02-12');
	});

	it('rejects repeated days, backwards phases and two current phases', () => {
		const base = { app: 'brute', version: 2, exercises: [], routines: [] };
		expect(() => parseBackup({ ...base, bodyLog: [bodyLog[0], bodyLog[0]] }, known)).toThrow(
			/repeated date/
		);
		expect(() =>
			parseBackup(
				{
					...base,
					phases: [{ id: 'x', kind: 'gain', startDate: '2026-02-05', endDate: '2026-02-01' }]
				},
				known
			)
		).toThrow(/endDate/);
		expect(() =>
			parseBackup(
				{
					...base,
					phases: [
						{ id: 'x', kind: 'gain', startDate: '2026-02-01', endDate: null },
						{ id: 'y', kind: 'deficit', startDate: '2026-02-05', endDate: null }
					]
				},
				known
			)
		).toThrow(/more than one current phase/);
		expect(() =>
			parseBackup({ ...base, bodyLog: [{ date: '2026-02-01', weightG: 70.5 }] }, known)
		).toThrow(/weightG/);
	});
});
