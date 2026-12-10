import {
	currentPhase as findCurrentPhase,
	emptyDay,
	emptyPhaseTargets,
	hasData,
	startPhase
} from '../body/phases.ts';
import { buildEdits, buildHistory, type ProgressContext } from '../engine/history.ts';
import { DEFAULT_ACCENT } from '../model/colors.ts';
import { emptySchedule, newBlock, uid, type RestTimes } from '../model/factory.ts';
import type {
	Backup,
	BodyDay,
	Exercise,
	Phase,
	PhaseKind,
	PhaseTargets,
	Routine,
	Schedule,
	Session
} from '../model/types.ts';
import { backupFromText } from '../storage/backup.ts';
import {
	DEFAULT_SETTINGS,
	BruteDB,
	clearAll,
	loadSnapshot,
	mergeIn,
	replaceAll,
	toBackup,
	writeMeta,
	type Settings,
	type Snapshot
} from '../storage/db.ts';
import { createSession } from '../workout/flow.ts';
import { localDay } from './dates.ts';
import { setRestEverywhere } from './routineOps.ts';

class AppState {
	ready = $state(false);
	exercises = $state<Exercise[]>([]);
	routines = $state<Routine[]>([]);
	sessions = $state<Session[]>([]);
	schedule = $state<Schedule>(emptySchedule());
	goalBanner = $state('');
	settings = $state<Settings>({ ...DEFAULT_SETTINGS });
	bodyLog = $state<BodyDay[]>([]);
	phases = $state<Phase[]>([]);
	phaseTargets = $state<PhaseTargets>(emptyPhaseTargets());

	onFinish: (() => void) | null = null;

	#db: BruteDB | null = null;
	#writes: Promise<unknown> = Promise.resolve();

	exerciseMap = $derived(new Map(this.exercises.map((e) => [e.id, e])));
	routineMap = $derived(new Map(this.routines.map((r) => [r.id, r])));
	activeSession = $derived(
		this.sessions.find((s) => s.id === this.settings.activeSessionId && !s.finishedAt) ?? null
	);
	finishedSessions = $derived(this.sessions.filter((s) => s.finishedAt));
	bodyMap = $derived(new Map(this.bodyLog.map((d) => [d.date, d])));
	currentPhase = $derived(findCurrentPhase(this.phases));

	progress: ProgressContext = $derived.by(() => {
		const lookup = (id: string) => this.exerciseMap.get(id);
		return {
			lookup,
			history: buildHistory(
				$state.snapshot<Session[]>(this.sessions),
				lookup,
				this.activeSession?.id ?? null
			),
			edits: buildEdits($state.snapshot<Routine[]>(this.routines), lookup)
		};
	});

	get db(): BruteDB {
		this.#db ??= new BruteDB();
		return this.#db;
	}

	#apply(snap: Snapshot): void {
		this.exercises = snap.exercises;
		this.routines = snap.routines;
		this.sessions = snap.sessions;
		this.schedule = snap.schedule;
		this.goalBanner = snap.goalBanner;
		this.settings = snap.settings;
		this.bodyLog = snap.bodyLog;
		this.phases = snap.phases;
		this.phaseTargets = snap.phaseTargets;
	}

	async init(): Promise<void> {
		if (this.ready) return;
		this.#apply(await loadSnapshot(this.db));
		this.ready = true;
		void navigator.storage?.persist?.().catch(() => false);
	}

	async reload(): Promise<void> {
		this.#apply(await loadSnapshot(this.db));
	}

	#queue(task: () => Promise<unknown>): Promise<unknown> {
		this.#writes = this.#writes.then(task, task);
		return this.#writes;
	}

	#saveMeta(key: string, value: unknown): void {
		void this.#queue(() => writeMeta(this.db, key, value));
	}

	flush(): Promise<unknown> {
		return this.#writes;
	}

	exercise(id: string | null | undefined): Exercise | undefined {
		return id ? this.exerciseMap.get(id) : undefined;
	}

	saveExercise(exercise: Exercise): void {
		const i = this.exercises.findIndex((e) => e.id === exercise.id);
		if (i === -1) this.exercises.push(exercise);
		else this.exercises[i] = exercise;
		const plain = $state.snapshot<Exercise>(exercise);
		void this.#queue(() => this.db.exercises.put(plain));
	}

	createRoutine(name = 'New routine'): Routine {
		const used = new Set(this.routines.map((r) => r.color));
		const palette = [
			'#FF7A6B',
			'#5FD3A8',
			'#B79CFF',
			'#FFC94A',
			'#6EC1FF',
			'#FF8FC7',
			'#B5E655',
			'#FF9F43'
		];
		const routine: Routine = {
			id: uid(),
			name,
			color: palette.find((c) => !used.has(c)) ?? DEFAULT_ACCENT,
			blocks: []
		};
		this.routines.push(routine);
		this.saveRoutine(routine);
		this.#saveOrder();
		return this.routines[this.routines.length - 1];
	}

	saveRoutine(routine: Routine): void {
		routine.blocks = routine.blocks.filter((b) => b.cards.length > 0);
		const plain = $state.snapshot<Routine>(routine);
		void this.#queue(() => this.db.routines.put(plain));
	}

	deleteRoutine(id: string): void {
		this.routines = this.routines.filter((r) => r.id !== id);
		for (const [day, rid] of Object.entries(this.schedule.usual)) {
			if (rid === id) delete this.schedule.usual[Number(day) as 0];
		}
		for (const week of Object.values(this.schedule.overrides)) {
			for (const [day, rid] of Object.entries(week)) if (rid === id) delete week[Number(day)];
		}
		this.saveSchedule();
		void this.#queue(() => this.db.routines.delete(id));
		this.#saveOrder();
	}

	duplicateRoutine(id: string): Routine | null {
		const source = this.routineMap.get(id);
		if (!source) return null;
		const copy = $state.snapshot<Routine>(source);
		copy.id = uid();
		copy.name = `${source.name} copy`;
		copy.blocks = copy.blocks.map((b) => newBlock(b.cards.map((c) => ({ ...c, id: uid() }))));
		this.routines.push(copy);
		this.saveRoutine(copy);
		this.#saveOrder();
		return copy;
	}

	#saveOrder(): void {
		this.#saveMeta(
			'routineOrder',
			this.routines.map((r) => r.id)
		);
	}

	saveSchedule(): void {
		const plain = $state.snapshot<Schedule>(this.schedule);
		this.#saveMeta('schedule', plain);
	}

	get restDefaults(): RestTimes {
		return {
			restBetweenSec: this.settings.restBetweenSec,
			restAfterSec: this.settings.restAfterSec
		};
	}

	applyRestToAll(): void {
		const rest = this.restDefaults;
		for (const routine of this.routines) {
			if (setRestEverywhere(routine, rest)) this.saveRoutine(routine);
		}
	}

	saveSettings(patch: Partial<Settings>): void {
		Object.assign(this.settings, patch);
		const plain = $state.snapshot<Settings>(this.settings);
		this.#saveMeta('settings', plain);
	}

	saveBody(date: string, patch: Partial<Omit<BodyDay, 'date'>>): void {
		const next = { ...(this.bodyMap.get(date) ?? emptyDay(date)), ...patch };
		const rest = this.bodyLog.filter((d) => d.date !== date);
		if (hasData(next)) {
			this.bodyLog = [...rest, next].sort((a, b) => a.date.localeCompare(b.date));
			const plain = $state.snapshot<BodyDay>(next);
			void this.#queue(() => this.db.bodyLog.put(plain));
		} else {
			this.bodyLog = rest;
			void this.#queue(() => this.db.bodyLog.delete(date));
		}
	}

	setPhaseTarget(kind: PhaseKind, kcal: number | null): void {
		this.phaseTargets[kind] = kcal;
		const plain = $state.snapshot<PhaseTargets>(this.phaseTargets);
		this.#saveMeta('phaseTargets', plain);
	}

	choosePhase(kind: PhaseKind, today: string): void {
		const next = startPhase($state.snapshot<Phase[]>(this.phases), kind, today, uid());
		this.phases = next;
		const plain = $state.snapshot<Phase[]>(next);
		void this.#queue(() =>
			this.db.transaction('rw', this.db.phases, async () => {
				await this.db.phases.clear();
				await this.db.phases.bulkPut(plain);
			})
		);
	}

	startSession(routineId: string, now = new Date()): Session | null {
		if (this.activeSession) return this.activeSession;
		const routine = this.routineMap.get(routineId);
		if (!routine) return null;
		const session = createSession(
			$state.snapshot<Routine>(routine),
			this.progress,
			now.toISOString(),
			localDay(now)
		);
		this.sessions.push(session);
		this.saveSession(session);
		this.saveSettings({ activeSessionId: session.id });
		return this.sessions[this.sessions.length - 1];
	}

	saveSession(session: Session): void {
		const plain = $state.snapshot<Session>(session);
		void this.#queue(() => this.db.sessions.put(plain));
	}

	finishSession(session: Session, now = new Date()): void {
		session.finishedAt = now.toISOString();
		session.restEndsAt = null;
		this.saveSession(session);
		if (this.settings.activeSessionId === session.id) this.saveSettings({ activeSessionId: null });
		this.onFinish?.();
	}

	discardSession(session: Session): void {
		this.sessions = this.sessions.filter((s) => s.id !== session.id);
		void this.#queue(() => this.db.sessions.delete(session.id));
		this.saveSettings({ activeSessionId: null });
	}

	deleteFinishedSession(id: string): void {
		this.sessions = this.sessions.filter((s) => s.id !== id || !s.finishedAt);
		void this.#queue(() => this.db.sessions.delete(id));
		this.onFinish?.();
	}

	backup(now = new Date()): Backup {
		return toBackup(
			{
				exercises: $state.snapshot<Exercise[]>(this.exercises),
				routines: $state.snapshot<Routine[]>(this.routines),
				sessions: $state.snapshot<Session[]>(this.sessions),
				schedule: $state.snapshot<Schedule>(this.schedule),
				goalBanner: this.goalBanner,
				settings: this.settings,
				bodyLog: $state.snapshot<BodyDay[]>(this.bodyLog),
				phases: $state.snapshot<Phase[]>(this.phases),
				phaseTargets: $state.snapshot<PhaseTargets>(this.phaseTargets)
			},
			now.toISOString()
		);
	}

	markExported(now = new Date()): void {
		this.saveSettings({ lastExportAt: now.toISOString() });
	}

	parseImport(text: string): Backup {
		return backupFromText(text, new Set(this.exercises.map((e) => e.id)));
	}

	async importBackup(backup: Backup, mode: 'merge' | 'replace'): Promise<void> {
		await this.flush();
		if (mode === 'replace') await replaceAll(this.db, backup);
		else await mergeIn(this.db, backup);
		await this.reload();
	}

	async clearEverything(): Promise<void> {
		await this.flush();
		await clearAll(this.db);
		await this.reload();
	}

	exportReminderDue(now = new Date()): boolean {
		const last = this.settings.lastExportAt;
		const newer = this.finishedSessions.filter((s) => !last || (s.finishedAt ?? '') > last);
		if (newer.length === 0) return false;
		const since = last ?? newer.map((s) => s.finishedAt ?? '').sort()[0];
		return now.getTime() - Date.parse(since) > 30 * 86_400_000;
	}
}

export const app = new AppState();
