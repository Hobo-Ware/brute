import type { Schedule, Session, Weekday } from '../model/types.ts';
import { localDay, plannedFor, setOverride, weekDays, weekStart } from './dates.ts';

export interface DayInfo {
	day: string;
	index: Weekday;
	routineId: string | null;
	finished: Session | null;
	past: boolean;
	today: boolean;
	missed: boolean;
}

export function weekView(schedule: Schedule, sessions: Session[], now: Date): DayInfo[] {
	const today = localDay(now);
	const week = weekStart(now);
	return weekDays(now).map((day, i) => {
		const index = i as Weekday;
		const routineId = plannedFor(schedule, week, index);
		const finished =
			sessions
				.filter((s) => s.date === day && s.finishedAt)
				.sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1))[0] ?? null;
		const past = day < today;
		return {
			day,
			index,
			routineId,
			finished,
			past,
			today: day === today,
			missed: past && routineId !== null && finished === null
		};
	});
}

export function canDrag(from: DayInfo): boolean {
	return from.routineId !== null && from.finished === null;
}

export function canDrop(from: DayInfo, to: DayInfo): boolean {
	return canDrag(from) && from.day !== to.day && !to.past && to.finished === null;
}

export function movePlan(schedule: Schedule, week: string, from: DayInfo, to: DayInfo): boolean {
	if (!canDrop(from, to)) return false;
	setOverride(schedule, week, to.index, from.routineId);
	setOverride(schedule, week, from.index, to.routineId);
	return true;
}
