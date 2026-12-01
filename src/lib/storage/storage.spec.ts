import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { newBlock, newCard, emptySetLog } from '../model/factory.ts';
import { LIBRARY } from '../model/library.ts';
import type { Routine, Session } from '../model/types.ts';
import { BackupError, backupFromText, migrateBackup, parseBackup } from './backup.ts';
import { BruteDB, clearAll, loadSnapshot, mergeIn, replaceAll, toBackup, writeMeta } from './db.ts';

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
		expect(() => parseBackup({ app: 'brute', version: 2 }, known)).toThrow(/newer/);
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
		const raw = { app: 'brute', version: 1, goalBanner: 'x' };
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
